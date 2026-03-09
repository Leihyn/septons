import Shell from '@/components/Shell';
import SignalsClient from './SignalsClient';
import CreateSignal from './CreateSignal';
import { fetchSignals } from '@/lib/api';

export default async function SignalsPage() {
  let data = null;
  let err = false;
  try { data = await fetchSignals({ limit: 50 }); } catch { err = true; }

  return (
    <Shell pageTitle="Signals" signalCount={data?.signals.filter(s => s.status === 'active').length}>
      <div className="sub-page page-in">
        <div className="page-header">
          <div className="page-header-title">SIGNAL_FEED // ALL</div>
          <div className="page-header-desc">
            Market Scout scans prediction markets every 5 minutes. Click any row to expand reasoning and matched headlines.
          </div>
        </div>
        <div style={{ marginBottom: 'var(--sp-4)' }}>
          <CreateSignal />
        </div>
        <SignalsClient initialSignals={data?.signals ?? []} error={err} />
      </div>
    </Shell>
  );
}
