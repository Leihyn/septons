import Shell from '@/components/Shell';
import AskClient from './AskClient';

export default function AskPage() {
  return (
    <Shell pageTitle="Ask">
      <div style={{ marginBottom: 'var(--sp-8)', paddingBottom: 'var(--sp-6)', borderBottom: '1px solid var(--border-faint)' }}>
        <h1>Intelligence Advisor</h1>
        <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
          Ask about your positions, signals, or strategy. Powered by Claude claude-sonnet-4-6.
        </p>
      </div>
      <AskClient />
    </Shell>
  );
}
