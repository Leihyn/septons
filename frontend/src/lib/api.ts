const BASE   = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? 'dev-key-change-me';

function authHeaders(): Record<string, string> {
  return API_KEY ? { 'X-API-Key': API_KEY } : {};
}

export interface Headline {
  title: string;
  source: string;
  url: string;
  publishedAt: string; // GDELT seendate: YYYYMMDDHHMMSS
}

export interface Signal {
  id: string;
  platform: string;
  market_id: string;
  market_title: string | null;
  direction: 'BUY' | 'SELL' | 'YES' | 'NO' | 'BULL' | 'BEAR' | 'OVER' | 'UNDER';
  outcome: string | null;        // e.g. "YES", "TRUMP", "Arsenal"
  current_price: number | null;  // market's price (0–1)
  target_price: number | null;   // our estimate (0–1)
  confidence: number;
  reasoning: string | null;
  status: 'active' | 'expired' | 'acted' | 'resolved';
  expires_at: string | null;
  created_at: string;
  headlines: Headline[] | null;
  signal_registry_id: string | null;
  onchain_tx_hash: string | null;
}

export interface Position {
  id: string;
  agent_wallet: string;
  platform: string;
  market_id: string;
  market_title: string | null;
  direction: string;
  amount: number;
  currency: string;
  odds_at_entry: number | null;
  potential_payout: number | null;
  tx_hash: string | null;
  onchain_tx_hash: string | null;
  status: 'open' | 'won' | 'lost' | 'claimed' | 'cancelled';
  pnl: number | null;
  is_simulation: boolean;
  resolved_at: string | null;
  created_at: string;
}

export interface Allocation {
  id: string;
  user_address: string;
  trader_address: string;
  platform: string | null;
  allocation_pct: number;
  max_bet_amount: string | null;
  quality_score: number | null;
  reasoning: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AgentStatus {
  name: string;
  status: 'active' | 'idle' | 'error';
  lastRun: string | null;
  nextRun: string | null;
  cron: string;
}

export interface HealthResponse {
  ok: boolean;
  uptime: number;
  agents: Record<string, { status: string; lastRun?: string | null; nextRun?: string | null }>;
  adapter: string;
  mode: string;
  ts: string;
}

export interface SignalsResponse {
  signals: Signal[];
  count: number;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${BASE}/health`, { next: { revalidate: 30 } });
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function fetchSignals(params?: {
  status?: string;
  platform?: string;
  limit?: number;
}): Promise<SignalsResponse> {
  const url = new URL(`${BASE}/signals`);
  if (params?.status)   url.searchParams.set('status', params.status);
  if (params?.platform) url.searchParams.set('platform', params.platform);
  if (params?.limit)    url.searchParams.set('limit', String(params.limit));
  const res = await fetch(url.toString(), { headers: authHeaders(), cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch signals');
  return res.json();
}

export async function fetchAgentStatus(): Promise<{ agents: AgentStatus[] }> {
  const res = await fetch(`${BASE}/agents/status`, { headers: authHeaders(), cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch agent status');
  return res.json();
}

export async function fetchAgentLogs(agent?: string): Promise<{ logs: unknown[] }> {
  const url = new URL(`${BASE}/agents/logs`);
  if (agent) url.searchParams.set('agent', agent);
  const res = await fetch(url.toString(), { headers: authHeaders(), cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch logs');
  return res.json();
}

export async function fetchPositions(params?: { status?: string; limit?: number }): Promise<{ positions: Position[]; count: number }> {
  const url = new URL(`${BASE}/positions`);
  if (params?.status) url.searchParams.set('status', params.status);
  if (params?.limit)  url.searchParams.set('limit', String(params.limit));
  const res = await fetch(url.toString(), { headers: authHeaders(), cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch positions');
  return res.json();
}

export async function fetchAllocations(): Promise<{ allocations: Allocation[]; count: number }> {
  const res = await fetch(`${BASE}/allocations`, { headers: authHeaders(), cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to fetch allocations');
  return res.json();
}

export async function askAdvisor(address: string, message: string): Promise<{ reply: string }> {
  const res = await fetch(`${BASE}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ address, message }),
  });
  if (!res.ok) throw new Error('Advisor request failed');
  return res.json();
}

export interface TrendingTopic {
  term: string;
  count: number;
  signalCount: number;
}

export async function fetchTrending(): Promise<{ trending: TrendingTopic[]; headlines: Headline[] }> {
  const res = await fetch(`${BASE}/trending`, { cache: 'no-store' });
  if (!res.ok) return { trending: [], headlines: [] };
  const data = await res.json();
  return { trending: data.trending ?? [], headlines: data.headlines ?? [] };
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function dirClass(dir: string): string {
  const d = dir.toLowerCase();
  return d === 'bull' || d === 'yes' || d === 'over' ? 'bull' : 'bear';
}
