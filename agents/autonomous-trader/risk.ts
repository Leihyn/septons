// ============================================================================
// Autonomous Trader — Risk Limits
//
// All risk enforcement is done HERE in code — not in the Claude prompt alone.
// The prompt can be overridden or ignored; these checks cannot.
//
// Limits are loaded from environment variables so they can be adjusted
// without a code deploy. The agent address and platform are passed in
// from the ProtocolAdapter rather than being hardcoded.
// ============================================================================

import { db } from '../../lib/supabase';

export interface RiskLimits {
  maxBetBnb: number;          // hard cap per single bet
  dailyLossCapBnb: number;    // stop trading for today if daily loss exceeds this
  minBalanceFloorBnb: number; // never go below this balance
  maxOpenPositions: number;   // max simultaneous open bets
  minSecondsToLock: number;   // don't bet if < N seconds before lock
}

export function loadRiskLimits(): RiskLimits {
  return {
    maxBetBnb:           parseFloat(process.env.MAX_BET_BNB           ?? '0.05'),
    dailyLossCapBnb:     parseFloat(process.env.DAILY_LOSS_CAP_BNB    ?? '0.5'),
    minBalanceFloorBnb:  parseFloat(process.env.MIN_BALANCE_FLOOR_BNB ?? '0.1'),
    maxOpenPositions:    parseInt(  process.env.MAX_OPEN_POSITIONS     ?? '3'),
    minSecondsToLock:    parseInt(  process.env.MIN_SECONDS_TO_LOCK    ?? '30'),
  };
}

export interface RiskCheckResult {
  canBet: boolean;
  reason?: string;
}

/**
 * Run all risk checks before allowing a bet.
 * All checks must pass — first failure short-circuits.
 *
 * @param currentBalanceBnb  Current wallet balance
 * @param secondsToLock      Seconds until the round locks
 * @param limits             Risk configuration
 * @param agentAddress       Agent wallet address (from adapter)
 * @param platform           Platform name (from adapter.platform)
 */
export async function checkRiskLimits(
  currentBalanceBnb: number,
  secondsToLock: number,
  limits: RiskLimits,
  agentAddress: string,
  platform: string,
): Promise<RiskCheckResult> {

  // ── Balance floor ──────────────────────────────────────────────────────────
  if (currentBalanceBnb < limits.minBalanceFloorBnb) {
    return {
      canBet: false,
      reason: `Balance ${currentBalanceBnb.toFixed(4)} BNB is below floor ${limits.minBalanceFloorBnb} BNB`,
    };
  }

  // ── Time to lock ───────────────────────────────────────────────────────────
  if (secondsToLock < limits.minSecondsToLock) {
    return {
      canBet: false,
      reason: `Only ${secondsToLock}s until round locks — minimum is ${limits.minSecondsToLock}s`,
    };
  }

  // ── Open positions cap ─────────────────────────────────────────────────────
  const { count } = await db
    .from('agent_positions')
    .select('id', { count: 'exact', head: true })
    .eq('agent_wallet', agentAddress)
    .eq('platform', platform)
    .eq('status', 'open');

  if ((count ?? 0) >= limits.maxOpenPositions) {
    return {
      canBet: false,
      reason: `Already at max open positions (${count}/${limits.maxOpenPositions})`,
    };
  }

  // ── Daily loss cap ─────────────────────────────────────────────────────────
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const { data: todayPositions } = await db
    .from('agent_positions')
    .select('pnl')
    .eq('agent_wallet', agentAddress)
    .eq('platform', platform)
    .in('status', ['won', 'lost', 'claimed'])
    .gte('resolved_at', todayStart.toISOString());

  const dailyPnl = (todayPositions ?? []).reduce(
    (sum, p) => sum + (p.pnl ?? 0),
    0
  );

  if (dailyPnl < -limits.dailyLossCapBnb) {
    return {
      canBet: false,
      reason: `Daily loss ${Math.abs(dailyPnl).toFixed(4)} BNB exceeds cap ${limits.dailyLossCapBnb} BNB — paused for today`,
    };
  }

  return { canBet: true };
}

/**
 * Calculate bet size in BNB.
 *
 * Base: 10% of available balance above the floor (conservative)
 * Scaled by confidence (0.65–1.0 → 0.5x–1.0x multiplier)
 * Capped at maxBetBnb.
 */
export function sizeBet(
  confidenceScore: number,
  currentBalanceBnb: number,
  limits: RiskLimits
): number {
  const availableAboveFloor = Math.max(0, currentBalanceBnb - limits.minBalanceFloorBnb);
  const baseBet = availableAboveFloor * 0.10;

  // Confidence multiplier: 0.65 → 0.5x, 1.0 → 1.0x (linear)
  const confidenceMultiplier = 0.5 + (Math.max(0, confidenceScore - 0.65) / 0.35) * 0.5;

  const sized = baseBet * confidenceMultiplier;

  // Apply caps
  const capped = Math.min(sized, limits.maxBetBnb);

  // Must also be above contract minimum
  const MIN_BET = 0.001;
  if (capped < MIN_BET) return MIN_BET;

  // Round to 4 decimal places
  return Math.round(capped * 10_000) / 10_000;
}
