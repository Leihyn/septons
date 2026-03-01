-- ============================================================================
-- Septons Agent Tables Migration
-- ============================================================================
-- Creates the 6 database tables that back the AI agent layer:
--
--   agent_wallets        Registry of agent identities
--   agent_signals        Market Scout output (consumed by Trader + Portfolio Manager)
--   agent_positions      Autonomous Trader's open and resolved bets
--   agent_allocations    Portfolio Manager state per delegating user
--   agent_conversations  Intelligence Advisor chat history per user
--   agent_logs           Audit trail of every agent decision
--
-- Run in Supabase SQL Editor. Safe to re-run (IF NOT EXISTS throughout).
-- ============================================================================


-- ============================================================================
-- 1. AGENT WALLETS
-- Registry of all agent identities. Agents that trade on-chain have a
-- wallet_address; non-trading agents (Scout, Advisor) can leave it null.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_wallets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name      TEXT NOT NULL UNIQUE,   -- 'market-scout' | 'autonomous-trader' | 'portfolio-manager' | 'intelligence-advisor'
  agent_type      TEXT NOT NULL,          -- 'scout' | 'trader' | 'portfolio_manager' | 'advisor'
  wallet_address  TEXT UNIQUE,            -- on-chain EOA (null for non-trading agents)
  is_active       BOOLEAN NOT NULL DEFAULT true,
  -- Leaderboard stats (populated for trading agents)
  septon_score    NUMERIC DEFAULT 0,
  total_bets      INTEGER DEFAULT 0,
  winning_bets    INTEGER DEFAULT 0,
  total_pnl       NUMERIC DEFAULT 0,
  -- Arbitrary config / metadata per agent
  metadata        JSONB DEFAULT '{}',
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_wallets_name    ON public.agent_wallets(agent_name);
CREATE INDEX IF NOT EXISTS idx_agent_wallets_address ON public.agent_wallets(wallet_address);
CREATE INDEX IF NOT EXISTS idx_agent_wallets_active  ON public.agent_wallets(is_active);

ALTER TABLE public.agent_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.agent_wallets
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert agents" ON public.agent_wallets
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow system to update agents" ON public.agent_wallets
  FOR UPDATE USING (true);

-- Seed the four core agents
INSERT INTO public.agent_wallets (agent_name, agent_type, is_active)
VALUES
  ('market-scout',          'scout',              true),
  ('autonomous-trader',     'trader',             true),
  ('portfolio-manager',     'portfolio_manager',  true),
  ('intelligence-advisor',  'advisor',            true)
ON CONFLICT (agent_name) DO NOTHING;


-- ============================================================================
-- 2. AGENT SIGNALS
-- Output of the Market Scout. Represents an AI-generated directional view
-- on a specific open market. Downstream agents consume this to decide actions.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_signals (
  id             BIGSERIAL PRIMARY KEY,
  platform       TEXT NOT NULL,       -- 'polymarket' | 'pancakeswap' | 'azuro' | etc.
  market_id      TEXT NOT NULL,       -- platform-native market identifier
  market_title   TEXT,                -- human-readable question
  direction      TEXT NOT NULL,       -- 'YES' | 'NO' | 'BULL' | 'BEAR'
  confidence     NUMERIC NOT NULL     -- 0.0–1.0; only signals >= threshold are stored
    CHECK (confidence >= 0 AND confidence <= 1),
  reasoning      TEXT,                -- Claude's rationale (visible to Intelligence Advisor)
  current_odds   NUMERIC,             -- implied probability at time of signal
  volume_usd     NUMERIC,             -- market liquidity at time of signal
  closes_at      TIMESTAMP WITH TIME ZONE,  -- when market resolves
  status         TEXT NOT NULL DEFAULT 'active'  -- 'active' | 'expired' | 'acted_on'
    CHECK (status IN ('active', 'expired', 'acted_on')),
  expires_at     TIMESTAMP WITH TIME ZONE,        -- signal stops being actionable after this
  created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_signals_platform   ON public.agent_signals(platform);
CREATE INDEX IF NOT EXISTS idx_agent_signals_market     ON public.agent_signals(market_id);
CREATE INDEX IF NOT EXISTS idx_agent_signals_status     ON public.agent_signals(status);
CREATE INDEX IF NOT EXISTS idx_agent_signals_confidence ON public.agent_signals(confidence DESC);
CREATE INDEX IF NOT EXISTS idx_agent_signals_created    ON public.agent_signals(created_at DESC);

ALTER TABLE public.agent_signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.agent_signals
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert signals" ON public.agent_signals
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow system to update signals" ON public.agent_signals
  FOR UPDATE USING (true);


-- ============================================================================
-- 3. AGENT POSITIONS
-- Every real bet placed by the Autonomous Trader. Tracks lifecycle from
-- placement through claim. One row per bet.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_positions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_wallet     TEXT NOT NULL,     -- agent's wallet address
  signal_id        BIGINT REFERENCES public.agent_signals(id) ON DELETE SET NULL,
  platform         TEXT NOT NULL,
  market_id        TEXT NOT NULL,
  market_title     TEXT,
  direction        TEXT NOT NULL,     -- 'YES' | 'NO' | 'BULL' | 'BEAR'
  amount           NUMERIC NOT NULL,  -- amount staked
  currency         TEXT NOT NULL DEFAULT 'BNB',
  tx_hash          TEXT,              -- on-chain transaction hash
  odds_at_entry    NUMERIC,           -- implied probability when bet was placed
  potential_payout NUMERIC,
  status           TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'won', 'lost', 'cancelled', 'claiming', 'claimed')),
  pnl              NUMERIC,           -- net profit/loss, filled on resolution
  is_simulation    BOOLEAN NOT NULL DEFAULT false,  -- paper trade vs real
  placed_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at      TIMESTAMP WITH TIME ZONE,
  claimed_at       TIMESTAMP WITH TIME ZONE,
  created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_positions_wallet   ON public.agent_positions(agent_wallet);
CREATE INDEX IF NOT EXISTS idx_agent_positions_platform ON public.agent_positions(platform);
CREATE INDEX IF NOT EXISTS idx_agent_positions_market   ON public.agent_positions(market_id);
CREATE INDEX IF NOT EXISTS idx_agent_positions_status   ON public.agent_positions(status);
CREATE INDEX IF NOT EXISTS idx_agent_positions_signal   ON public.agent_positions(signal_id);
CREATE INDEX IF NOT EXISTS idx_agent_positions_placed   ON public.agent_positions(placed_at DESC);

ALTER TABLE public.agent_positions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.agent_positions
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert positions" ON public.agent_positions
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow system to update positions" ON public.agent_positions
  FOR UPDATE USING (true);


-- ============================================================================
-- 4. AGENT ALLOCATIONS
-- Portfolio Manager's current state for each user's delegation.
-- One row per (user, trader) pair. Updated on every rebalance.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_allocations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_address      TEXT NOT NULL,    -- wallet that delegated funds
  trader_address    TEXT NOT NULL,    -- trader being followed
  platform          TEXT,             -- which platform this allocation targets (null = all)
  allocation_pct    NUMERIC NOT NULL  -- percentage of delegated pool assigned to this trader
    CHECK (allocation_pct >= 0 AND allocation_pct <= 100),
  max_bet_amount    TEXT NOT NULL DEFAULT '0',  -- per-trade cap in wei (matches existing pattern)
  delegated_amount  TEXT NOT NULL DEFAULT '0',  -- total pool in wei delegated by user
  performance_score NUMERIC,          -- trader's SeptonScore at last evaluation
  is_active         BOOLEAN NOT NULL DEFAULT true,
  last_rebalanced   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT agent_allocations_unique UNIQUE (user_address, trader_address)
);

CREATE INDEX IF NOT EXISTS idx_agent_allocations_user    ON public.agent_allocations(user_address);
CREATE INDEX IF NOT EXISTS idx_agent_allocations_trader  ON public.agent_allocations(trader_address);
CREATE INDEX IF NOT EXISTS idx_agent_allocations_active  ON public.agent_allocations(is_active);
CREATE INDEX IF NOT EXISTS idx_agent_allocations_rebal   ON public.agent_allocations(last_rebalanced DESC);

ALTER TABLE public.agent_allocations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.agent_allocations
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert allocations" ON public.agent_allocations
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow system to update allocations" ON public.agent_allocations
  FOR UPDATE USING (true);

CREATE POLICY "Allow system to delete allocations" ON public.agent_allocations
  FOR DELETE USING (true);


-- ============================================================================
-- 5. AGENT CONVERSATIONS
-- Intelligence Advisor chat history, one row per message turn.
-- The agent rebuilds context from this table on every new message.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_address     TEXT NOT NULL,
  role             TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  message          TEXT NOT NULL,
  -- Snapshot of data the assistant had when it answered (for debugging / replay)
  context_snapshot JSONB DEFAULT NULL,
  created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_conversations_user    ON public.agent_conversations(user_address);
CREATE INDEX IF NOT EXISTS idx_agent_conversations_created ON public.agent_conversations(created_at DESC);
-- Composite: fetch latest N messages for a given user efficiently
CREATE INDEX IF NOT EXISTS idx_agent_conversations_user_ts ON public.agent_conversations(user_address, created_at DESC);

ALTER TABLE public.agent_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.agent_conversations
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert messages" ON public.agent_conversations
  FOR INSERT WITH CHECK (true);


-- ============================================================================
-- 6. AGENT LOGS
-- Append-only audit trail of every agent decision. Never update or delete rows.
-- Used for debugging, cost tracking, and replaying decisions.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.agent_logs (
  id          BIGSERIAL PRIMARY KEY,
  agent_name  TEXT NOT NULL,       -- which agent produced this log
  action      TEXT NOT NULL,       -- short label: 'score_market' | 'place_bet' | 'rebalance' | 'ask'
  input       JSONB DEFAULT NULL,  -- what was passed in
  output      JSONB DEFAULT NULL,  -- what was returned
  tokens_used INTEGER,             -- Claude API token count (for cost tracking)
  duration_ms INTEGER,             -- wall-clock time for the agent call
  error       TEXT DEFAULT NULL,   -- null on success, error message on failure
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_logs_agent   ON public.agent_logs(agent_name);
CREATE INDEX IF NOT EXISTS idx_agent_logs_action  ON public.agent_logs(action);
CREATE INDEX IF NOT EXISTS idx_agent_logs_error   ON public.agent_logs(error) WHERE error IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_agent_logs_created ON public.agent_logs(created_at DESC);

ALTER TABLE public.agent_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.agent_logs
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert logs" ON public.agent_logs
  FOR INSERT WITH CHECK (true);


-- ============================================================================
-- VERIFICATION
-- ============================================================================
-- Run after executing to confirm all tables exist:
--
-- SELECT tablename FROM pg_tables
-- WHERE schemaname = 'public'
-- AND tablename LIKE 'agent_%'
-- ORDER BY tablename;
--
-- Expected:
--   agent_allocations
--   agent_conversations
--   agent_logs
--   agent_positions
--   agent_signals
--   agent_wallets
-- ============================================================================
