import Shell from '@/components/Shell';
import SignalsClient from './SignalsClient';
import { fetchSignals } from '@/lib/api';

export default async function SignalsPage() {
  let data = null;
  let err = false;
  try { data = await fetchSignals({ limit: 50 }); } catch { err = true; }

  return (
    <Shell pageTitle="Signals" signalCount={data?.signals.filter(s => s.status === 'active').length}>
      <SignalsClient initialSignals={data?.signals ?? []} error={err} />
    </Shell>
  );
}
