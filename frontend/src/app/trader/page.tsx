import Shell from '@/components/Shell';
import { fetchPositions, relativeTime } from '@/lib/api';
import type { Position } from '@/lib/api';

export const dynamic = 'force-dynamic';

const EXPLORER_BASE = process.env.EXPLORER_URL?.replace(/\/address\/.*$/, '').replace(/\/$/, '') ?? 'https://sepolia.etherscan.io';

function pnlColor(pnl: number | null) {
  if (pnl == null) return 'var(--text-3)';
  return pnl >= 0 ? 'var(--accent)' : 'var(--err)';
}

export default async function TraderPage() {
  let positions: Position[] = [];
  let fetchError = false;
  try {
    const res = await fetchPositions({ limit: 100 });
    positions = res.positions;
  } catch {
    fetchError = true;
  }

  const open   = positions.filter(p => p.status === 'open').length;
  const won    = positions.filter(p => p.status === 'won' || p.status === 'claimed').length;
  const lost   = positions.filter(p => p.status === 'lost').length;
  const totalPnl = positions.reduce((s, p) => s + (p.pnl ?? 0), 0);
  return (
    <Shell pageTitle="Trader">
      <div className="sub-page page-in">
        <div className="page-header">
          <div className="page-header-title">AUTO_TRADER // VAULT POSITIONS</div>
          <div className="page-header-desc">
            Every trade is committed on-chain before execution. The trader uses vault funds to place bets on prediction markets,
            growing (or shrinking) depositors' shares based on outcomes.
          </div>
        </div>

        {fetchError && (
          <div className="error-banner" role="alert">
            Cannot reach API. Is the server running on port 3005?
          </div>
        )}

        <div className="stats-strip">
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Open positions</div>
            <div className={`stats-strip-value${open > 0 ? ' accent' : ''}`}>{open}</div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Won</div>
            <div className={`stats-strip-value${won > 0 ? ' accent' : ''}`}>{won}</div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Lost</div>
            <div className="stats-strip-value">{lost}</div>
          </div>
          <div className="stats-strip-cell">
            <div className="stats-strip-label">Total PnL</div>
            <div className="stats-strip-value" style={{ color: pnlColor(totalPnl === 0 ? null : totalPnl) }}>
              {totalPnl === 0 ? '—' : `${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}`}
            </div>
          </div>
        </div>

        {positions.length === 0 ? (
          <div className="empty-state">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M16 4v24M4 16h24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
            <p style={{ fontSize: 12 }}>No positions yet</p>
            <p style={{ fontSize: 11, color: 'var(--text-3)' }}>
              The Trader places bets when Market Scout finds a high-confidence signal.
              {fetchError ? ' Start the backend to see live data.' : ''}
            </p>
          </div>
        ) : (
          <div className="data-table">
            <div className="data-table-header" style={{ gridTemplateColumns: '85px 80px 1fr 100px 60px 80px 80px 60px', gap: 'var(--sp-3)' }}>
              <span>Platform</span>
              <span>Direction</span>
              <span>Market</span>
              <span>Amount</span>
              <span>Chain</span>
              <span>Status</span>
              <span>PnL</span>
              <span>Age</span>
            </div>

            {positions.map(p => {
              const isBuy = p.direction === 'BUY' || p.direction === 'YES' || p.direction === 'BULL' || p.direction === 'OVER';
              const intentUrl = p.onchain_tx_hash ? `${EXPLORER_BASE}/tx/${p.onchain_tx_hash}` : null;
              return (
                <div key={p.id} className="data-table-row" style={{ gridTemplateColumns: '85px 80px 1fr 100px 60px 80px 80px 60px' }}>
                  <span style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {p.platform}
                  </span>
                  <span>
                    <span className={`dir-chip ${isBuy ? 'bull' : 'bear'}`}>
                      {isBuy ? 'Bullish' : 'Bearish'}
                    </span>
                  </span>
                  <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.market_title ?? p.market_id}
                  </span>
                  <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                    {p.amount} {p.currency}
                    {p.is_simulation && <span style={{ fontSize: 9, color: 'var(--text-3)', marginLeft: 4 }}>testnet</span>}
                  </span>
                  <span>
                    {intentUrl ? (
                      <a href={intentUrl} target="_blank" rel="noopener noreferrer" className="chain-link" title="Trade intent committed on-chain">TX</a>
                    ) : (
                      <span className="chain-none">--</span>
                    )}
                  </span>
                  <span><span className={`badge ${p.status}`}>{p.status}</span></span>
                  <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums', color: pnlColor(p.pnl) }}>
                    {p.pnl != null ? `${p.pnl >= 0 ? '+' : ''}${p.pnl.toFixed(2)}` : '—'}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                    {relativeTime(p.created_at)}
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
