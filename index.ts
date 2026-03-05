import 'dotenv/config';
import { orchestrator }    from './core/orchestrator';
import { loadTenants }     from './config/tenants';
import { broadcast, startApiServer } from './api/server';
import { setAdvisor }      from './api/routes/ask';
import { deliverWebhooks } from './config/tenants';
import { db }              from './lib/supabase';

// ── Agent imports ──────────────────────────────────────────────────────────
import { MarketScout }         from './agents/market-scout';
import { AutonomousTrader }    from './agents/autonomous-trader';
import { PortfolioManager }    from './agents/portfolio-manager';
import { IntelligenceAdvisor } from './agents/intelligence-advisor';

// ── Adapter registry ────────────────────────────────────────────────────────
import { createProtocolAdapter } from './adapters/protocol/registry';

async function main(): Promise<void> {
  console.log('[Septons] Agent service starting...');
  console.log(`[Septons] Simulation mode: ${process.env.SIMULATION_MODE !== 'false' ? 'ON' : 'OFF'}`);
  console.log(`[Septons] Model: ${process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-6'}`);

  // ── Graceful shutdown ──────────────────────────────────────────────────
  const shutdown = (signal: string) => {
    console.log(`\n[Septons] Received ${signal} — shutting down gracefully...`);
    orchestrator.stopAll();
    process.exit(0);
  };
  process.on('SIGINT',  () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // ── Global error guard ──────────────────────────────────────────────
  orchestrator.on('agent:error', ({ name, error }) => {
    console.error(`[Septons] Agent "${name}" reported an error:`, error);
  });

  // ── Load tenant configs from DB ──────────────────────────────────────
  await loadTenants();

  // ── Instantiate protocol adapter ──────────────────────────────────────
  // Change active adapter by setting TRADER_ADAPTER env var:
  //   TRADER_ADAPTER=azuro        → AzuroAdapter
  //   TRADER_ADAPTER=truthbounty  → TruthBountyAdapter
  //   TRADER_ADAPTER=pancakeswap  → PancakeSwapAdapter (default)
  const adapterName     = (process.env.TRADER_ADAPTER ?? 'pancakeswap') as Parameters<typeof createProtocolAdapter>[0];
  const protocolAdapter = createProtocolAdapter(adapterName);

  console.log(`[Septons] Protocol adapter: ${protocolAdapter.platform} (${protocolAdapter.currency})`);

  // ── Agent registration ────────────────────────────────────────────────

  // Market Scout — runs every 5 minutes
  const scout = new MarketScout();
  orchestrator.schedule('market-scout', '*/5 * * * *', () => scout.tick());

  // Autonomous Trader — adapter-injected; swap by changing TRADER_ADAPTER
  const trader = new AutonomousTrader(protocolAdapter);
  orchestrator.on('signal:new', signal => void trader.onSignal(signal));
  orchestrator.schedule('trader-monitor', '*/5 * * * *', () => trader.monitor());

  // Portfolio Manager — no injection needed; reasons directly from DB data + signals
  const portfolio = new PortfolioManager();
  orchestrator.on('signal:new', signal => void portfolio.onSignal(signal));
  orchestrator.schedule('portfolio-rebalance', '0 0 * * *', () => portfolio.rebalanceAll());

  // Intelligence Advisor — stateless, shared across API requests
  const advisor = new IntelligenceAdvisor();
  setAdvisor(advisor);

  // ── Signal expiry cron — every 30 minutes ────────────────────────────
  // Marks active signals as 'expired' when their expires_at has passed.
  orchestrator.schedule('signal-expiry', '*/30 * * * *', async () => {
    const { error, count } = await db
      .from('agent_signals')
      .update({ status: 'expired' })
      .eq('status', 'active')
      .lt('expires_at', new Date().toISOString())
      .select();
    if (error) console.warn('[Signals] Expiry cron failed:', error.message);
    else if (count) console.log(`[Signals] Expired ${count} stale signal(s)`);
  });

  // ── Signal distribution ───────────────────────────────────────────────
  orchestrator.on('signal:new', signal => {
    broadcast({ type: 'signal', data: signal });
    void deliverWebhooks({ type: 'signal', data: signal });
  });

  // ── Start API server ──────────────────────────────────────────────────
  const apiPort = parseInt(process.env.API_PORT ?? '3000');
  startApiServer(apiPort);

  // ── Health endpoint (legacy — kept for deployment platform pings) ─────
  const healthPort = parseInt(process.env.HEALTH_PORT ?? '3001');
  orchestrator.startHealthServer(healthPort);

  console.log('[Septons] Agent service running.');
}

main().catch(err => {
  console.error('[Septons] Fatal startup error:', err);
  process.exit(1);
});
