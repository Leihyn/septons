import Shell from '@/components/Shell';

function SkeletonBlock({ height = 14, width = '100%' }: { height?: number; width?: string }) {
  return <div className="skeleton" style={{ height, width, borderRadius: 2 }} />;
}

export default function DashboardLoading() {
  return (
    <Shell pageTitle="Dashboard">
      <div className="dashboard-editorial">

        {/* Contract bar skeleton */}
        <header className="contract-bar">
          <SkeletonBlock height={12} width="120px" />
          <SkeletonBlock height={12} width="300px" />
          <SkeletonBlock height={12} width="100px" />
        </header>

        {/* Signal feed skeleton */}
        <section className="signal-feed" aria-label="Loading signals">
          <div className="section-header">
            <SkeletonBlock height={12} width="80px" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div className="skeleton-row" key={i} />
            ))}
          </div>
        </section>

        {/* Two-column skeleton */}
        <div className="two-col">
          <section>
            <div className="section-header">
              <SkeletonBlock height={12} width="120px" />
            </div>
            {Array.from({ length: 6 }).map((_, i) => (
              <div className="skeleton-row" key={i} />
            ))}
          </section>
          <section>
            <div className="section-header">
              <SkeletonBlock height={12} width="100px" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="skeleton-row" key={i} style={{ height: 18 }} />
            ))}
          </section>
        </div>
      </div>
    </Shell>
  );
}
