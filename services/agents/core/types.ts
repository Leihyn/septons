import type Anthropic from '@anthropic-ai/sdk';

// ---------------------------------------------------------------------------
// Tool
// ---------------------------------------------------------------------------
// Bundles an Anthropic-compatible tool definition with its executor function.
// Every agent holds an array of these — the definition goes to Claude, the
// execute function is called when Claude requests it.
// ---------------------------------------------------------------------------
export interface Tool {
  definition: Anthropic.Tool;
  execute(input: Record<string, unknown>): Promise<unknown>;
}

// ---------------------------------------------------------------------------
// Orchestrator events
// ---------------------------------------------------------------------------
export interface SignalNewEvent {
  signalId: number;
  platform: string;
  marketId: string;
  direction: string;
  confidence: number;
}

export interface PositionResolvedEvent {
  positionId: string;
  agentWallet: string;
  platform: string;
  marketId: string;
  outcome: 'won' | 'lost';
  pnl: number;
}

export interface AgentErrorEvent {
  name: string;
  error: unknown;
}

// Typed event map for the Orchestrator EventEmitter
export interface OrchestratorEvents {
  'signal:new': (event: SignalNewEvent) => void;
  'position:resolved': (event: PositionResolvedEvent) => void;
  'agent:error': (event: AgentErrorEvent) => void;
}
