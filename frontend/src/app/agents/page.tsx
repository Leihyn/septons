import Shell from '@/components/Shell';
import { fetchSignals, fetchPositions, relativeTime } from '@/lib/api';
import type { Signal, Position } from '@/lib/api';

export const dynamic = 'force-dynamic';

const EXPLORER_BASE = process.env.EXPLORER_URL?.replace(/\/address\/.*$/, '').replace(/\/$/, '')
  ?? process.env.TENDERLY_EXPLORER_URL?.replace(/\/address\/.*$/, '').replace(/\/$/, '')
  ?? 'https://sepolia.etherscan.io';

const REGISTRY_ADDRESS = process.env.SIGNAL_REGISTRY_ADDRESS ?? '0xbb6856f264cb2725ed39b0a95857cfba8ad0e3bd';
const LEDGER_ADDRESS = process.env.ACCURACY_LEDGER_ADDRESS ?? '';

interface PipelineRow {
  signal: Signal;
  position: Position | null;
}

function matchSignalToPosition(signal: Signal, positions: Position[]): Position | null {
  // Positions store market_id as "polymarket-{signal.market_id}" or similar
  return positions.find(p =>
    p.market_id.includes(signal.market_id) ||
    signal.market_id.includes(p.market_id.replace(/^polymarket-/, ''))
  ) ?? null;
}

function outcomeLabel(pos: Position): { text: string; cls: string } {
  if (pos.status === 'won') return { text: `Won +${pos.pnl?.toFixed(2)}`, cls: 'pipeline-outcome--won' };
  if (pos.status === 'lost') return { text: `Lost ${pos.pnl?.toFixed(2)}`, cls: 'pipeline-outcome--lost' };
  if (pos.status === 'claimed') return { text: `Claimed +${pos.pnl?.toFixed(2)}`, cls: 'pipeline-outcome--won' };
  return { text: 'Open', cls: 'pipeline-outcome--open' };
}

export default async function PipelinePage() {
  let signals: Signal[] = [];
  let positions: Position[] = [];
  let fetchError = false;

  try {
    const [sigRes, posRes] = await Promise.all([
      fetchSignals({ limit: 50 }),
      fetchPositions({ limit: 100 }),
    ]);
    signals = sigRes.signals;
    positions = posRes.positions;
  } catch {
    fetchError = true;
  }

  // Build pipeline rows: signals that have on-chain commits or positions
  const rows: PipelineRow[] = signals
    .filter(s => s.onchain_tx_hash || s.signal_registry_id)
    .map(s => ({
      signal: s,
      position: matchSignalToPosition(s, positions),
    }))
    .sort((a, b) => {
      // Resolved first, then by date
      const aResolved = a.position && a.position.status !== 'open' ? 0 : 1;
      const bResolved = b.position && b.position.status !== 'open' ? 0 : 1;
      if (aResolved !== bResolved) return aResolved - bResolved;
      return new Date(b.signal.created_at).getTime() - new Date(a.signal.created_at).getTime();
    });

  // Stats
  const committed = rows.length;
  const traded = rows.filter(r => r.position).length;
  const resolved = rows.filter(r => r.position && r.position.status !== 'open').length;
  const won = rows.filter(r => r.position?.status === 'won' || r.position?.status === 'claimed').length;
  const totalPnl = rows.reduce((s, r) => s + (r.position?.pnl ?? 0), 0);

  return (
    <Shell pageTitle="Pipeline">
      <div className="sub-page page-in">
        <div className="page-header">
          <div className="page-header-title">SIGNAL_PIPELINE // PROOF CHAIN</div>
          <div className="page-header-desc">
            Every signal follows the same path: detected by Market Scout, committed on-chain to SignalRegistry,
            traded by Autonomous Trader, then resolved against the real market outcome. Every step is verifiable.
          </div>
        </div>

        {fetchError && (
          <div className="error-banner" role="alert">
            Cannot reach API. Is the server running on port 3005?
          </div>
        )}

        {/* Pipeline flow diagram */}
        <div className="pipeline-flow-bar">
          <div className="pipeline-flow-step">
            <span className="pipeline-flow-num">1</span>
            <span className="pipeline-flow-label">Scout detects signal</span>
          </div>
          <span className="pipeline-flow-arrow">&rarr;</span>
          <div className="pipeline-flow-step">
            <span className="pipeline-flow-num">2</span>
            <span className="pipeline-flow-label">Commit to SignalRegistry</span>
          </div>
          <span className="pipeline-flow-arrow">&rarr;</span>
          <div className="pipeline-flow-step">
            <span className="pipeline-flow-num">3</span>
            <span className="pipeline-flow-label">Trader places position</span>
          </div>
          <span className="pipeline-flow-arrow">&rarr;</span>
          <div className="pipeline-flow-step">
            <span className="pipeline-flow-num">4</span>
            <span className="pipeline-flow-label">Market resolves</span>
          </div>
        </div>

        {/* Stats */}
        <div className="stats-strip">
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Committed on-chain</div>
            <div className={`stats-strip-value${committed > 0 ? ' accent' : ''}`}>{committed}</div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Traded</div>
            <div className="stats-strip-value">{traded}</div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Resolved</div>
            <div className="stats-strip-value">{resolved}</div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Win rate</div>
            <div className="stats-strip-value" style={{ color: resolved > 0 ? 'var(--accent)' : undefined }}>
              {resolved > 0 ? `${won}/${resolved}` : '--'}
            </div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Total PnL</div>
            <div className="stats-strip-value" style={{ color: totalPnl >= 0 ? 'var(--accent)' : 'var(--err)' }}>
              {totalPnl === 0 ? '--' : `${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}`}
            </div>
          </div>
        </div>

        {/* Contract links */}
        <div className="pipeline-contracts">
          <a href={`${EXPLORER_BASE}/address/${REGISTRY_ADDRESS}#readContract`}
            target="_blank" rel="noopener noreferrer" className="pipeline-contract-link">
            Verify signals on-chain
          </a>
          {LEDGER_ADDRESS && (
            <a href={`${EXPLORER_BASE}/address/${LEDGER_ADDRESS}#readContract`}
              target="_blank" rel="noopener noreferrer" className="pipeline-contract-link">
              Verify accuracy on-chain
            </a>
          )}
        </div>

        {/* Pipeline table */}
        {rows.length === 0 ? (
          <div className="empty-state">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M4 16h6l4-8 4 16 4-8h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <p style={{ fontSize: 12 }}>No committed signals yet</p>
            <p style={{ fontSize: 11, color: 'var(--text-3)' }}>
              Signals appear here after Market Scout commits them to SignalRegistry on Sepolia.
            </p>
          </div>
        ) : (
          <div className="data-table">
            <div className="data-table-header" style={{ gridTemplateColumns: '1fr 60px 80px 90px 85px 65px', gap: 'var(--sp-3)' }}>
              <span>Market</span>
              <span>Direction</span>
              <span>On-chain</span>
              <span>Position</span>
              <span>Outcome</span>
              <span>Age</span>
            </div>

            {rows.map(({ signal: s, position: p }) => {
              const isBuy = ['BUY', 'YES', 'BULL', 'OVER'].includes(s.direction);
              const txUrl = s.onchain_tx_hash ? `${EXPLORER_BASE}/tx/${s.onchain_tx_hash}` : null;
              const outcome = p ? outcomeLabel(p) : null;

              return (
                <div key={s.id} className="data-table-row" style={{ gridTemplateColumns: '1fr 60px 80px 90px 85px 65px' }}>
                  {/* Market */}
                  <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.market_title ?? s.market_id}
                  </span>

                  {/* Direction */}
                  <span>
                    <span className={`dir-chip ${isBuy ? 'bull' : 'bear'}`}>
                      {isBuy ? 'YES' : 'NO'}
                    </span>
                  </span>

                  {/* On-chain commit */}
                  <span>
                    {txUrl ? (
                      <a href={txUrl} target="_blank" rel="noopener noreferrer" className="chain-link">
                        Verified
                      </a>
                    ) : s.signal_registry_id ? (
                      <span style={{ fontSize: 10, color: 'var(--text-3)' }}>Registered</span>
                    ) : (
                      <span className="chain-none">--</span>
                    )}
                  </span>

                  {/* Position */}
                  <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                    {p ? (
                      <span>
                        {p.amount} {p.currency}
                        {p.is_simulation && <span style={{ fontSize: 9, color: 'var(--text-3)', marginLeft: 4 }}>testnet</span>}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-3)', fontSize: 10 }}>No trade</span>
                    )}
                  </span>

                  {/* Outcome */}
                  <span>
                    {outcome ? (
                      <span className={outcome.cls} style={{ fontSize: 11 }}>{outcome.text}</span>
                    ) : (
                      <span style={{ color: 'var(--text-3)', fontSize: 10 }}>--</span>
                    )}
                  </span>

                  {/* Age */}
                  <span style={{ fontSize: 11, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                    {relativeTime(s.created_at)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Shell>
  );
}
