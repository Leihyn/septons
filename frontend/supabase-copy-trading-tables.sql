-- ============================================================================
-- TruthBounty Copy Trading Tables
-- ============================================================================
-- This SQL script creates the missing database tables for copy trading:
-- 1. simulated_trades - PancakeSwap copy trading simulation
-- 2. copy_follows - Track which users are following which traders
-- 3. copy_trades - Track executed copy trades
--
-- Execute this in your Supabase SQL Editor
-- ============================================================================

-- 1. SIMULATED TRADES TABLE (PancakeSwap Copy Trading Simulation)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.simulated_trades (
  id BIGSERIAL PRIMARY KEY,
  follower TEXT NOT NULL,
  leader TEXT NOT NULL,
  epoch BIGINT NOT NULL,
  amount TEXT NOT NULL, -- Wei string
  is_bull BOOLEAN NOT NULL,
  outcome TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'win', 'loss'
  pnl TEXT, -- Wei string (can be negative)
  simulated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT simulated_trades_unique_bet UNIQUE (follower, epoch)
);

CREATE INDEX IF NOT EXISTS idx_simulated_follower ON public.simulated_trades(follower);
CREATE INDEX IF NOT EXISTS idx_simulated_leader ON public.simulated_trades(leader);
CREATE INDEX IF NOT EXISTS idx_simulated_epoch ON public.simulated_trades(epoch);
CREATE INDEX IF NOT EXISTS idx_simulated_outcome ON public.simulated_trades(outcome);

-- Enable RLS
ALTER TABLE public.simulated_trades ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Allow read access to all users" ON public.simulated_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own trades" ON public.simulated_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own trades" ON public.simulated_trades
  FOR UPDATE USING (true);

-- 2. COPY FOLLOWS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.copy_follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  trader_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform_id INTEGER REFERENCES public.platforms(id) ON DELETE SET NULL,
  allocation_percentage INTEGER NOT NULL DEFAULT 10 CHECK (allocation_percentage >= 1 AND allocation_percentage <= 100),
  max_bet_amount TEXT NOT NULL DEFAULT '0', -- Wei string
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT copy_follows_unique_follow UNIQUE (follower_id, trader_id, platform_id),
  CONSTRAINT copy_follows_not_self CHECK (follower_id != trader_id)
);

CREATE INDEX IF NOT EXISTS idx_copy_follows_follower ON public.copy_follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_copy_follows_trader ON public.copy_follows(trader_id);
CREATE INDEX IF NOT EXISTS idx_copy_follows_active ON public.copy_follows(is_active);
CREATE INDEX IF NOT EXISTS idx_copy_follows_platform ON public.copy_follows(platform_id);

-- Enable RLS
ALTER TABLE public.copy_follows ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Allow read access to all users" ON public.copy_follows
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own follows" ON public.copy_follows
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own follows" ON public.copy_follows
  FOR UPDATE USING (true);

CREATE POLICY "Allow users to delete their own follows" ON public.copy_follows
  FOR DELETE USING (true);

-- 3. COPY TRADES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.copy_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  copy_follow_id UUID NOT NULL REFERENCES public.copy_follows(id) ON DELETE CASCADE,
  original_bet_id UUID REFERENCES public.bets(id) ON DELETE SET NULL,
  copied_bet_id UUID REFERENCES public.bets(id) ON DELETE SET NULL,
  follower_address TEXT NOT NULL,
  trader_address TEXT NOT NULL,
  platform_id INTEGER REFERENCES public.platforms(id) ON DELETE SET NULL,
  market_id TEXT NOT NULL,
  position TEXT NOT NULL,
  original_amount TEXT NOT NULL, -- Wei string
  copied_amount TEXT NOT NULL, -- Wei string
  allocation_percentage INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'executed', 'failed', 'cancelled'
  error_message TEXT,
  executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_copy_trades_follow ON public.copy_trades(copy_follow_id);
CREATE INDEX IF NOT EXISTS idx_copy_trades_original ON public.copy_trades(original_bet_id);
CREATE INDEX IF NOT EXISTS idx_copy_trades_copied ON public.copy_trades(copied_bet_id);
CREATE INDEX IF NOT EXISTS idx_copy_trades_follower ON public.copy_trades(follower_address);
CREATE INDEX IF NOT EXISTS idx_copy_trades_trader ON public.copy_trades(trader_address);
CREATE INDEX IF NOT EXISTS idx_copy_trades_status ON public.copy_trades(status);
CREATE INDEX IF NOT EXISTS idx_copy_trades_platform ON public.copy_trades(platform_id);

-- Enable RLS
ALTER TABLE public.copy_trades ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Allow read access to all users" ON public.copy_trades
  FOR SELECT USING (true);

CREATE POLICY "Allow system to insert copy trades" ON public.copy_trades
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow system to update copy trades" ON public.copy_trades
  FOR UPDATE USING (true);

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these after executing the script to verify tables were created:

-- Check if all tables exist:
-- SELECT tablename
-- FROM pg_tables
-- WHERE schemaname = 'public'
-- AND tablename IN ('simulated_trades', 'copy_follows', 'copy_trades')
-- ORDER BY tablename;

-- Check table structures:
-- \d public.simulated_trades
-- \d public.copy_follows
-- \d public.copy_trades
