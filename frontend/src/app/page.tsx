import Shell from '@/components/Shell';
import AccuracyWidget from '@/components/AccuracyWidget';
import { fetchHealth, fetchSignals, relativeTime } from '@/lib/api';

const AGENTS = [
  { key: 'market-scout',         name: 'Market Scout',         cron: 'Every 5 min'  },
  { key: 'autonomous-trader',    name: 'Autonomous Trader',    cron: 'Every 5 min'  },
  { key: 'portfolio-manager',    name: 'Portfolio Manager',    cron: 'Daily'        },
  { key: 'intelligence-advisor', name: 'Intelligence Advisor', cron: 'On demand'    },
];

export default async function Dashboard() {
  let health  = null;
  let signals = null;
  try { health  = await fetchHealth(); }                                catch { /* ignore */ }
  try { signals = await fetchSignals({ status: 'active', limit: 10 }); } catch { /* ignore */ }

  const activeSignals  = signals?.signals ?? [];
  const agentStatuses  = health?.agents ?? {};
  const livePlatforms  = [...new Set(activeSignals.map(s => s.platform))];
  const avgConf        = activeSignals.length > 0
    ? Math.round(activeSignals.reduce((s, x) => s + x.confidence, 0) / activeSignals.length * 100)
    : 0;
  const highConv = activeSignals.filter(s => s.confidence >= 0.80).length;

  return (
    <Shell pageTitle="Dashboard" signalCount={activeSignals.length}>

      {!health && (
        <div className="error-banner" role="alert" style={{ marginBottom: 1 }}>
          Cannot reach API — is the server running on port 3005?
        </div>
      )}

      {/* ── Stats bar ───────────────────────────────────────────────── */}
      <div className="stats-bar">
        {[
          { label: 'Active signals',      value: activeSignals.length, accent: true },
          { label: 'Markets tracked',     value: livePlatforms.length               },
          { label: 'Avg AI confidence',   value: `${avgConf}%`                      },
          { label: 'High confidence (≥80%)', value: highConv                        },
        ].map(({ label, value, accent }) => (
          <div key={label} style={{ background: 'var(--bg-1)', padding: 'var(--sp-3) var(--sp-4)' }}>
            <div style={{ fontSize: 10, color: 'var(--text-3)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4 }}>
              {label}
            </div>
            <div style={{ fontSize: 22, fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', color: accent ? 'var(--accent)' : 'var(--text)' }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* ── Accuracy widget ─────────────────────────────────────────── */}
      <div style={{ marginBottom: 1 }}>
        <AccuracyWidget />
      </div>

      {/* ── Active signal feed ──────────────────────────────────────── */}
      <div style={{ marginBottom: 'var(--sp-6)' }}>
        <div className="section-label" style={{ marginTop: 'var(--sp-5)' }}>Active signals</div>

        {activeSignals.length === 0 ? (
          <div className="empty-state">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M4 24L10 16l6 4 8-10L28 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <p style={{ fontSize: 12 }}>No active signals</p>
            <p style={{ fontSize: 11, color: 'var(--text-3)' }}>Market Scout runs every 5 minutes</p>
          </div>
        ) : (
          <div style={{ background: 'var(--bg-1)', border: '1px solid var(--border)' }}>
            {/* Header */}
            <div className="sig-table-header" style={{
              display: 'grid', gridTemplateColumns: '85px 110px 150px 110px 1fr 52px',
              padding: 'var(--sp-2) var(--sp-4)', gap: 'var(--sp-3)',
              background: 'var(--bg)', borderBottom: '1px solid var(--border)',
              fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-3)',
            }}>
              <span>Platform</span>
              <span>Direction</span>
              <span>Price edge</span>
              <span>AI confidence</span>
              <span>Question</span>
              <span>Age</span>
            </div>

            {activeSignals.map(s => {
              const cur  = s.current_price != null ? Math.round(s.current_price * 100) : null;
              const tgt  = s.target_price  != null ? Math.round(s.target_price  * 100) : null;
              const edge = cur != null && tgt != null ? tgt - cur : null;
              const isBuy = s.direction === 'BUY' || s.direction === 'YES' || s.direction === 'BULL' || s.direction === 'OVER';
              // Human-readable direction badge: "Bullish" / "Bearish", or outcome label if non-binary
              const badge = isBuy ? 'Bullish' : 'Bearish';
              return (
                <div key={s.id} className="signal-row" style={{ gridTemplateColumns: '85px 110px 150px 110px 1fr 52px' }}>
                  <span className="sig-col-platform" style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {s.platform}
                  </span>
                  <span className="sig-col-direction">
                    <span style={{
                      fontSize: 10, fontWeight: 500, padding: '2px 7px',
                      background: isBuy ? 'var(--accent-dim)' : 'var(--err-dim)',
                      color: isBuy ? 'var(--accent)' : 'var(--err)',
                    }}>{badge}</span>
                  </span>
                  <span className="sig-col-edge" style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {cur != null && tgt != null && edge != null
                      ? <>
                          {cur}¢ → {tgt}¢{' '}
                          <span style={{ color: edge > 0 ? 'var(--accent)' : 'var(--err)', fontSize: 10 }}>
                            ({edge > 0 ? '+' : ''}{edge} pts)
                          </span>
                        </>
                      : <span style={{ color: 'var(--text-3)' }}>—</span>}
                  </span>
                  <span className="sig-col-conf" style={{
                    fontSize: 11, fontVariantNumeric: 'tabular-nums',
                    color: s.confidence >= 0.80 ? 'var(--accent)' : 'var(--text-2)',
                  }}>
                    {Math.round(s.confidence * 100)}%
                  </span>
                  <span className="sig-col-question" style={{ fontSize: 12, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.market_title ?? s.market_id}
                  </span>
                  <span className="sig-col-age" style={{ fontSize: 11, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                    {relativeTime(s.created_at)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Compact agent status strip ──────────────────────────────── */}
      <div>
        <div className="section-label">Agents</div>
        <div style={{ background: 'var(--bg-1)', border: '1px solid var(--border)', display: 'flex', flexWrap: 'wrap' }}>
          {AGENTS.map((agent, i) => {
            const s = agentStatuses[agent.key];
            const isActive = s?.status === 'active';
            const isError  = s?.status === 'error';
            return (
              <div key={agent.key} style={{
                flex: '1 1 180px', padding: 'var(--sp-3) var(--sp-4)',
                borderRight: i < AGENTS.length - 1 ? '1px solid var(--border-faint)' : 'none',
                display: 'flex', alignItems: 'center', gap: 'var(--sp-3)',
              }}>
                <span className={`status-dot ${isActive ? 'live' : isError ? 'err' : 'idle'}`} aria-hidden="true" />
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text)' }}>{agent.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                    {s?.lastRun ? relativeTime(s.lastRun) : agent.cron}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── System metadata ─────────────────────────────────────────── */}
      {health && (
        <div style={{ marginTop: 'var(--sp-4)', fontSize: 11, color: 'var(--text-3)' }}>
          Service running · uptime {Math.floor(health.uptime / 60)}m
        </div>
      )}

    </Shell>
  );
}
