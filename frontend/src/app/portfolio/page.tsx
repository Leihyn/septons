import Shell from '@/components/Shell';
import { fetchPositions, relativeTime } from '@/lib/api';
import type { Position } from '@/lib/api';
import VaultPanel from './VaultPanel';

export const dynamic = 'force-dynamic';

export default async function PortfolioPage() {
  let positions: Position[] = [];
  let fetchError = false;
  try {
    const posRes = await fetchPositions({ limit: 50 });
    positions = posRes.positions;
  } catch {
    fetchError = true;
  }

  const won = positions.filter(p => p.status === 'won' || p.status === 'claimed').length;
  const lost = positions.filter(p => p.status === 'lost').length;
  const resolved = won + lost;
  const totalPnl = positions.reduce((s, p) => s + (p.pnl ?? 0), 0);

  return (
    <Shell pageTitle="Portfolio">
      <div className="sub-page page-in">
        <div className="page-header">
          <div className="page-header-title">PORTFOLIO // VAULT + TRACK RECORD</div>
          <div className="page-header-desc">
            Deposit ETH into the vault. The Autonomous Trader uses pooled funds to trade prediction markets.
            Your share grows when trades win. Withdraw anytime.
          </div>
        </div>

        {fetchError && (
          <div className="error-banner" role="alert">
            Cannot reach API. Is the server running on port 3005?
          </div>
        )}

        {/* Vault — deposit/withdraw */}
        <VaultPanel />

        {/* Track record — proves why you'd trust the vault */}
        <div style={{ marginTop: 'var(--sp-6)' }}>
          <div className="section-header" style={{ marginBottom: 'var(--sp-3)' }}>
            <h2 className="section-header__title">Track Record</h2>
            <span className="section-header__count">{positions.length} positions</span>
          </div>

          <div className="stats-strip">
            <div className="stats-strip-cell">
              <div className="stats-strip-label">Win rate</div>
              <div className={`stats-strip-value${won > 0 ? ' accent' : ''}`}>
                {resolved > 0 ? `${won}/${resolved}` : '--'}
              </div>
            </div>
            <div className="stats-strip-cell">
              <div className="stats-strip-label">Total PnL</div>
              <div className="stats-strip-value" style={{ color: totalPnl >= 0 ? 'var(--accent)' : 'var(--err)' }}>
                {totalPnl === 0 ? '--' : `${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(2)}`}
              </div>
            </div>
            <div className="stats-strip-cell">
              <div className="stats-strip-label">Won</div>
              <div className="stats-strip-value">{won}</div>
            </div>
            <div className="stats-strip-cell">
              <div className="stats-strip-label">Lost</div>
              <div className="stats-strip-value">{lost}</div>
            </div>
          </div>

          {/* Recent positions */}
          {positions.length > 0 && (
            <div className="data-table" style={{ marginTop: 'var(--sp-3)' }}>
              <div className="data-table-header" style={{ gridTemplateColumns: '1fr 60px 80px 60px', gap: 'var(--sp-3)' }}>
                <span>Market</span>
                <span>Direction</span>
                <span>PnL</span>
                <span>Status</span>
              </div>
              {positions.slice(0, 8).map(p => {
                const isBuy = ['BUY', 'YES', 'BULL', 'OVER'].includes(p.direction);
                return (
                  <div key={p.id} className="data-table-row" style={{ gridTemplateColumns: '1fr 60px 80px 60px' }}>
                    <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.market_title ?? p.market_id}
                    </span>
                    <span>
                      <span className={`dir-chip ${isBuy ? 'bull' : 'bear'}`}>
                        {isBuy ? 'YES' : 'NO'}
                      </span>
                    </span>
                    <span style={{
                      fontSize: 11,
                      fontVariantNumeric: 'tabular-nums',
                      fontFamily: 'var(--font-mono)',
                      color: p.pnl != null ? (p.pnl >= 0 ? 'var(--accent)' : 'var(--err)') : 'var(--text-3)',
                    }}>
                      {p.pnl != null ? `${p.pnl >= 0 ? '+' : ''}${p.pnl.toFixed(2)}` : '--'}
                    </span>
                    <span><span className={`badge ${p.status}`}>{p.status}</span></span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
