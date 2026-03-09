// ============================================================================
// Polymarket Protocol Adapter
//
// Implements ProtocolAdapter for Polymarket prediction markets.
//
// Two modes:
//   1. SIMULATION_MODE=true (default) — records positions against real
//      Polymarket signals, no on-chain transactions
//   2. SIMULATION_MODE=false + MOCK_MARKET_ADDRESS set — places real bets
//      on MockPredictionMarket contract on Sepolia using test ETH
//
// The adapter reads signal data from Supabase (populated by Market Scout)
// and either simulates or executes trades through the on-chain contract.
// ============================================================================

import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';
import { db } from '../../lib/supabase';
import {
  createWalletClient, createPublicClient, http,
  parseAbi, parseEther, formatEther,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';
const SIM_BALANCE = parseFloat(process.env.SIM_BALANCE_USDC ?? '1000');

// On-chain trading config (only used when SIMULATION_MODE=false)
const MOCK_MARKET_ADDRESS = process.env.MOCK_MARKET_ADDRESS as `0x${string}` | undefined;
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}` | undefined;
const RPC_URL = process.env.CHAIN_RPC_URL ?? process.env.TENDERLY_RPC_URL ?? 'https://ethereum-sepolia-rpc.publicnode.com';
// Note: rpc.sepolia.org frequently times out — publicnode.com is more reliable

const MOCK_MARKET_ABI = parseAbi([
  'function placeBetByExternalId(string externalId, uint8 direction) external payable',
  'function claimWinnings(uint256 marketId) external',
  'function createMarket(string externalId, uint256 closeTime) external returns (uint256)',
  'function marketByExternalId(string externalId) external view returns (uint256)',
  'function getMarket(uint256 marketId) external view returns (string externalId, uint256 closeTime, uint8 status, uint8 outcome, uint256 yesPool, uint256 noPool)',
  'function getBet(uint256 marketId, address bettor) external view returns (uint256 amount, uint8 direction, bool claimed)',
]);

function getClients() {
  if (!PRIVATE_KEY) return null;
  const account = privateKeyToAccount(PRIVATE_KEY);
  const wallet = createWalletClient({ account, chain: sepolia, transport: http(RPC_URL) });
  const reader = createPublicClient({ chain: sepolia, transport: http(RPC_URL) });
  return { account, wallet, reader };
}

export class PolymarketAdapter implements ProtocolAdapter {
  readonly platform = 'polymarket';
  readonly chainId = IS_SIMULATION ? 137 : 11155111; // Polygon sim, Sepolia live
  readonly currency = IS_SIMULATION ? 'USDC' : 'ETH';

  get agentAddress(): string {
    if (!IS_SIMULATION && PRIVATE_KEY) {
      return privateKeyToAccount(PRIVATE_KEY).address;
    }
    return process.env.POLYMARKET_AGENT_ADDRESS ?? '0xSeptons-Sim-Agent';
  }

  // ── Market data ──────────────────────────────────────────────────────────
  // Returns the highest-confidence active signal as the "current market".

  async getMarketData(): Promise<MarketState> {
    const { data } = await db
      .from('agent_signals')
      .select('market_id, market_title, confidence, current_price, target_price, direction')
      .eq('status', 'active')
      .eq('platform', 'polymarket')
      .order('confidence', { ascending: false })
      .limit(1)
      .single();

    if (!data) {
      return {
        marketId: 'none',
        bettingOpen: false,
        secondsToClose: 0,
        poolSplit: { yes: 50, no: 50 },
        totalPool: 0,
        currency: this.currency,
      };
    }

    const currentPct = data.current_price != null ? Math.round(data.current_price * 100) : 50;

    return {
      marketId: data.market_id,
      bettingOpen: true,
      secondsToClose: 3600,
      poolSplit: { yes: currentPct, no: 100 - currentPct },
      totalPool: 50000,
      currency: this.currency,
    };
  }

  // ── Balance ───────────────────────────────────────────────────────────────

  async getBalance(): Promise<number> {
    if (IS_SIMULATION) return SIM_BALANCE;

    const clients = getClients();
    if (!clients) return 0;

    const balance = await clients.reader.getBalance({ address: clients.account.address });
    return parseFloat(formatEther(balance));
  }

  // ── Place bet ─────────────────────────────────────────────────────────────

  async placeBet(params: BetParams): Promise<BetResult> {
    if (IS_SIMULATION) {
      console.log(
        `[Polymarket][SIM] ${params.direction} $${params.amount} USDC ` +
        `(${(params.confidence * 100).toFixed(0)}% conf) — ${params.reasoning.slice(0, 80)}`
      );
      return { placed: true, txHash: null, simulation: true };
    }

    // Live mode: place bet on MockPredictionMarket
    if (!MOCK_MARKET_ADDRESS) {
      return { placed: false, simulation: false, reason: 'MOCK_MARKET_ADDRESS not set' };
    }

    const clients = getClients();
    if (!clients) {
      return { placed: false, simulation: false, reason: 'BACKEND_PRIVATE_KEY not set' };
    }

    try {
      // Get the current market ID from the signal
      const market = await this.getMarketData();
      if (!market.bettingOpen || market.marketId === 'none') {
        return { placed: false, simulation: false, reason: 'No active market' };
      }

      // Ensure market exists on-chain, create if not
      const onchainId = await clients.reader.readContract({
        address: MOCK_MARKET_ADDRESS,
        abi: MOCK_MARKET_ABI,
        functionName: 'marketByExternalId',
        args: [market.marketId],
      });

      if (onchainId === 0n) {
        // Create market on-chain first
        const closeTime = BigInt(Math.floor(Date.now() / 1000) + 86400 * 7); // 7 days
        const createHash = await clients.wallet.writeContract({
          address: MOCK_MARKET_ADDRESS,
          abi: MOCK_MARKET_ABI,
          functionName: 'createMarket',
          args: [market.marketId, closeTime],
        });
        await clients.reader.waitForTransactionReceipt({ hash: createHash });
        console.log(`[Polymarket] Created on-chain market for ${market.marketId}`);
      }

      // Map direction to contract enum (0=YES, 1=NO)
      const dir = params.direction.toUpperCase();
      const directionEnum = (dir === 'YES' || dir === 'BULL') ? 0 : 1;

      // Convert amount to ETH (use a fraction of the USDC amount as ETH for testnet)
      // Scale: $50 USDC bet → 0.001 ETH on testnet
      const ethAmount = Math.max(0.0001, params.amount * 0.00002);
      const value = parseEther(ethAmount.toFixed(6));

      const hash = await clients.wallet.writeContract({
        address: MOCK_MARKET_ADDRESS,
        abi: MOCK_MARKET_ABI,
        functionName: 'placeBetByExternalId',
        args: [market.marketId, directionEnum],
        value,
      });

      const receipt = await clients.reader.waitForTransactionReceipt({ hash });

      console.log(
        `[Polymarket][LIVE] ${params.direction} ${ethAmount.toFixed(6)} ETH on ${market.marketId} — tx: ${hash}`
      );

      return { placed: true, txHash: hash, simulation: false };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Polymarket] placeBet failed:`, msg);
      return { placed: false, simulation: false, reason: msg.slice(0, 200) };
    }
  }

  // ── Monitor positions ─────────────────────────────────────────────────────

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length) return [];

    const resolved: ResolvedPosition[] = [];

    // Check on-chain resolution if live mode
    const clients = (!IS_SIMULATION && MOCK_MARKET_ADDRESS) ? getClients() : null;

    for (const posId of positionIds) {
      const marketId = posId.replace('polymarket-', '');

      if (clients && MOCK_MARKET_ADDRESS) {
        // Check on-chain market status
        try {
          const onchainId = await clients.reader.readContract({
            address: MOCK_MARKET_ADDRESS,
            abi: MOCK_MARKET_ABI,
            functionName: 'marketByExternalId',
            args: [marketId],
          });

          if (onchainId > 0n) {
            const [, , status, outcome, ,] = await clients.reader.readContract({
              address: MOCK_MARKET_ADDRESS,
              abi: MOCK_MARKET_ABI,
              functionName: 'getMarket',
              args: [onchainId],
            });

            if (status === 1) { // RESOLVED
              const [amount, direction, claimed] = await clients.reader.readContract({
                address: MOCK_MARKET_ADDRESS,
                abi: MOCK_MARKET_ABI,
                functionName: 'getBet',
                args: [onchainId, clients.account.address],
              });

              if (amount > 0n) {
                const won = direction === outcome;
                const pnl = won
                  ? parseFloat(formatEther(amount)) * 0.9
                  : -parseFloat(formatEther(amount));

                resolved.push({
                  positionId: posId,
                  outcome: won ? 'won' : 'lost',
                  pnl,
                  claimable: won && !claimed,
                });
                continue;
              }
            }
          }
        } catch {
          // Fall through to DB check
        }
      }

      // Fallback: check DB signal status (simulation mode)
      const { data: signal } = await db
        .from('agent_signals')
        .select('status, outcome, direction, current_price, target_price')
        .eq('market_id', marketId)
        .eq('platform', 'polymarket')
        .in('status', ['resolved', 'expired'])
        .single();

      if (signal) {
        const won = signal.outcome?.toUpperCase() === signal.direction?.toUpperCase();
        const amount = 50;
        resolved.push({
          positionId: posId,
          outcome: won ? 'won' : 'lost',
          pnl: won ? amount * 0.9 : -amount,
          claimable: won,
        });
      }
    }

    return resolved;
  }

  // ── Claim winnings ────────────────────────────────────────────────────────

  async claimWinnings(positionIds: string[]): Promise<string | null> {
    if (IS_SIMULATION || !MOCK_MARKET_ADDRESS) return null;

    const clients = getClients();
    if (!clients) return null;

    let lastHash: string | null = null;

    for (const posId of positionIds) {
      const marketId = posId.replace('polymarket-', '');
      try {
        const onchainId = await clients.reader.readContract({
          address: MOCK_MARKET_ADDRESS,
          abi: MOCK_MARKET_ABI,
          functionName: 'marketByExternalId',
          args: [marketId],
        });

        if (onchainId > 0n) {
          const hash = await clients.wallet.writeContract({
            address: MOCK_MARKET_ADDRESS,
            abi: MOCK_MARKET_ABI,
            functionName: 'claimWinnings',
            args: [onchainId],
          });
          await clients.reader.waitForTransactionReceipt({ hash });
          console.log(`[Polymarket] Claimed winnings for ${marketId} — tx: ${hash}`);
          lastHash = hash;
        }
      } catch (err) {
        console.warn(`[Polymarket] Claim failed for ${marketId}:`, err instanceof Error ? err.message : err);
      }
    }

    return lastHash;
  }
}
