-- Migration: onchain tracking columns for Phase 5 (CRE + CCIP) and Phase 6 (news)
-- Run after 001_signal_model_v2.sql

ALTER TABLE agent_signals
  ADD COLUMN IF NOT EXISTS onchain_tx_hash    text,       -- SignalRegistry commitSignal tx hash
  ADD COLUMN IF NOT EXISTS signal_registry_id text,       -- bytes32 signalId committed onchain
  ADD COLUMN IF NOT EXISTS ccip_tx_hash       text,       -- CCIP broadcast tx hash on BSC
  ADD COLUMN IF NOT EXISTS headlines          jsonb DEFAULT '[]'; -- [{ title, source, url, published_at }]

-- Index for frontend headline queries
CREATE INDEX IF NOT EXISTS idx_signals_onchain ON agent_signals(signal_registry_id)
  WHERE signal_registry_id IS NOT NULL;
