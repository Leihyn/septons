// ---------------------------------------------------------------------------
// Tool
// ---------------------------------------------------------------------------
// Bundles a tool definition with its executor function.
// Definition shape matches both Anthropic and OpenAI function calling schemas
// (Anthropic uses input_schema, which we convert to OpenAI parameters in the
// LLM client layer — agent code never needs to know which provider is active).
// ---------------------------------------------------------------------------
export interface ToolDefinition {
  name: string;
  description?: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface Tool {
  definition: ToolDefinition;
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
  outcome?: string;
  current_price?: number;
  target_price?: number;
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
