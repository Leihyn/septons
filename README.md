# Septons

**Autonomous AI agents for prediction markets.**

Septons is a standalone AI agent service — four specialized agents that monitor markets, generate signals, execute trades, and advise on portfolio strategy. Built on Claude, deployable anywhere.

---

## Agents

### Market Scout
Scans prediction markets every 15 minutes. Identifies high-confidence opportunities, scores them, and emits `signal:new` events for downstream agents.

### Autonomous Trader
Reacts to signals from Market Scout. Evaluates risk parameters, places bets within configured limits, and monitors open positions every 5 minutes.

### Portfolio Manager
Tracks overall position exposure across markets. Rebalances allocations daily and reacts to signals to prevent overconcentration.

### Intelligence Advisor
Stateless, on-demand advisor. Instantiated per API request. Provides strategy analysis and recommendations without cron scheduling overhead.

---

## How It Works

Agents communicate through the **Orchestrator** — an internal event bus + cron scheduler. No agent polls another directly; they emit and react to events:

```
Market Scout  ──emit('signal:new')──▶  Autonomous Trader
                                   ──▶  Portfolio Manager
```

The Orchestrator also exposes a health endpoint (`GET /health`) so deployment platforms can verify the service is alive.

---

## Quick Start

```bash
npm install
cp .env.example .env
# Fill in your keys
npm run dev
```

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Claude API key |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Yes | Supabase service role key |
| `SIMULATION_MODE` | No | `true` to run without placing real bets (default: false) |
| `CLAUDE_MODEL` | No | Model override (default: `claude-sonnet-4-6`) |
| `HEALTH_PORT` | No | Port for health endpoint (default: 3001) |

---

## Project Structure

```
septons/
├── agents/
│   ├── market-scout/        # Signal generation
│   ├── autonomous-trader/   # Trade execution
│   ├── portfolio-manager/   # Position management
│   └── intelligence-advisor/ # On-demand strategy advice
├── core/
│   ├── agent.ts             # Base Agent class
│   ├── orchestrator.ts      # Event bus + cron scheduler
│   └── types.ts             # Shared types
├── lib/
│   ├── claude.ts            # Anthropic SDK wrapper + agent loop
│   ├── logger.ts            # Supabase audit logging
│   └── supabase.ts          # DB client
└── index.ts                 # Entry point
```

---

## Deployment

The service runs as a single long-lived Node.js process. Deploy to Railway, Fly.io, or any platform that supports Node.js.

```bash
npm run start
```

Health check: `GET http://localhost:3001/health`

---

## License

MIT
