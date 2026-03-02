import 'dotenv/config';
import { orchestrator } from './core/orchestrator';

// ── Agent imports (uncommented as each phase completes) ──────────────────
import { MarketScout }         from './agents/market-scout';
import { AutonomousTrader }   from './agents/autonomous-trader';
import { PortfolioManager }   from './agents/portfolio-manager';
import { IntelligenceAdvisor } from './agents/intelligence-advisor';

async function main(): Promise<void> {
  console.log('[Septons] Agent service starting...');
  console.log(`[Septons] Simulation mode: ${process.env.SIMULATION_MODE === 'true' ? 'ON' : 'OFF'}`);
  console.log(`[Septons] Model: ${process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-6'}`);

  // ── Graceful shutdown ──────────────────────────────────────────────────
  const shutdown = (signal: string) => {
    console.log(`\n[Septons] Received ${signal} — shutting down gracefully...`);
    orchestrator.stopAll();
    process.exit(0);
  };
  process.on('SIGINT',  () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // ── Global error guard — log but don't crash ──────────────────────────
  orchestrator.on('agent:error', ({ name, error }) => {
    console.error(`[Septons] Agent "${name}" reported an error:`, error);
  });

  // ── Agent registration ────────────────────────────────────────────────

  // Phase 3 — Market Scout
  const scout = new MarketScout();
  orchestrator.schedule('market-scout', '*/15 * * * *', () => scout.tick());

  // Phase 4 — Autonomous Trader
  const trader = new AutonomousTrader();
  orchestrator.on('signal:new', signal => void trader.onSignal(signal));
  orchestrator.schedule('trader-monitor', '*/5 * * * *', () => trader.monitor());

  // Phase 5 — Portfolio Manager
  const portfolio = new PortfolioManager();
  orchestrator.on('signal:new', signal => void portfolio.onSignal(signal));
  orchestrator.schedule('portfolio-rebalance', '0 0 * * *', () => portfolio.rebalanceAll());

  // Phase 6 — Intelligence Advisor is stateless — instantiated per API request.
  // Exported for use by external callers; no cron registration needed.
  void IntelligenceAdvisor; // ensure the import is not tree-shaken

  // ── Health endpoint ──────────────────────────────────────────────────
  orchestrator.startHealthServer(Number(process.env.HEALTH_PORT) ?? 3001);

  console.log('[Septons] Agent service running.');
}

main().catch(err => {
  console.error('[Septons] Fatal startup error:', err);
  process.exit(1);
});
