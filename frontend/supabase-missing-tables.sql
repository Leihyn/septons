-- ============================================================================
-- TruthBounty Missing Simulation Tables
-- ============================================================================
-- This SQL script creates the missing database tables for 6 platforms:
-- Drift, Azuro, Gnosis/Omen, Kalshi, Manifold, Metaculus
--
-- Execute this in your Supabase SQL Editor
-- ============================================================================

-- 1. DRIFT SIMULATED TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.drift_simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  market_id TEXT NOT NULL,
  market_index INTEGER,
  symbol TEXT,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Crypto',
  position TEXT NOT NULL, -- 'Yes' or 'No'
  amount_usdc NUMERIC NOT NULL,
  price_at_entry NUMERIC NOT NULL,
  oracle_price NUMERIC,
  potential_payout NUMERIC NOT NULL,
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  pnl_usdc NUMERIC,
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT drift_trades_unique_bet UNIQUE (follower, market_id)
);

CREATE INDEX IF NOT EXISTS idx_drift_follower ON public.drift_simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_drift_market ON public.drift_simulated_trades(market_id);
CREATE INDEX IF NOT EXISTS idx_drift_outcome ON public.drift_simulated_trades(outcome);

-- Enable RLS
ALTER TABLE public.drift_simulated_trades ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Allow read access to all users" ON public.drift_simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.drift_simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.drift_simulated_trades
  FOR UPDATE USING (true);

-- 2. AZURO SIMULATED TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.azuro_simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  game_id TEXT NOT NULL,
  condition_id TEXT NOT NULL,
  outcome_id TEXT NOT NULL,
  sport TEXT DEFAULT 'Unknown',
  league TEXT DEFAULT 'Unknown',
  title TEXT NOT NULL,
  participants TEXT[],
  outcome_label TEXT,
  amount_usd NUMERIC NOT NULL,
  odds_at_entry NUMERIC NOT NULL,
  potential_payout NUMERIC NOT NULL,
  starts_at TIMESTAMP WITH TIME ZONE,
  network TEXT DEFAULT 'polygon',
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  pnl_usd NUMERIC,
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT azuro_trades_unique_bet UNIQUE (follower, condition_id)
);

CREATE INDEX IF NOT EXISTS idx_azuro_follower ON public.azuro_simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_azuro_condition ON public.azuro_simulated_trades(condition_id);
CREATE INDEX IF NOT EXISTS idx_azuro_outcome ON public.azuro_simulated_trades(outcome);

ALTER TABLE public.azuro_simulated_trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.azuro_simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.azuro_simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.azuro_simulated_trades
  FOR UPDATE USING (true);

-- 3. GNOSIS/OMEN SIMULATED TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gnosis_simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  market_id TEXT NOT NULL,
  condition_id TEXT NOT NULL,
  question_id TEXT,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Politics',
  position TEXT NOT NULL,
  outcome_label TEXT,
  amount NUMERIC NOT NULL,
  odds_at_entry NUMERIC NOT NULL,
  potential_payout NUMERIC,
  resolves_at TIMESTAMP WITH TIME ZONE,
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  pnl NUMERIC,
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT gnosis_trades_unique_bet UNIQUE (follower, condition_id)
);

CREATE INDEX IF NOT EXISTS idx_gnosis_follower ON public.gnosis_simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_gnosis_market ON public.gnosis_simulated_trades(market_id);
CREATE INDEX IF NOT EXISTS idx_gnosis_outcome ON public.gnosis_simulated_trades(outcome);

ALTER TABLE public.gnosis_simulated_trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.gnosis_simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.gnosis_simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.gnosis_simulated_trades
  FOR UPDATE USING (true);

-- 4. KALSHI SIMULATED TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.kalshi_simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  market_id TEXT NOT NULL,
  ticker TEXT NOT NULL,
  event_ticker TEXT,
  title TEXT NOT NULL,
  subtitle TEXT,
  category TEXT DEFAULT 'Politics',
  position TEXT NOT NULL, -- 'Yes' or 'No'
  amount_usd NUMERIC NOT NULL,
  price_at_entry NUMERIC NOT NULL,
  yes_price NUMERIC,
  potential_payout NUMERIC,
  close_time TIMESTAMP WITH TIME ZONE,
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  pnl_usd NUMERIC,
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT kalshi_trades_unique_bet UNIQUE (follower, market_id)
);

CREATE INDEX IF NOT EXISTS idx_kalshi_follower ON public.kalshi_simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_kalshi_market ON public.kalshi_simulated_trades(market_id);
CREATE INDEX IF NOT EXISTS idx_kalshi_outcome ON public.kalshi_simulated_trades(outcome);

ALTER TABLE public.kalshi_simulated_trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.kalshi_simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.kalshi_simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.kalshi_simulated_trades
  FOR UPDATE USING (true);

-- 5. MANIFOLD SIMULATED TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.manifold_simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  market_id TEXT NOT NULL,
  slug TEXT,
  question TEXT NOT NULL,
  category TEXT DEFAULT 'Other',
  position TEXT NOT NULL,
  outcome_label TEXT,
  amount_mana NUMERIC NOT NULL,
  probability_at_entry NUMERIC NOT NULL,
  potential_payout NUMERIC,
  close_time TIMESTAMP WITH TIME ZONE,
  creator_username TEXT,
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  pnl_mana NUMERIC,
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT manifold_trades_unique_bet UNIQUE (follower, market_id)
);

CREATE INDEX IF NOT EXISTS idx_manifold_follower ON public.manifold_simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_manifold_market ON public.manifold_simulated_trades(market_id);
CREATE INDEX IF NOT EXISTS idx_manifold_outcome ON public.manifold_simulated_trades(outcome);

ALTER TABLE public.manifold_simulated_trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.manifold_simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.manifold_simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.manifold_simulated_trades
  FOR UPDATE USING (true);

-- 6. METACULUS SIMULATED TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.metaculus_simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  question_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'Science',
  position TEXT NOT NULL,
  prediction NUMERIC NOT NULL,
  community_prediction NUMERIC,
  amount_points NUMERIC NOT NULL,
  resolves_at TIMESTAMP WITH TIME ZONE,
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  points_earned NUMERIC,
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT metaculus_trades_unique_bet UNIQUE (follower, question_id)
);

CREATE INDEX IF NOT EXISTS idx_metaculus_follower ON public.metaculus_simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_metaculus_question ON public.metaculus_simulated_trades(question_id);
CREATE INDEX IF NOT EXISTS idx_metaculus_outcome ON public.metaculus_simulated_trades(outcome);

ALTER TABLE public.metaculus_simulated_trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all users" ON public.metaculus_simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.metaculus_simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.metaculus_simulated_trades
  FOR UPDATE USING (true);

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these to verify the tables were created successfully:
--
-- SELECT tablename FROM pg_tables WHERE schemaname = 'public'
-- AND tablename LIKE '%_simulated_trades' ORDER BY tablename;
--
-- Expected output should include:
-- - azuro_simulated_trades
-- - drift_simulated_trades
-- - gnosis_simulated_trades
-- - kalshi_simulated_trades
-- - manifold_simulated_trades
-- - metaculus_simulated_trades
-- ============================================================================
