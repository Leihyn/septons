import Shell from '@/components/Shell';
import DashboardClient from './DashboardClient';
import { fetchHealth, fetchSignals, fetchAgentLogs, fetchTrending } from '@/lib/api';

const LEDGER_ADDRESS = (process.env.ACCURACY_LEDGER_ADDRESS ?? '').trim();
const EXPLORER_BASE  = process.env.EXPLORER_URL ?? process.env.TENDERLY_EXPLORER_URL ?? '';

export default async function Dashboard() {
  const [health, activeRes, resolvedRes, actedRes, logsRes, trendingRes] = await Promise.all([
    fetchHealth().catch(() => null),
    fetchSignals({ limit: 50 }).catch(() => null),
    fetchSignals({ status: 'resolved', limit: 20 }).catch(() => null),
    fetchSignals({ status: 'acted', limit: 20 }).catch(() => null),
    fetchAgentLogs().catch(() => null),
    fetchTrending().catch(() => null),
  ]);

  // Merge all statuses, dedup by id, sort by created_at desc
  const allSignals = [
    ...(activeRes?.signals ?? []),
    ...(resolvedRes?.signals ?? []),
    ...(actedRes?.signals ?? []),
  ];
  const seen = new Set<string>();
  const signals = allSignals.filter(s => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const agentLogs  = (logsRes?.logs ?? []) as Array<{ agent_name: string; action: string; created_at: string; error?: string }>;
  const statuses   = health?.agents ?? {};
  const connected  = health !== null;
  const activeCount = signals.filter(s => s.status === 'active').length;

  const contractUrl = EXPLORER_BASE && LEDGER_ADDRESS
    ? `${EXPLORER_BASE}/address/${LEDGER_ADDRESS}`
    : null;

  const explorerBase = EXPLORER_BASE.replace(/\/address\/.*$/, '').replace(/\/$/, '') || null;

  const ledgerShort = LEDGER_ADDRESS
    ? `${LEDGER_ADDRESS.slice(0, 6)}...${LEDGER_ADDRESS.slice(-4)}`
    : null;

  return (
    <Shell pageTitle="Dashboard" signalCount={activeCount} connected={connected}>
      <DashboardClient
        signals={signals}
        agentStatuses={statuses}
        agentLogs={agentLogs}
        connected={connected}
        contractUrl={contractUrl}
        explorerBase={explorerBase}
        ledgerShort={ledgerShort}
        fallbackHeadlines={trendingRes?.headlines ?? []}
      />
    </Shell>
  );
}
