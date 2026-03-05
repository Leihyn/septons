// ============================================================================
// Default Risk Limits + Platform Defaults
//
// These are the fallback values used when a tenant does not override them.
// All values can be overridden per-tenant via the tenants table.
// ============================================================================

export interface RiskLimits {
  maxBetBnb: number
  dailyLossCapBnb: number
  minBalanceFloorBnb: number
  maxOpenPositions: number
  minSecondsToLock: number
}

export function loadDefaultRiskLimits(): RiskLimits {
  return {
    maxBetBnb:           parseFloat(process.env.MAX_BET_BNB           ?? '0.05'),
    dailyLossCapBnb:     parseFloat(process.env.DAILY_LOSS_CAP_BNB    ?? '0.5'),
    minBalanceFloorBnb:  parseFloat(process.env.MIN_BALANCE_FLOOR_BNB ?? '0.1'),
    maxOpenPositions:    parseInt(  process.env.MAX_OPEN_POSITIONS     ?? '3'),
    minSecondsToLock:    parseInt(  process.env.MIN_SECONDS_TO_LOCK    ?? '30'),
  };
}

export const DEFAULT_SCOUT_PLATFORMS = ['polymarket', 'manifold', 'metaculus'];
export const DEFAULT_TRADER_ADAPTER = 'pancakeswap';
export const DEFAULT_REPUTATION_PROVIDER = 'septons';
export const MIN_SIGNAL_CONFIDENCE = parseFloat(process.env.MIN_SIGNAL_CONFIDENCE ?? '0.65');
