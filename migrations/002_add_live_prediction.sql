-- Migration 002: Add is_live_prediction flag to agent_signals
-- Distinguishes real predictions (committed before outcome) from retroactive demo data.
-- Run this in the Supabase SQL editor for project xgjavxhzeaxqwflbsmrk

ALTER TABLE agent_signals
  ADD COLUMN IF NOT EXISTS is_live_prediction boolean DEFAULT false;
