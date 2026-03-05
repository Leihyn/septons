import Shell from '@/components/Shell';
import { fetchHealth, fetchAgentLogs, relativeTime } from '@/lib/api';

const AGENT_META: Record<string, { desc: string; detail: string; cron: string }> = {
  'market-scout':        { desc: 'Identifies mispriced markets across protocols.',   cron: '*/5 * * * *',  detail: 'Fetches open markets every 5 minutes, analyses pool splits, momentum, and matched news headlines. Generates directional signals with confidence scores. High-confidence signals are committed onchain before markets resolve — accuracy is verified by Chainlink, not self-reported.' },
  'autonomous-trader':   { desc: 'Executes signals on supported DeFi protocols.',    cron: '*/5 * * * *',  detail: 'Reads active signals and places bets through the configured ProtocolAdapter on DeFi prediction markets (Azuro, SX Bet, Limitless). Applies risk limits, monitors open positions, and claims resolved winnings. Operates in simulation mode by default.' },
  'portfolio-manager':   { desc: 'Allocates based on signal alignment.',             cron: '0 0 * * *',    detail: 'Reviews active signals and open positions to recommend capital allocation. Cross-references trader activity against live Market Scout signals to assess thesis alignment. Updates recommendations daily.' },
  'intelligence-advisor':{ desc: 'Natural language Q&A on signals and positions.',   cron: 'on-demand',    detail: 'Answers questions about active signals, open positions, and portfolio allocation using live database context. No cached answers — every response reflects the current state of the system.' },
};

export default async function AgentsPage() {
  let health = null;
  let logs = null;
  try { health = await fetchHealth(); }    catch { /* ignore */ }
  try { logs   = await fetchAgentLogs(); } catch { /* ignore */ }

  const statuses = health?.agents ?? {};
  const recentLogs = (logs?.logs ?? []) as Array<{ agent_name: string; action: string; created_at: string; error?: string; duration_ms?: number }>;

  return (
    <Shell pageTitle="Agents">
      <div style={{ marginBottom: 'var(--sp-8)', paddingBottom: 'var(--sp-6)', borderBottom: '1px solid var(--border-faint)' }}>
        <h1>Agents</h1>
        <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
          Market Scout generates signals. Three agents act on them.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-4)' }}>
        {Object.entries(AGENT_META).map(([key, meta]) => {
          const agentInfo = statuses[key];
          const status    = agentInfo?.status ?? 'idle';
          const active    = status === 'running';
          const error     = status === 'error';
          const agentLogs = recentLogs.filter(l => l.agent_name === key).slice(0, 3);

          return (
            <div className="bento-cell" key={key} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, marginBottom: 4 }}>
                    {key.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ')}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{meta.desc}</div>
                </div>
                <span className={`badge ${active ? 'active' : error ? 'warn' : 'idle'}`}>
                  {status}
                </span>
              </div>

              <p style={{ fontSize: 12, color: 'var(--text-2)', lineHeight: 1.6 }}>{meta.detail}</p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 'var(--sp-3)', borderTop: '1px solid var(--border-faint)', paddingTop: 'var(--sp-3)' }}>
                <div>
                  <span style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>Schedule</span>
                  <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>{meta.cron}</span>
                </div>
                <div>
                  <span style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>Last activity</span>
                  <span style={{ fontSize: 11, color: 'var(--text-2)', fontVariantNumeric: 'tabular-nums' }}>
                    {agentLogs[0] ? relativeTime(agentLogs[0].created_at) : '—'}
                  </span>
                </div>
              </div>

              {agentLogs.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border-faint)', paddingTop: 'var(--sp-3)' }}>
                  <span style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-2)' }}>Recent activity</span>
                  {agentLogs.map((l, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: l.error ? 'var(--err)' : 'var(--text-2)', padding: '3px 0', borderBottom: i < agentLogs.length - 1 ? '1px solid var(--border-faint)' : 'none' }}>
                      <span>{l.action}</span>
                      <span style={{ color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>{relativeTime(l.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Shell>
  );
}
