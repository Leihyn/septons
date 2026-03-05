# Septons

**Protocol-agnostic AI agents for prediction markets.**

Any prediction market protocol — TruthBounty, PancakeSwap, Azuro, and more — can plug in and get four production-grade agents: Market Scout, Autonomous Trader, Portfolio Manager, Intelligence Advisor. Plus a real-time HTTP + WebSocket API for signal distribution.

---

## The Problem

A protocol builds a prediction market. They have liquidity, markets, and users — but no intelligence layer. Users have no way to discover high-confidence opportunities, no autonomous execution, and no portfolio-level oversight.

Septons plugs in as the AI brain.

---

## Agents

**Market Scout** — Scans prediction markets every 15 minutes. Scores markets deterministically, then calls Claude to identify high-confidence opportunities. Emits `signal:new` to all downstream agents and connected API clients.

**Autonomous Trader** — Reacts to signals and runs on a 5-minute cron. Places BULL/BEAR bets through a protocol adapter (PancakeSwap by default). All risk limits are enforced in code — not in the prompt.

**Portfolio Manager** — Analyzes the leaderboard daily via a reputation provider (SeptonScore by default). Generates copy-trading portfolio allocations for users who have delegated their funds.

**Intelligence Advisor** — Stateless, per-request. Answers natural language questions about a user's performance, score, and market opportunities. Exposed via `POST /ask`.

---

## How It Works

```
Market Scout  ──signal:new──▶  Autonomous Trader
                           ──▶  Portfolio Manager
                           ──▶  WebSocket clients (broadcast)
                           ──▶  Tenant webhook URLs
                           ──▶  CRE Signal Recorder (onchain via DON)
```

Adapters abstract protocol differences. Agents never import chain-specific code directly.

---

## Chainlink Integration

**CRE Signal Recorder** — A Chainlink Runtime Environment workflow runs on a 10-minute cron. It fetches the top active signal from the Septons API, reaches DON consensus on confidence/platform/direction, and writes a cryptographically-signed report to `SignalRegistry.sol` on Ethereum Sepolia.

```
Cron (*/10) → HTTP fetch /signals → DON consensus → writeReport → SignalRegistry.sol
```

- Workflow: [`septons-cre/signal-recorder/main.ts`](./septons-cre/signal-recorder/main.ts)
- Receiver contract: [`septons-cre/contracts/src/SignalRegistry.sol`](./septons-cre/contracts/src/SignalRegistry.sol)
- SignalRegistry on Sepolia: `0xc6C76f434A1C5fBFF76D6C7aea18f884b4bb49c6`

**Chainlink Functions (AccuracyLedger)** — Resolves signal outcomes via a DON script that checks Kalshi/Polymarket APIs. Stores win/loss records in `AccuracyLedger.sol` and exposes a `hitRate()` function in basis points, displayed live in the frontend.

**Chainlink CCIP** — `SignalConsumer.sol` deployed on Ethereum Sepolia and Base Sepolia receives cross-chain signal broadcasts.

```
AutonomousTrader(PancakeSwapAdapter)
PortfolioManager(SeptonsReputationProvider)
IntelligenceAdvisor(SeptonsReputationProvider)
```

---

## Quick Start

```bash
npm install
cp .env.example .env
# Fill in ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
npm run dev
```

Verify it's running:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/signals
curl -X POST http://localhost:3000/ask \
  -H "Content-Type: application/json" \
  -H "X-API-Key: dev-key-change-me" \
  -d '{"address":"0x...","message":"how am I doing?"}'
```

---

## API

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/health` | None | Service status + agent cron states |
| GET | `/signals` | None (optional) | Active signals (free: last 10, auth: filters + all) |
| GET | `/signals/:id` | None | Single signal |
| POST | `/ask` | Starter+ | Intelligence Advisor query |
| GET | `/agents/status` | Any key | Cron job statuses |
| GET | `/agents/logs` | Any key | Recent agent audit logs |
| WS | `/ws?apiKey=...` | Pro | Real-time signal push |

Rate limits: free = 60 req/hr · starter = 600 req/hr · pro = unlimited.

---

## Project Structure

```
septons/
├── agents/
│   ├── market-scout/        # Signal generation (protocol-agnostic)
│   ├── autonomous-trader/   # Trade execution via ProtocolAdapter
│   ├── portfolio-manager/   # Portfolio analysis via ReputationProvider
│   └── intelligence-advisor/ # On-demand Q&A via ReputationProvider
├── adapters/
│   ├── protocol/
│   │   ├── index.ts         # ProtocolAdapter interface
│   │   ├── pancakeswap.ts   # PancakeSwap BNB/USD Prediction V2
│   │   └── truthbounty.ts   # TruthBounty CopyTradingVault
│   └── reputation/
│       ├── index.ts         # ReputationProvider interface
│       ├── septons.ts       # SeptonScore (Wilson score, 0–900)
│       └── truthbounty.ts   # TruthScore (wins × sqrt(volume))
├── api/
│   ├── server.ts            # Hono HTTP + WebSocket server
│   ├── middleware/          # Auth (API key) + rate limiting
│   └── routes/              # health, signals, ask, agents
├── config/
│   ├── defaults.ts          # Default risk limits + platform defaults
│   └── tenants.ts           # Multi-tenant store + webhook delivery
├── core/
│   ├── agent.ts             # Base Agent class + agentic loop
│   ├── orchestrator.ts      # Cron scheduler + event bus
│   └── types.ts             # Shared TypeScript types
├── lib/
│   ├── claude.ts            # Anthropic SDK wrapper
│   ├── logger.ts            # Supabase audit logging
│   └── supabase.ts          # DB client
├── schema.sql               # Supabase schema (run once)
└── index.ts                 # Entry point — wires everything
```

---

## Adding a Protocol

Implement `ProtocolAdapter` from `adapters/protocol/index.ts`:

```typescript
export class MyProtocolAdapter implements ProtocolAdapter {
  readonly platform = 'myprotocol'
  readonly chainId = 1
  readonly currency = 'ETH'
  readonly agentAddress = '0x...'

  async getMarketData(): Promise<MarketState> { ... }
  async getBalance(): Promise<number> { ... }
  async placeBet(params: BetParams): Promise<BetResult> { ... }
  async monitorPositions(ids: string[]): Promise<ResolvedPosition[]> { ... }
  async claimWinnings(ids: string[]): Promise<string | null> { ... }
}
```

Then wire it in `index.ts`:

```typescript
const trader = new AutonomousTrader(new MyProtocolAdapter())
```

## Adding a Reputation System

Implement `ReputationProvider` from `adapters/reputation/index.ts`:

```typescript
export class MyReputationProvider implements ReputationProvider {
  readonly scoreName = 'MyScore'
  readonly maxScore = 10000
  readonly minScore = 100

  async getLeaderboard(limit: number): Promise<TraderStats[]> { ... }
  async getUserStats(address: string): Promise<TraderStats | null> { ... }
  async getUserRank(address: string): Promise<{ rank: number; total: number }> { ... }
}
```

---

## Environment Variables

See `.env.example` for the full list. Required to start:

```
ANTHROPIC_API_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

All other variables have safe defaults (simulation mode, dev API key, default ports).

---

## Database

Run `schema.sql` against your Septons Supabase instance once:

```bash
psql $SUPABASE_DB_URL -f schema.sql
```

TruthBounty uses its own separate Supabase project — configure `TRUTHBOUNTY_SUPABASE_URL` and `TRUTHBOUNTY_SUPABASE_KEY` only when using the TruthBounty adapter.

---

## Deployment

Single long-lived Node.js process. Deploy to Railway, Fly.io, or any Node.js host.

```bash
npm run start
```

Health checks: `GET :3001/health` (legacy) or `GET :3000/health` (API server).

---

## Troubleshooting

**`npm run build` fails with module errors**
Run `npm install` first. Make sure `hono`, `@hono/node-server`, and `ws` are installed.

**`GET /health` returns 502**
The API server starts on `API_PORT` (default 3000), not `HEALTH_PORT`. Check which port your health check is hitting.

**`POST /ask` returns 401**
Include `X-API-Key: dev-key-change-me` header (or your configured key). The default key is set via `DEFAULT_API_KEY` env var.

**Trader not betting**
Check simulation mode (`SIMULATION_MODE=true` by default). In simulation mode, positions are recorded with `is_simulation=true` but no real transactions are sent.

**No signals appearing**
Market Scout runs every 15 minutes. Trigger it manually: add a startup call to `scout.tick()` in `index.ts` for testing.

---

## License

MIT
