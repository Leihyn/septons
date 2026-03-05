-- Migration 001: Add missing agent_signals columns
-- Run this in the Supabase SQL editor for project xgjavxhzeaxqwflbsmrk

ALTER TABLE agent_signals
  ADD COLUMN IF NOT EXISTS outcome       text,
  ADD COLUMN IF NOT EXISTS current_price numeric(6,4),
  ADD COLUMN IF NOT EXISTS target_price  numeric(6,4),
  ADD COLUMN IF NOT EXISTS headlines     jsonb DEFAULT '[]';
