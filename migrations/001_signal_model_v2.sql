-- Migration: Option C signal model
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor → New query)

ALTER TABLE agent_signals
  ADD COLUMN IF NOT EXISTS outcome       text,
  ADD COLUMN IF NOT EXISTS current_price numeric(5,4),
  ADD COLUMN IF NOT EXISTS target_price  numeric(5,4);

ALTER TABLE agent_signals DROP CONSTRAINT IF EXISTS agent_signals_direction_check;
ALTER TABLE agent_signals ADD CONSTRAINT agent_signals_direction_check
  CHECK (direction IN ('YES','NO','BULL','BEAR','OVER','UNDER','BUY','SELL'));
