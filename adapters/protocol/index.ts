// ============================================================================
// Protocol Adapter Interface
//
// Every prediction market protocol Septons supports must implement this.
// The Autonomous Trader receives a ProtocolAdapter at construction time and
// calls only these methods — no PancakeSwap-specific imports anywhere else.
// ============================================================================

// Current state of the market the agent is considering betting on.
export interface MarketState {
  marketId: string
  bettingOpen: boolean
  secondsToClose: number
  poolSplit: { yes: number; no: number } // percentages (0–100)
  totalPool: number
  currency: string
}

// Parameters the agent passes when deciding to place a bet.
export interface BetParams {
  direction: 'YES' | 'NO' | 'BULL' | 'BEAR'
  amount: number          // already sized by risk module
  confidence: number      // 0.65–1.0
  reasoning: string
}

// What the adapter returns after a bet attempt.
export interface BetResult {
  placed: boolean
  txHash?: string | null
  simulation: boolean
  reason?: string         // why it was skipped/failed
}

// State of a position after the adapter checks for resolution.
export interface ResolvedPosition {
  positionId: string
  outcome: 'won' | 'lost'
  pnl: number
  claimable: boolean
}

// Every protocol adapter must implement this interface.
export interface ProtocolAdapter {
  readonly platform: string
  readonly chainId: number
  readonly currency: string
  readonly agentAddress: string

  // Read the current tradeable market state.
  getMarketData(): Promise<MarketState>

  // Get the agent wallet's current native balance.
  getBalance(): Promise<number>

  // Execute (or simulate) a bet. Does NOT record to DB — that's the tool's job.
  placeBet(params: BetParams): Promise<BetResult>

  // Check a list of open position IDs for resolution.
  // positionIds are protocol-specific opaque strings (e.g. epoch numbers for PancakeSwap).
  monitorPositions(positionIds: string[]): Promise<ResolvedPosition[]>

  // Claim winnings from a list of winning position IDs.
  // Returns the claim tx hash, or null in simulation mode.
  claimWinnings(positionIds: string[]): Promise<string | null>
}
