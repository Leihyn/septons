'use client';

import { useState, useEffect, useRef } from 'react';
import type { Signal } from '@/lib/api';
import { relativeTime } from '@/lib/api';

const BASE_WS = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005')
  .replace(/^https?/, 'ws');
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? 'dev-key-change-me';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005';

function SignalAction({ signalId, label, endpoint }: { signalId: string; label: string; endpoint: string }) {
  const [state, setState] = useState<'idle' | 'running' | 'done' | 'error'>('idle');

  async function trigger(e: React.MouseEvent) {
    e.stopPropagation();
    if (state === 'running') return;
    setState('running');
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'X-API-Key': API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ signal_id: signalId }),
      });
      if (!res.ok) throw new Error(`${res.status}`);
      setState('done');
      setTimeout(() => setState('idle'), 3000);
    } catch {
      setState('error');
      setTimeout(() => setState('idle'), 3000);
    }
  }

  const text = state === 'running' ? 'Running...' : state === 'done' ? 'Triggered' : state === 'error' ? 'Failed' : label;

  return (
    <button
      onClick={trigger}
      disabled={state === 'running'}
      style={{
        fontSize: 11, fontFamily: 'var(--font-mono)',
        padding: '4px 12px',
        background: state === 'done' ? 'var(--accent-dim)' : state === 'error' ? 'var(--err-dim)' : 'var(--accent-dim)',
        color: state === 'done' ? 'var(--accent)' : state === 'error' ? 'var(--err)' : 'var(--accent)',
        border: '1px solid var(--border)',
        cursor: state === 'running' ? 'not-allowed' : 'pointer',
        transition: 'background 200ms ease-out',
      }}
    >
      {text}
    </button>
  );
}

const STATUS_FILTERS = ['all', 'active', 'acted', 'expired'] as const;

function getMarketUrl(platform: string, marketId: string, title: string | null): string | null {
  switch (platform) {
    case 'polymarket': {
      // Polymarket uses slug URLs — generate from title if available
      if (title) {
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return `https://polymarket.com/event/${slug}`;
      }
      return 'https://polymarket.com';
    }
    case 'kalshi': {
      const raw = marketId.replace(/^kalshi-/, '');
      return `https://kalshi.com/markets/${raw.split('-')[0]}`;
    }
    case 'sxbet':      return 'https://sx.bet';
    case 'azuro':      return 'https://azuro.org';
    case 'limitless':  return 'https://limitless.exchange';
    default:           return null;
  }
}

const filterBtn = (active: boolean): React.CSSProperties => ({
  background: active ? 'var(--bg-3)' : 'var(--bg-1)',
  border: 'none', cursor: 'pointer', fontFamily: 'var(--font-mono)',
  fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase' as const,
  padding: 'var(--sp-2) var(--sp-3)',
  color: active ? 'var(--text)' : 'var(--text-3)',
});

export default function SignalsClient({ initialSignals, error }: { initialSignals: Signal[]; error: boolean }) {
  const [signals, setSignals]       = useState<Signal[]>(initialSignals);
  const [newIds, setNewIds]         = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter]     = useState<typeof STATUS_FILTERS[number]>('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const wsRef = useRef<WebSocket | null>(null);

  // WebSocket — live signal updates
  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout>;

    const connect = () => {
      try {
        const ws = new WebSocket(`${BASE_WS}/ws`);
        wsRef.current = ws;

        ws.onopen = () => ws.send(JSON.stringify({ type: 'auth', apiKey: API_KEY }));

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data as string);
            if (msg.type !== 'signal' || !msg.data) return;
            const sig = msg.data as Signal;
            setSignals(prev => prev.some(s => s.id === sig.id) ? prev : [sig, ...prev]);
            setNewIds(prev => { const n = new Set(prev); n.add(sig.id); return n; });
            setTimeout(() => setNewIds(prev => { const n = new Set(prev); n.delete(sig.id); return n; }), 3000);
          } catch { /* ignore malformed */ }
        };

        ws.onclose = () => { retryTimer = setTimeout(connect, 5000); };
        ws.onerror = () => ws.close();
      } catch { /* ignore connection failure */ }
    };

    connect();
    return () => { clearTimeout(retryTimer); wsRef.current?.close(); };
  }, []);

  // Stats (always from active signals, regardless of filter)
  const active       = signals.filter(s => s.status === 'active');
  const livePlatforms = [...new Set(active.map(s => s.platform))];
  const avgConf      = active.length > 0
    ? Math.round(active.reduce((s, x) => s + x.confidence, 0) / active.length * 100)
    : 0;
  const highConv = active.filter(s => s.confidence >= 0.80).length;

  // Platform filter tabs
  const allPlatforms   = [...new Set(signals.map(s => s.platform))].sort();
  const platformCounts = active.reduce<Record<string, number>>(
    (a, s) => ({ ...a, [s.platform]: (a[s.platform] ?? 0) + 1 }), {}
  );

  // Visible rows
  const visible = signals.filter(s =>
    (statusFilter === 'all' || s.status === statusFilter) &&
    (platformFilter === 'all' || s.platform === platformFilter)
  );

  if (error) {
    return (
      <div className="error-banner" role="alert">
        Failed to load signals. Run schema.sql in Supabase to create the tables.
      </div>
    );
  }

  return (
    <>
      {/* ── Stats bar ─────────────────────────────────────────────── */}
      <div className="stats-bar">
        {([
          { label: 'Active signals',       value: active.length,       accent: true  },
          { label: 'Markets tracked',      value: livePlatforms.length               },
          { label: 'Avg AI confidence',    value: `${avgConf}%`                      },
          { label: 'High confidence (≥80%)', value: highConv                         },
        ] as { label: string; value: string | number; accent?: boolean }[]).map(({ label, value, accent }) => (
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

      {/* ── Filter bar ────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 1, marginBottom: 1, background: 'var(--border-faint)', flexWrap: 'wrap' }}>
        {STATUS_FILTERS.map(f => (
          <button key={f} onClick={() => setStatusFilter(f)} style={filterBtn(statusFilter === f)}>
            {f}
            <span style={{ marginLeft: 4, color: 'var(--text-3)' }}>
              {f === 'all' ? signals.length : signals.filter(s => s.status === f).length}
            </span>
          </button>
        ))}
        <div style={{ width: 1, background: 'var(--border)' }} />
        <button onClick={() => setPlatformFilter('all')} style={filterBtn(platformFilter === 'all')}>
          ALL PLATFORMS
        </button>
        {allPlatforms.map(p => (
          <button key={p} onClick={() => setPlatformFilter(p)} style={filterBtn(platformFilter === p)}>
            {p}
            {platformCounts[p] != null && (
              <span style={{ marginLeft: 4, color: platformFilter === p ? 'var(--accent)' : 'var(--text-3)' }}>
                {platformCounts[p]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Dense table ───────────────────────────────────────────── */}
      {visible.length === 0 ? (
        <div className="empty-state">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M4 24L10 16l6 4 8-10L28 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <p style={{ fontSize: 12 }}>No signals</p>
          <p style={{ fontSize: 11, color: 'var(--text-3)' }}>Market Scout runs every 5 minutes</p>
        </div>
      ) : (
        <div style={{ background: 'var(--bg-1)', border: '1px solid var(--border)' }}>
          {/* Header */}
          <div className="sig-table-header" style={{
            display: 'grid', gridTemplateColumns: '85px 110px 130px 52px 1fr 75px 52px',
            padding: 'var(--sp-2) var(--sp-4)', gap: 'var(--sp-3)',
            background: 'var(--bg)', borderBottom: '1px solid var(--border)',
            fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-3)',
          }}>
            <span>Platform</span>
            <span>Direction</span>
            <span>Price edge</span>
            <span>Confidence</span>
            <span>Question</span>
            <span>Status</span>
            <span>Age</span>
          </div>

          {/* Rows */}
          {visible.map(s => {
            const cur  = s.current_price != null ? Math.round(s.current_price * 100) : null;
            const tgt  = s.target_price  != null ? Math.round(s.target_price  * 100) : null;
            const edge = cur != null && tgt != null ? tgt - cur : null;
            const isBuy = s.direction === 'BUY' || s.direction === 'YES' || s.direction === 'BULL' || s.direction === 'OVER';
            const isNew      = newIds.has(s.id);
            const isExpanded = expandedId === s.id;
            const url        = getMarketUrl(s.platform, s.market_id, s.market_title ?? null);

            return (
              <div key={s.id}>
                <div
                  role="row"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : s.id)}
                  className="signal-row"
                  style={{
                    gridTemplateColumns: '85px 110px 130px 52px 1fr 75px 52px',
                    borderBottom: isExpanded ? 'none' : '1px solid var(--border-faint)',
                    background: isNew ? 'rgba(161,244,197,0.07)' : 'transparent',
                    transition: 'background 1.2s ease',
                    fontSize: 12, cursor: 'pointer',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-2)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = isNew ? 'rgba(161,244,197,0.07)' : 'transparent'; }}
                >
                  <span className="sig-col-platform" style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {s.platform}
                  </span>

                  <span className="sig-col-direction" style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                    <span style={{
                      fontSize: 10, fontWeight: 500, padding: '1px 5px', flexShrink: 0,
                      background: isBuy ? 'var(--accent-dim)' : 'var(--err-dim)',
                      color: isBuy ? 'var(--accent)' : 'var(--err)',
                    }}>{isBuy ? 'Bullish' : 'Bearish'}</span>
                    {s.outcome && (
                      <span style={{ fontSize: 11, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.outcome}
                      </span>
                    )}
                  </span>

                  <span className="sig-col-edge" style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                    {cur != null && tgt != null && edge != null
                      ? <>{cur}¢ – {tgt}¢ <span style={{ color: edge > 0 ? 'var(--accent)' : 'var(--err)', fontSize: 10 }}>({edge > 0 ? '+' : ''}{edge} pts)</span></>
                      : <span style={{ color: 'var(--text-3)' }}>—</span>}
                  </span>

                  <span className="sig-col-conf" style={{
                    fontSize: 11, fontVariantNumeric: 'tabular-nums',
                    color: s.confidence >= 0.80 ? 'var(--accent)' : 'var(--text-2)',
                  }}>
                    {Math.round(s.confidence * 100)}%
                  </span>

                  <span className="sig-col-question" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 'var(--sp-2)' }}>
                    {url
                      ? <a
                          href={url} target="_blank" rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          style={{ color: 'var(--text)', textDecoration: 'none' }}
                          onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text)')}
                        >{s.market_title ?? s.market_id}</a>
                      : (s.market_title ?? s.market_id)}
                  </span>

                  <span className={`sig-col-status badge ${s.status}`}>{s.status}</span>

                  <span className="sig-col-age" style={{ fontSize: 11, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                    {relativeTime(s.created_at)}
                  </span>
                </div>

                {/* Expanded: reasoning + headlines */}
                {isExpanded && (s.reasoning || (s.headlines && s.headlines.length > 0)) && (
                  <div style={{
                    padding: 'var(--sp-3) var(--sp-4) var(--sp-4)',
                    background: 'var(--bg)',
                    borderBottom: '1px solid var(--border-faint)',
                    borderLeft: '2px solid var(--accent)',
                    display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)',
                  }}>
                    {s.reasoning && (
                      <p style={{ fontSize: 12, color: 'var(--text-2)', lineHeight: 1.6, margin: 0 }}>
                        {s.reasoning}
                      </p>
                    )}
                    {s.headlines && s.headlines.length > 0 && (
                      <div>
                        <div style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-2)' }}>
                          Context at signal time
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {s.headlines.map((h, i) => (
                            <div key={i} style={{ display: 'flex', gap: 'var(--sp-3)', alignItems: 'baseline' }}>
                              <span style={{ fontSize: 10, color: 'var(--text-3)', flexShrink: 0, minWidth: 60 }}>
                                {h.source}
                              </span>
                              {h.url
                                ? <a href={h.url} target="_blank" rel="noopener noreferrer"
                                    style={{ fontSize: 11, color: 'var(--text-2)', textDecoration: 'none', lineHeight: 1.4 }}
                                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
                                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-2)')}
                                  >{h.title}</a>
                                : <span style={{ fontSize: 11, color: 'var(--text-2)', lineHeight: 1.4 }}>{h.title}</span>
                              }
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {s.signal_registry_id && (
                      <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                        onchain: {s.signal_registry_id.slice(0, 18)}…
                        {s.onchain_tx_hash && (
                          <span style={{ marginLeft: 8 }}>{s.onchain_tx_hash.slice(0, 12)}…</span>
                        )}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 'var(--sp-3)', paddingTop: 'var(--sp-2)', borderTop: '1px solid var(--border-faint)', marginTop: 'var(--sp-2)' }}>
                      <SignalAction signalId={s.id} label="Execute Trade" endpoint="/agents/trader-monitor/trigger" />
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          style={{
                            fontSize: 11, fontFamily: 'var(--font-mono)',
                            padding: '4px 12px', background: 'var(--bg-2)',
                            border: '1px solid var(--border)', color: 'var(--text-2)',
                            textDecoration: 'none', cursor: 'pointer',
                          }}
                        >
                          View on {s.platform}
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
