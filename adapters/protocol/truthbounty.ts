// ============================================================================
// TruthBounty Protocol Adapter
//
// Implements ProtocolAdapter using TruthBounty's CopyTradingVault contract.
// Connects to TruthBounty's Supabase DB to read copy trade status.
//
// Required env vars:
//   TRUTHBOUNTY_SUPABASE_URL
//   TRUTHBOUNTY_SUPABASE_KEY
//   TRUTHBOUNTY_VAULT_ADDRESS
//   TRUTHBOUNTY_EXECUTOR_KEY (live mode only)
// ============================================================================

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ProtocolAdapter,
  MarketState,
  BetParams,
  BetResult,
  ResolvedPosition,
} from './index';

const IS_SIMULATION = process.env.SIMULATION_MODE !== 'false';

function getTruthBountyDb(): SupabaseClient {
  const url = process.env.TRUTHBOUNTY_SUPABASE_URL;
  const key = process.env.TRUTHBOUNTY_SUPABASE_KEY;
  if (!url || !key) {
    throw new Error(
      'TRUTHBOUNTY_SUPABASE_URL and TRUTHBOUNTY_SUPABASE_KEY are required ' +
      'for the TruthBounty adapter.'
    );
  }
  return createClient(url, key);
}

export class TruthBountyAdapter implements ProtocolAdapter {
  readonly platform = 'truthbounty';
  readonly chainId = 56; // BSC mainnet (CopyTradingVault on BSC)
  readonly currency = 'BNB';

  private tb: SupabaseClient;

  constructor() {
    this.tb = getTruthBountyDb();
  }

  get agentAddress(): string {
    // TruthBounty executor wallet (for vault interactions)
    const key = process.env.TRUTHBOUNTY_EXECUTOR_KEY;
    if (!key) return '0x0000000000000000000000000000000000000000';
    // Derive address from key — omitted for safety; return placeholder
    return process.env.TRUTHBOUNTY_EXECUTOR_ADDRESS ?? '0x0000000000000000000000000000000000000000';
  }

  // ── Market data ──────────────────────────────────────────────────────────
  // Reads the latest active copy-follow state from TruthBounty.
  // "Market" here = the leader's current open position.

  async getMarketData(): Promise<MarketState> {
    const { data, error } = await this.tb
      .from('copy_follows')
      .select('id, leader_address, direction, pool_amount, status')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(`TruthBounty getMarketData: ${error.message}`);

    if (!data) {
      return {
        marketId:      'none',
        bettingOpen:   false,
        secondsToClose: 0,
        poolSplit:     { yes: 50, no: 50 },
        totalPool:     0,
        currency:      this.currency,
      };
    }

    return {
      marketId:      data.id as string,
      bettingOpen:   true,
      secondsToClose: 300, // copy follows don't have a hard deadline; use 5min window
      poolSplit:     { yes: 50, no: 50 }, // TruthBounty doesn't expose pool split
      totalPool:     Number(data.pool_amount ?? 0) / 1e18,
      currency:      this.currency,
    };
  }

  // ── Balance ───────────────────────────────────────────────────────────────

  async getBalance(): Promise<number> {
    if (IS_SIMULATION) return parseFloat(process.env.SIM_BALANCE_BNB ?? '1.0');
    // In live mode, read vault balance via viem or RPC call
    // Simplified: return 0 as placeholder until vault contract is set up
    return 0;
  }

  // ── Place bet ─────────────────────────────────────────────────────────────
  // Calls batchExecuteCopyTrades() on the CopyTradingVault.

  async placeBet(params: BetParams): Promise<BetResult> {
    if (IS_SIMULATION) {
      console.log(`[TruthBounty][SIM] Would copy trade ${params.direction} ${params.amount} BNB`);
      return { placed: true, txHash: null, simulation: true };
    }

    const vaultAddress = process.env.TRUTHBOUNTY_VAULT_ADDRESS;
    if (!vaultAddress) {
      return { placed: false, simulation: false, reason: 'TRUTHBOUNTY_VAULT_ADDRESS not configured' };
    }

    // TODO: implement viem-based vault call for live mode
    // This is a scaffold — production integration requires vault ABI and executor wallet
    console.warn('[TruthBounty] Live mode vault execution not yet implemented');
    return { placed: false, simulation: false, reason: 'Live mode vault execution not implemented' };
  }

  // ── Monitor positions ─────────────────────────────────────────────────────
  // positionIds = copy_trade IDs in TruthBounty's DB.

  async monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]> {
    if (!positionIds.length) return [];

    const { data, error } = await this.tb
      .from('copy_trades')
      .select('id, status, pnl')
      .in('id', positionIds)
      .in('status', ['won', 'lost']);

    if (error) throw new Error(`TruthBounty monitorPositions: ${error.message}`);

    return (data ?? []).map(row => ({
      positionId: row.id as string,
      outcome:    row.status as 'won' | 'lost',
      pnl:        Number(row.pnl ?? 0),
      claimable:  row.status === 'won',
    }));
  }

  // ── Claim winnings ────────────────────────────────────────────────────────

  async claimWinnings(_positionIds: string[]): Promise<string | null> {
    if (IS_SIMULATION) return null;
    // TODO: implement vault withdrawal
    console.warn('[TruthBounty] Live mode claim not yet implemented');
    return null;
  }
}
