import Shell from '@/components/Shell';
import AskClient from './AskClient';

export default function AskPage() {
  return (
    <Shell pageTitle="Ask">
      <div className="sub-page page-in">
        <div className="page-header">
          <div className="page-header-title">INTEL_ADVISOR // CHAT</div>
          <div className="page-header-desc">
            Ask about your positions, signals, or strategy. Every response reflects the current state of the system.
          </div>
        </div>
        <AskClient />
      </div>
    </Shell>
  );
}
