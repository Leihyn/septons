import 'dotenv/config';
import { orchestrator }    from './core/orchestrator';
import { loadTenants }     from './config/tenants';
import { broadcast, startApiServer } from './api/server';
import { setAdvisor }      from './api/routes/ask';
import { registerAgent }   from './api/routes/agents';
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
  console.log(`[Septons] Trading mode: ${process.env.SIMULATION_MODE !== 'false' ? 'TESTNET' : 'LIVE'}`);
  console.log(`[Septons] Model: ${process.env.LLM_MODEL ?? process.env.CLAUDE_MODEL ?? 'llama-3.3-70b-versatile'}`);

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
  const adapterName     = (process.env.TRADER_ADAPTER ?? 'polymarket') as Parameters<typeof createProtocolAdapter>[0];
  const protocolAdapter = createProtocolAdapter(adapterName);

  console.log(`[Septons] Protocol adapter: ${protocolAdapter.platform} (${protocolAdapter.currency})`);

  // ── Agent registration ────────────────────────────────────────────────

  // Market Scout — runs every 5 minutes
  const scout = new MarketScout();
  orchestrator.schedule('market-scout', '*/5 * * * *', () => scout.tick());

  // Autonomous Trader — adapter-injected; swap by changing TRADER_ADAPTER
  // Event-driven: reacts immediately when Market Scout emits a signal
  const trader = new AutonomousTrader(protocolAdapter);
  orchestrator.on('signal:new', signal => {
    console.log(`[Event Bus] signal:new → autonomous-trader.onSignal()`);
    void trader.onSignal(signal);
  });
  orchestrator.schedule('trader-monitor', '*/5 * * * *', () => trader.monitor());

  // Intelligence Advisor — stateless, shared across API requests
  const advisor = new IntelligenceAdvisor();
  setAdvisor(advisor);

  // Portfolio Manager — coordinates with Advisor and Trader
  const portfolio = new PortfolioManager();

  // Agent-to-agent wiring: PM can query the Advisor and trigger the Trader.
  // Each call has a 30s timeout and error isolation so one agent failing
  // doesn't crash the PM's run() loop.
  const AGENT_CALL_TIMEOUT = 30_000;

  portfolio.setAdvisorQuery(async (question: string) => {
    try {
      const result = await Promise.race([
        advisor.ask('portfolio-manager', question),
        new Promise<string>((_, reject) =>
          setTimeout(() => reject(new Error('Advisor query timed out')), AGENT_CALL_TIMEOUT)
        ),
      ]);
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[PM→Advisor] Query failed: ${msg}`);
      return `Advisor unavailable: ${msg}. Proceed with available signal data.`;
    }
  });

  portfolio.setTraderTrigger(async (signalId: string) => {
    try {
      const { data: signal } = await db
        .from('agent_signals')
        .select('id, platform, market_id, direction, confidence')
        .eq('id', signalId)
        .single();
      if (!signal) {
        console.warn(`[PM→Trader] Signal ${signalId} not found in DB — skipping trigger`);
        return;
      }
      await Promise.race([
        trader.onSignal({
          signalId: signal.id,
          platform: signal.platform,
          marketId: signal.market_id,
          direction: signal.direction,
          confidence: signal.confidence,
        }),
        new Promise<void>((_, reject) =>
          setTimeout(() => reject(new Error('Trader trigger timed out')), AGENT_CALL_TIMEOUT)
        ),
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[PM→Trader] Trigger failed for signal ${signalId}: ${msg}`);
    }
  });

  orchestrator.on('signal:new', signal => {
    console.log(`[Event Bus] signal:new → portfolio-manager.onSignal()`);
    void portfolio.onSignal(signal);
  });
  orchestrator.schedule('portfolio-rebalance', '0 0 * * *', () => portfolio.rebalanceAll());

  // ── Register agent trigger functions (for POST /agents/:name/trigger) ───
  registerAgent('market-scout',        () => scout.tick());
  registerAgent('trader-monitor',     () => trader.monitor());
  registerAgent('portfolio-rebalance', () => portfolio.rebalanceAll());

  // ── Signal expiry cron — every 30 minutes ────────────────────────────
  // Marks active signals as 'expired' when their expires_at has passed.
  orchestrator.schedule('signal-expiry', '*/30 * * * *', async () => {
    const { error, data } = await db
      .from('agent_signals')
      .update({ status: 'expired' })
      .eq('status', 'active')
      .lt('expires_at', new Date().toISOString())
      .select('id');
    if (error) console.warn('[Signals] Expiry cron failed:', error.message);
    else if (data?.length) console.log(`[Signals] Expired ${data.length} stale signal(s)`);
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
