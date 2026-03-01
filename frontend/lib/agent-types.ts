// ============================================================================
// Septons Agent Domain Types
// ============================================================================
// Shared types used by agent services, API routes, and frontend components.
// These mirror the Supabase table rows but include richer domain logic.
// ============================================================================

export type Platform =
  | 'polymarket'
  | 'pancakeswap'
  | 'azuro'
  | 'drift'
  | 'gnosis'
  | 'manifold'
  | 'metaculus'
  | 'overtime'
  | 'limitless'
  | 'speedmarkets'
  | 'sxbet'
  | 'kalshi';

export type SignalDirection = 'YES' | 'NO' | 'BULL' | 'BEAR';
export type SignalStatus    = 'active' | 'expired' | 'acted_on';
export type PositionStatus  = 'open' | 'won' | 'lost' | 'cancelled' | 'claiming' | 'claimed';
export type AgentType       = 'scout' | 'trader' | 'portfolio_manager' | 'advisor';
export type ConversationRole = 'user' | 'assistant';

// ----------------------------------------------------------------------------
// Agent Wallet
// ----------------------------------------------------------------------------
export interface AgentWallet {
  id: string;
  agent_name: string;
  agent_type: AgentType;
  wallet_address: string | null;
  is_active: boolean;
  septon_score: number;
  total_bets: number;
  winning_bets: number;
  total_pnl: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ----------------------------------------------------------------------------
// Agent Signal — Market Scout output
// ----------------------------------------------------------------------------
export interface AgentSignal {
  id: number;
  platform: Platform;
  market_id: string;
  market_title: string | null;
  direction: SignalDirection;
  confidence: number;          // 0.0–1.0
  reasoning: string | null;
  current_odds: number | null; // implied probability 0–1
  volume_usd: number | null;
  closes_at: string | null;
  status: SignalStatus;
  expires_at: string | null;
  created_at: string;
}

// Input that the Market Scout analyzer produces before storing
export interface SignalCandidate {
  platform: Platform;
  market_id: string;
  market_title?: string;
  direction: SignalDirection;
  confidence: number;
  reasoning: string;
  current_odds?: number;
  volume_usd?: number;
  closes_at?: string;
  expires_at?: string;
}

// ----------------------------------------------------------------------------
// Agent Position — Autonomous Trader's bets
// ----------------------------------------------------------------------------
export interface AgentPosition {
  id: string;
  agent_wallet: string;
  signal_id: number | null;
  platform: Platform;
  market_id: string;
  market_title: string | null;
  direction: SignalDirection;
  amount: number;
  currency: string;
  tx_hash: string | null;
  odds_at_entry: number | null;
  potential_payout: number | null;
  status: PositionStatus;
  pnl: number | null;
  is_simulation: boolean;
  placed_at: string;
  resolved_at: string | null;
  claimed_at: string | null;
  created_at: string;
}

// ----------------------------------------------------------------------------
// Agent Allocation — Portfolio Manager state per user
// ----------------------------------------------------------------------------
export interface AgentAllocation {
  id: string;
  user_address: string;
  trader_address: string;
  platform: string | null;
  allocation_pct: number;
  max_bet_amount: string;   // wei string
  delegated_amount: string; // wei string
  performance_score: number | null;
  is_active: boolean;
  last_rebalanced: string;
  created_at: string;
  updated_at: string;
}

// Portfolio Manager input: user sets these preferences
export interface DelegationSettings {
  user_address: string;
  delegated_amount: string; // wei string (total funds to manage)
  max_drawdown_pct: number; // hard stop-loss percentage
  max_bet_amount: string;   // wei string per trade
  preferred_platforms?: Platform[];
}

// ----------------------------------------------------------------------------
// Agent Conversation — Intelligence Advisor history
// ----------------------------------------------------------------------------
export interface AgentConversation {
  id: string;
  user_address: string;
  role: ConversationRole;
  message: string;
  context_snapshot: Record<string, unknown> | null;
  created_at: string;
}

// API request/response shape for the /api/agent/ask endpoint
export interface AskRequest {
  address: string;
  message: string;
}

export interface AskResponse {
  reply: string;
  context_used: string[]; // list of data sources consulted
}

// ----------------------------------------------------------------------------
// Agent Log — audit entry
// ----------------------------------------------------------------------------
export interface AgentLog {
  id: number;
  agent_name: string;
  action: string;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  tokens_used: number | null;
  duration_ms: number | null;
  error: string | null;
  created_at: string;
}

// ----------------------------------------------------------------------------
// Agent Stats — summary for leaderboard / frontend display
// ----------------------------------------------------------------------------
export interface AgentStats {
  agent_name: string;
  wallet_address: string | null;
  septon_score: number;
  total_bets: number;
  winning_bets: number;
  win_rate: number;    // 0–1
  total_pnl: number;
  is_active: boolean;
}
