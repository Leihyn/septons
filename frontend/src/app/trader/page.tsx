import Shell from '@/components/Shell';
import { fetchPositions, relativeTime } from '@/lib/api';
import type { Position } from '@/lib/api';

const STATUS_COLORS: Record<string, { color: string; bg: string }> = {
  open:      { color: 'var(--accent)',  bg: 'var(--accent-dim)' },
  won:       { color: 'var(--accent)',  bg: 'var(--accent-dim)' },
  lost:      { color: 'var(--err)',     bg: 'var(--err-dim)'    },
  claimed:   { color: 'var(--text-2)', bg: 'var(--bg-3)'       },
  cancelled: { color: 'var(--text-3)', bg: 'var(--bg-2)'       },
};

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
  const hasSim = positions.some(p => p.is_simulation);

  return (
    <Shell pageTitle="Trader">
      <div style={{ marginBottom: 'var(--sp-6)', paddingBottom: 'var(--sp-4)', borderBottom: '1px solid var(--border-faint)' }}>
        <h1>Autonomous Trader</h1>
        <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
          Reads Market Scout signals and places bets on prediction markets.
          {hasSim && ' Running in simulation mode — no real funds at risk.'}
        </p>
      </div>

      {fetchError && (
        <div className="error-banner" role="alert" style={{ marginBottom: 'var(--sp-4)' }}>
          Cannot reach API — is the server running on port 3005?
        </div>
      )}

      {/* Stats */}
      <div className="stats-bar" style={{ marginBottom: 'var(--sp-6)' }}>
        {[
          { label: 'Open positions', value: open,     accent: open > 0 },
          { label: 'Won',            value: won,      accent: won > 0  },
          { label: 'Lost',           value: lost                        },
          { label: 'Total PnL',      value: totalPnl === 0 ? '—' : `${totalPnl >= 0 ? '+' : ''}${totalPnl.toFixed(4)} BNB`, accent: totalPnl > 0 },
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

      {/* Table */}
      {positions.length === 0 ? (
        <div className="empty-state">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M16 4v24M4 16h24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.5"/>
          </svg>
          <p style={{ fontSize: 12 }}>No positions yet</p>
          <p style={{ fontSize: 11, color: 'var(--text-3)' }}>
            The Trader places bets when Market Scout finds a high-confidence signal.{' '}
            {fetchError ? 'Start the backend to see live data.' : 'Check back after the next scout run.'}
          </p>
        </div>
      ) : (
        <div style={{ background: 'var(--bg-1)', border: '1px solid var(--border)' }}>
          {/* Header */}
          <div className="sig-table-header" style={{
            display: 'grid', gridTemplateColumns: '85px 110px 1fr 100px 90px 90px 60px',
            padding: 'var(--sp-2) var(--sp-4)', gap: 'var(--sp-3)',
            background: 'var(--bg)', borderBottom: '1px solid var(--border)',
            fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-3)',
          }}>
            <span>Platform</span>
            <span>Direction</span>
            <span>Market</span>
            <span>Amount</span>
            <span>Status</span>
            <span>PnL</span>
            <span>Age</span>
          </div>

          {positions.map(p => {
            const isBuy = p.direction === 'BUY' || p.direction === 'YES' || p.direction === 'BULL' || p.direction === 'OVER';
            const sc = STATUS_COLORS[p.status] ?? STATUS_COLORS.cancelled;
            return (
              <div key={p.id} className="signal-row" style={{ gridTemplateColumns: '85px 110px 1fr 100px 90px 90px 60px' }}>
                <span className="sig-col-platform" style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {p.platform}
                </span>
                <span className="sig-col-direction">
                  <span style={{
                    fontSize: 10, fontWeight: 500, padding: '2px 7px',
                    background: isBuy ? 'var(--accent-dim)' : 'var(--err-dim)',
                    color: isBuy ? 'var(--accent)' : 'var(--err)',
                  }}>
                    {isBuy ? 'Bullish' : 'Bearish'}
                  </span>
                </span>
                <span className="sig-col-question" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.market_title ?? p.market_id}
                </span>
                <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                  {p.amount} {p.currency}
                  {p.is_simulation && (
                    <span style={{ fontSize: 9, color: 'var(--text-3)', marginLeft: 4 }}>sim</span>
                  )}
                </span>
                <span>
                  <span style={{ fontSize: 10, fontWeight: 500, padding: '2px 6px', background: sc.bg, color: sc.color }}>
                    {p.status}
                  </span>
                </span>
                <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums', color: pnlColor(p.pnl) }}>
                  {p.pnl != null ? `${p.pnl >= 0 ? '+' : ''}${p.pnl.toFixed(4)}` : '—'}
                </span>
                <span className="sig-col-age" style={{ fontSize: 11, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                  {relativeTime(p.created_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
