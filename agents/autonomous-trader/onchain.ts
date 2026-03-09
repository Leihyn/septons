/**
 * Onchain trade intent commitment for Autonomous Trader.
 *
 * When the Trader decides to take a position, it commits the intent
 * to SignalRegistry on-chain BEFORE executing. This creates a verifiable
 * audit trail: every trade decision is timestamped on Ethereum Sepolia
 * and can be checked against the eventual outcome.
 *
 * Same pattern as Market Scout's signal commitment, but for trade actions.
 */

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { db } from '../../lib/supabase';

const REGISTRY_ADDRESS = process.env.SIGNAL_REGISTRY_ADDRESS as `0x${string}` | undefined;
const PRIVATE_KEY      = process.env.BACKEND_PRIVATE_KEY as `0x${string}` | undefined;
const RPC_URL          = process.env.CHAIN_RPC_URL ?? process.env.TENDERLY_RPC_URL ?? 'https://ethereum-sepolia-rpc.publicnode.com';

const REGISTRY_ABI = parseAbi([
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
]);

export interface TradeIntentParams {
  positionDbId?: string;  // agent_positions.id to write tx hash back
  platform:   string;
  marketId:   string;
  direction:  string;     // BULL/BEAR/YES/NO
  confidence: number;     // 0-1
  amount:     number;
  currency:   string;
  reasoning:  string;
}

/**
 * Commits a trade intent to SignalRegistry on-chain.
 * The intent is committed BEFORE the trade executes, proving the decision
 * was made at this timestamp regardless of the outcome.
 *
 * Returns the tx hash, or null if on-chain commitment is not configured.
 */
export async function commitTradeIntent(params: TradeIntentParams): Promise<string | null> {
  if (!REGISTRY_ADDRESS || !PRIVATE_KEY) return null;

  const { positionDbId, platform, marketId, direction, confidence, amount, currency, reasoning } = params;

  // Prefix with "trade:" to distinguish from signal commitments
  const intentId = keccak256(
    encodePacked(
      ['string', 'string', 'string', 'string'],
      ['trade:', platform, marketId, direction]
    )
  );
  const reasoningWithAmount = `[TRADE ${direction} ${amount} ${currency}] ${reasoning}`;
  const reasoningHash = keccak256(toHex(reasoningWithAmount));
  const confidenceBps = BigInt(Math.round(confidence * 10_000));
  // Trade intents don't have a natural close time — use 24h from now
  const closeTime = BigInt(Math.floor(Date.now() / 1000) + 86400);

  const account      = privateKeyToAccount(PRIVATE_KEY);
  const walletClient = createWalletClient({ account, chain: sepolia, transport: http(RPC_URL) });
  const publicClient = createPublicClient({ chain: sepolia, transport: http(RPC_URL) });

  const hash = await walletClient.writeContract({
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: 'commitSignal',
    args: [intentId, `${platform}-trade`, marketId, direction, confidenceBps, closeTime, reasoningHash],
  });

  await publicClient.waitForTransactionReceipt({ hash });

  console.log(`[Trader] Trade intent committed onchain: ${intentId.slice(0, 12)}... tx: ${hash}`);

  // Write tx hash back to position record if we have one
  if (positionDbId) {
    await db
      .from('agent_positions')
      .update({ onchain_tx_hash: hash })
      .eq('id', positionDbId);
  }

  return hash;
}
