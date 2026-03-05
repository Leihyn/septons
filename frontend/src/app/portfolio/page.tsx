import Shell from '@/components/Shell';
import { fetchAllocations, relativeTime } from '@/lib/api';
import type { Allocation } from '@/lib/api';

function shortAddr(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export default async function PortfolioPage() {
  let allocations: Allocation[] = [];
  let fetchError = false;
  try {
    const res = await fetchAllocations();
    allocations = res.allocations;
  } catch {
    fetchError = true;
  }

  const active   = allocations.filter(a => a.is_active).length;
  const avgAlloc = active > 0
    ? Math.round(allocations.filter(a => a.is_active).reduce((s, a) => s + a.allocation_pct, 0) / active)
    : 0;
  const totalAlloc = allocations.filter(a => a.is_active).reduce((s, a) => s + a.allocation_pct, 0);

  return (
    <Shell pageTitle="Portfolio">
      <div style={{ marginBottom: 'var(--sp-6)', paddingBottom: 'var(--sp-4)', borderBottom: '1px solid var(--border-faint)' }}>
        <h1>Portfolio Manager</h1>
        <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
          Reviews open positions daily and recommends how much capital to allocate to each trader,
          based on their alignment with active Market Scout signals.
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
          { label: 'Active allocations', value: active,                       accent: active > 0 },
          { label: 'Avg allocation',     value: active > 0 ? `${avgAlloc}%` : '—'               },
          { label: 'Total deployed',     value: totalAlloc > 0 ? `${totalAlloc}%` : '—'          },
          { label: 'Updated',            value: allocations[0] ? relativeTime(allocations[0].updated_at) : '—' },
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
      {allocations.length === 0 ? (
        <div className="empty-state">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M16 16 L16 4 A12 12 0 0 1 28 16 Z" fill="currentColor" opacity="0.2"/>
            <path d="M16 16 L28 16 A12 12 0 0 1 16 28 Z" fill="currentColor" opacity="0.1"/>
          </svg>
          <p style={{ fontSize: 12 }}>No allocation recommendations yet</p>
          <p style={{ fontSize: 11, color: 'var(--text-3)' }}>
            Portfolio Manager runs daily and makes recommendations once there are open positions to evaluate.
            {fetchError ? ' Start the backend to see live data.' : ''}
          </p>
        </div>
      ) : (
        <div style={{ background: 'var(--bg-1)', border: '1px solid var(--border)' }}>
          {/* Header */}
          <div className="sig-table-header" style={{
            display: 'grid', gridTemplateColumns: '120px 85px 80px 80px 60px 1fr 60px',
            padding: 'var(--sp-2) var(--sp-4)', gap: 'var(--sp-3)',
            background: 'var(--bg)', borderBottom: '1px solid var(--border)',
            fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-3)',
          }}>
            <span>Trader</span>
            <span>Platform</span>
            <span>Allocation</span>
            <span>Max bet</span>
            <span>Score</span>
            <span>Reasoning</span>
            <span>Updated</span>
          </div>

          {allocations.map(a => (
            <div key={a.id} className="signal-row" style={{ gridTemplateColumns: '120px 85px 80px 80px 60px 1fr 60px' }}>
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-2)' }}>
                {shortAddr(a.trader_address)}
              </span>
              <span className="sig-col-platform" style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {a.platform ?? '—'}
              </span>
              <span style={{
                fontSize: 13, fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums',
                color: a.allocation_pct >= 20 ? 'var(--accent)' : 'var(--text)',
              }}>
                {a.allocation_pct}%
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-2)', fontVariantNumeric: 'tabular-nums' }}>
                {a.max_bet_amount ?? '—'}
              </span>
              <span style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'var(--text-2)' }}>
                {a.quality_score != null ? (a.quality_score * 100).toFixed(0) : '—'}
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {a.reasoning ?? '—'}
              </span>
              <span className="sig-col-age" style={{ fontSize: 11, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                {relativeTime(a.updated_at)}
              </span>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
