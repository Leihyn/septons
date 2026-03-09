'use client';

import { useState, useRef, useEffect } from 'react';
import type { Signal, Headline } from '@/lib/api';
import { relativeTime } from '@/lib/api';

interface Props {
  signals: Signal[];
  agentStatuses: Record<string, { status: string; lastRun?: string | null }>;
  agentLogs: Array<{ agent_name: string; action: string; created_at: string; error?: string }>;
  connected: boolean;
  contractUrl?: string | null;
  explorerBase?: string | null;
  ledgerShort?: string | null;
  fallbackHeadlines?: Headline[];
}

const BASE_WS = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005').replace(/^https?/, 'ws');
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? 'dev-key-change-me';

const AGENT_DISPLAY: Record<string, string> = {
  'market-scout': 'MARKET_SCOUT',
  'autonomous-trader': 'AUTO_TRADER',
  'trader-monitor': 'AUTO_TRADER',
  'portfolio-manager': 'PORTFOLIO_MGR',
  'portfolio-rebalance': 'PORTFOLIO_MGR',
  'intelligence-advisor': 'INTEL_ADVISOR',
};

function isBullish(dir: string) {
  const d = dir.toUpperCase();
  return d === 'BUY' || d === 'YES' || d === 'BULL' || d === 'OVER';
}

function getSignalStatus(s: Signal): { label: string; cls: string; rowCls: string } {
  // Resolved signals (status=resolved or acted signals with on-chain tx)
  if (s.status === 'resolved' || (s.status === 'acted' && s.onchain_tx_hash)) {
    return { label: 'Resolved \u2713', cls: 'sig-status--resolved-ok', rowCls: 'row--resolved' };
  }
  if (s.onchain_tx_hash) {
    return { label: 'Committed', cls: 'sig-status--committed', rowCls: '' };
  }
  if (s.status === 'expired') {
    return { label: 'Expired', cls: 'sig-status--expired', rowCls: '' };
  }
  if (s.status === 'acted') {
    return { label: 'Acted', cls: 'sig-status--active', rowCls: '' };
  }
  return { label: 'Pending', cls: 'sig-status--pending', rowCls: '' };
}

function platformTag(p: string) {
  if (p === 'polymarket') return 'POLY';
  if (p === 'kalshi') return 'KSHI';
  return p.slice(0, 4).toUpperCase();
}

export default function DashboardClient({
  signals: initSignals,
  agentStatuses,
  connected,
  contractUrl,
  explorerBase,
  ledgerShort,
  fallbackHeadlines = [],
}: Props) {
  const [signals, setSignals] = useState(initSignals);
  const [askInput, setAskInput] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askReply, setAskReply] = useState('');
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout>;
    const connect = () => {
      try {
        // Connect without API key in URL — authenticate via first message
        const ws = new WebSocket(`${BASE_WS}/ws`);
        wsRef.current = ws;
        ws.onopen = () => {
          ws.send(JSON.stringify({ type: 'auth', apiKey: API_KEY }));
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data as string);
            if (msg.type === 'signal' && msg.data) {
              const sig = msg.data as Signal;
              setSignals(prev => prev.some(s => s.id === sig.id) ? prev : [sig, ...prev]);
            }
          } catch { /* ignore */ }
        };
        ws.onclose = () => { retryTimer = setTimeout(connect, 5000); };
        ws.onerror = () => ws.close();
      } catch { /* ignore */ }
    };
    connect();
    return () => { clearTimeout(retryTimer); wsRef.current?.close(); };
  }, []);

  // Sort signals: resolved first, then committed, then active/pending
  const sortedSignals = [...signals].sort((a, b) => {
    const rank = (s: Signal) => {
      if (s.status === 'resolved' || (s.status === 'acted' && s.onchain_tx_hash)) return 0;
      if (s.onchain_tx_hash) return 1;
      return 2;
    };
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  // Collect all headlines from signals, fall back to trending headlines
  const signalHeadlines: Array<Headline & { signalTitle: string }> = [];
  for (const s of signals) {
    if (s.headlines) {
      for (const h of s.headlines) {
        signalHeadlines.push({ ...h, signalTitle: s.market_title ?? s.market_id });
      }
    }
  }
  const allHeadlines: Array<Headline & { signalTitle: string }> = signalHeadlines.length > 0
    ? signalHeadlines
    : fallbackHeadlines.map(h => ({ ...h, signalTitle: 'Trending' }));

  const agentKeys = Object.keys(agentStatuses).length > 0
    ? Object.keys(agentStatuses)
    : ['market-scout', 'autonomous-trader', 'portfolio-manager', 'intelligence-advisor'];

  async function sendAsk() {
    const msg = askInput.trim();
    if (!msg || askLoading) return;
    setAskInput('');
    setAskLoading(true);
    setAskReply('');
    try {
      const res = await fetch(
        (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005') + '/ask',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
          body: JSON.stringify({ address: '0x0000000000000000000000000000000000000000', message: msg }),
        }
      );
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setAskReply(data.reply ?? data.response ?? JSON.stringify(data));
    } catch (e) {
      setAskReply(`Error: ${e instanceof Error ? e.message : 'unknown'}`);
    } finally {
      setAskLoading(false);
    }
  }

  return (
    <>
      <div className="dashboard-editorial">

        {/* ── CONTRACT PROOF BAR ── */}
        <header className="contract-bar">
          <span className="contract-bar__label">On-chain accuracy, verified by Chainlink</span>
          <div className="contract-bar__center">
            {contractUrl ? (
              <a href={contractUrl} target="_blank" rel="noopener noreferrer" className="contract-bar__link">
                Verify on-chain
              </a>
            ) : null}
          </div>
        </header>

        {/* ── SIGNAL FEED ── */}
        <section className="signal-feed" aria-label="Signal feed">
          <div className="section-header">
            <h2 className="section-header__title">Signals</h2>
            <span className="section-header__count">{signals.length}</span>
          </div>

          {sortedSignals.length === 0 ? (
            <div className="empty-state">
              Market Scout runs every 5 min. Signals will appear here.
            </div>
          ) : (
            <table className="signal-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Platform</th>
                  <th>Direction</th>
                  <th>Confidence</th>
                  <th className="col-market">Market</th>
                  <th>Edge</th>
                  <th>Age</th>
                </tr>
              </thead>
              <tbody>
                {sortedSignals.slice(0, 25).map((s) => {
                  const bull = isBullish(s.direction);
                  const conf = Math.round(s.confidence * 100);
                  const cur = s.current_price != null ? Math.round(s.current_price * 100) : null;
                  const tgt = s.target_price != null ? Math.round(s.target_price * 100) : null;
                  const diff = cur != null && tgt != null ? tgt - cur : null;
                  const status = getSignalStatus(s);
                  const txUrl = s.onchain_tx_hash && explorerBase
                    ? `${explorerBase}/tx/${s.onchain_tx_hash}`
                    : null;

                  return (
                    <tr key={s.id} className={status.rowCls}>
                      <td>
                        <span className={`sig-status ${status.cls}`}>
                          <span className="sig-status__dot" />
                          {txUrl ? (
                            <a href={txUrl} target="_blank" rel="noopener noreferrer" className="sig-tx-link">
                              {status.label}
                            </a>
                          ) : status.label}
                        </span>
                      </td>
                      <td><span className="sig-platform">{platformTag(s.platform)}</span></td>
                      <td><span className={bull ? 'sig-dir--yes' : 'sig-dir--no'}>{bull ? 'YES' : 'NO'}</span></td>
                      <td><span className={conf >= 85 ? 'sig-conf--high' : 'sig-conf--low'}>{conf}%</span></td>
                      <td className="col-market">{s.market_title ?? s.market_id}</td>
                      <td>
                        {diff != null ? (
                          <span className="sig-edge">
                            {cur}&cent; &ndash; {tgt}&cent;{' '}
                            <span className="sig-edge__gain">{diff > 0 ? '+' : ''}{diff}pp</span>
                          </span>
                        ) : (
                          <span className="sig-edge">-</span>
                        )}
                      </td>
                      <td><span className="sig-age">{relativeTime(s.created_at)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* ── TWO-COLUMN: HEADLINES + AGENTS ── */}
        <div className="two-col">

          {/* Left: Headlines */}
          <section aria-label="Matched headlines">
            <div className="section-header">
              <h2 className="section-header__title">Matched Headlines</h2>
              <span className="section-header__count">{allHeadlines.length}</span>
            </div>
            {allHeadlines.length === 0 ? (
              <div className="no-data-hint">
                No matched headlines yet.
              </div>
            ) : (
              <ul className="headline-list">
                {allHeadlines.slice(0, 20).map((h, i) => (
                  <li key={i} className="headline-item">
                    <span className="headline-source">{h.source.toUpperCase().replace(/\..*/g, '')}</span>
                    <span className="headline-text">
                      {h.url ? (
                        <a href={h.url} target="_blank" rel="noopener noreferrer">{h.title}</a>
                      ) : h.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Right: Agent Pipeline */}
          <section aria-label="Agent pipeline">
            <div className="section-header">
              <h2 className="section-header__title">Agent Pipeline</h2>
            </div>
            <ul className="agent-list-editorial">
              {agentKeys.map(key => {
                const info = agentStatuses[key];
                const isRunning = info?.status === 'running';
                const displayName = AGENT_DISPLAY[key] ?? key.toUpperCase().replace(/-/g, '_');
                return (
                  <li key={key} className="agent-item-editorial">
                    <span className="agent-name-editorial">{displayName}</span>
                    <span className="agent-dots-editorial" />
                    <span className={`agent-badge-editorial ${isRunning ? 'online' : 'standby'}`}>
                      {isRunning ? 'ONLINE' : 'STANDBY'}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="pipeline-hint">
              SCOUT <span className="pipeline-hint__sep">/</span>{' '}
              PM <span className="pipeline-hint__sep">/</span>{' '}
              ADVISOR <span className="pipeline-hint__sep">/</span>{' '}
              TRADER <span className="pipeline-hint__sep">/</span>{' '}
              ON-CHAIN
            </div>
          </section>

        </div>

        {/* ── ASK REPLY ── */}
        {askReply && (
          <div className="ask-reply">
            <span className="ask-reply__label">advisor</span>
            <p className="ask-reply__text">{askReply}</p>
          </div>
        )}

        {/* ── OFFLINE BANNER ── */}
        {!connected && (
          <div className="error-banner">
            API offline. Backend not responding on port 3005
          </div>
        )}
      </div>

      {/* ── ASK BAR (fixed bottom) ── */}
      <footer className="ask-bar-fixed">
        <form
          className="ask-bar-fixed__inner"
          onSubmit={e => { e.preventDefault(); sendAsk(); }}
        >
          <span className="ask-bar-fixed__prompt">septons</span>
          <label htmlFor="ask-input" className="sr-only">Ask a question</label>
          <input
            type="text"
            id="ask-input"
            className="ask-bar-fixed__input"
            placeholder={askLoading ? 'Thinking...' : 'Ask about any market, signal, or prediction...'}
            autoComplete="off"
            value={askInput}
            onChange={e => setAskInput(e.target.value)}
            disabled={askLoading}
          />
        </form>
      </footer>
    </>
  );
}
