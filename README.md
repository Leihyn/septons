# Septons

**AI agents that trade prediction markets with a track record verified by Chainlink.**

Every AI trading bot claims high accuracy. Nobody verifies it. Septons commits every prediction on-chain before the outcome is known, then an independent Chainlink oracle scores them after. The result is a verifiable track record that nobody can fake — not even us.

Users who trust the track record deposit ETH into the vault. The AI trades prediction markets on their behalf. Shares grow when it wins, shrink when it loses — all transparent, all on-chain.

---

## The Problem

A user finds an AI trading bot. The landing page says "80% accuracy." But who verified that number? The same team that profits from it. There's no audit trail, no timestamp proving predictions were made before outcomes, and no independent scoring.

Septons separates the prediction from the scoring. The AI commits. The oracle grades. The track record is public, permanent, and tamper-proof.

---

## How It Works

```
Market Scout scans prediction markets (Polymarket, Kalshi, and more)
       ↓
AI identifies opportunity, commits prediction to SignalRegistry
       ↓
Chainlink CRE broadcasts commitment on-chain with provable timestamp
       ↓
Market resolves
       ↓
Chainlink Functions queries actual outcome from market API
       ↓
AccuracyLedger records result — only the oracle can write here
       ↓
Track record updates. hitRate() is public. Read it yourself.
```

---

## Quick Start

```bash
# Backend (AI agents + API)
npm install
cp .env.example .env   # fill in API keys
npm run dev             # starts on port 3005

# Frontend (Next.js dashboard)
cd frontend && npm install && npm run dev   # starts on port 3000

# CRE workflow (signal recorder)
cd septons-cre/signal-recorder && bun install
cd .. && cre workflow simulate signal-recorder --target staging-settings
```

---

## Chainlink Integration

Septons uses four Chainlink services:

### CRE (Compute Runtime Environment)

Commits predictions on-chain before markets close. The CRE workflow reads market signals, reaches DON consensus, and broadcasts a transaction to SignalRegistry.

- **Workflow:** [`septons-cre/signal-recorder/main.ts`](./septons-cre/signal-recorder/main.ts)
- **Contract:** [`septons-cre/contracts/src/SignalRegistry.sol`](./septons-cre/contracts/src/SignalRegistry.sol)
- **Config:** [`septons-cre/signal-recorder/workflow.yaml`](./septons-cre/signal-recorder/workflow.yaml)

### Functions (AccuracyLedger)

Scores predictions after markets resolve. JavaScript runs inside the DON, queries Polymarket's API for the actual outcome, and calls `AccuracyLedger.handleOracleFulfillment()`. Only the Functions Router can write scores.

- **Contract:** [`contracts/AccuracyLedger.sol`](./contracts/AccuracyLedger.sol)
- **Source:** [`chainlink/functions/resolve-signal.js`](./chainlink/functions/resolve-signal.js)
- **Deploy script:** [`scripts/deploy-sepolia.ts`](./scripts/deploy-sepolia.ts)

### Price Feeds

SeptonsVault uses the ETH/USD Price Feed for NAV calculation in USD terms.

- **Contract:** [`contracts/SeptonsVault.sol`](./contracts/SeptonsVault.sol)
- **Feed:** Sepolia ETH/USD `0x694AA1769357215DE4FAC081bf1f309aDC325306`

### Automation (planned)

SignalAutomation.sol triggers resolution checks when market close times pass. Deployed, ready for the next phase.

---

## AI Agents

**Market Scout** — Scans prediction markets every 5 minutes. Identifies high-confidence opportunities across Polymarket, Kalshi, and more. Commits signals on-chain via CRE when confidence exceeds threshold.

**Autonomous Trader** — Reacts to signals. Commits trade intent on-chain before execution, then places positions through the Polymarket adapter using vault funds. Every trade decision is recorded before it happens.

**Portfolio Manager** — Coordinates agents. Queries the Intelligence Advisor for context, triggers the Autonomous Trader when conditions align. Manages the signal-to-trade pipeline.

**Intelligence Advisor** — Answers natural language questions about signals, positions, vault performance, and strategy via `/ask`. Wallet-aware for personalised context.

---

## Architecture

```
                    ┌─────────────────┐
                    │  Polymarket API  │
                    │  Kalshi API      │
                    │  GDELT News      │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Market Scout    │ ← scans every 5 min
                    │  (AI analysis)   │
                    └────────┬────────┘
                             │ signal:new
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
    ┌─────────────┐ ┌──────────────┐ ┌───────────┐
    │  Autonomous  │ │  CRE Signal  │ │  WebSocket │
    │  Trader      │ │  Recorder    │ │  Broadcast │
    │  (vault $)   │ │  (DON write) │ │  (clients) │
    └──────┬──────┘ └──────┬───────┘ └───────────┘
           │               │
    ┌──────▼──────┐ ┌──────▼────────┐
    │ SeptonsVault │ │ SignalRegistry │ ← on-chain commitment
    │ (pooled ETH) │ │ (Sepolia)     │
    └─────────────┘ └──────┬────────┘
                           │ market resolves
                  ┌────────▼────────┐
                  │ AccuracyLedger  │ ← Chainlink Functions
                  │ (FunctionsClient)│    scores outcomes
                  └────────┬────────┘
                           │
                  ┌────────▼────────┐
                  │ Frontend reads   │ ← hitRate() via eth_call
                  │ accuracy on-chain│ ← vault balance via wagmi
                  └─────────────────┘
```

---

## Frontend

| Page | Route | What it shows |
|------|-------|---------------|
| Dashboard | `/` | Signal feed, matched headlines, agent status |
| Signals | `/signals` | Signal table with filters and status badges |
| Trader | `/trader` | Positions with direction, PnL, on-chain TX links |
| Portfolio | `/portfolio` | Vault deposit/withdraw + verified track record |
| Pipeline | `/agents` | Signal proof chain: scout → commit → trade → resolve |
| Ask | `/ask` | Intelligence Advisor chat, wallet-aware |

Wallet connection via RainbowKit + wagmi for vault deposits and personalised context.

---

## Deployed Contracts

### Ethereum Sepolia

| Contract | Address |
|----------|---------|
| SignalRegistryV2 | [`0xbb6856f264cb2725ed39b0a95857cfba8ad0e3bd`](https://sepolia.etherscan.io/address/0xbb6856f264cb2725ed39b0a95857cfba8ad0e3bd) |
| AccuracyLedger | [`0x742fCf08434695ee5FaEf2c45d4Fa5AF3A03eBc9`](https://sepolia.etherscan.io/address/0x742fCf08434695ee5FaEf2c45d4Fa5AF3A03eBc9) |
| SeptonsVault | [`0xA7740db5350020da691C0Eed9BCA1171969c26CD`](https://sepolia.etherscan.io/address/0xA7740db5350020da691C0Eed9BCA1171969c26CD) |
| MockPredictionMarket | [`0xe8c5fe8e95ac50bdc3c1ba83a988fadcb143f49c`](https://sepolia.etherscan.io/address/0xe8c5fe8e95ac50bdc3c1ba83a988fadcb143f49c) |
| Chainlink Functions Router | [`0xb83E47C2bC239B3bf370bc41e1459A34b41238D0`](https://sepolia.etherscan.io/address/0xb83E47C2bC239B3bf370bc41e1459A34b41238D0) |

### Tenderly Virtual TestNet

Same contracts deployed and verified for full execution tracing. Every function call, state change, and gas cost visible in Tenderly Explorer.

| Contract | Address |
|----------|---------|
| SignalRegistry | [`0xb72075b3ae789c32cfb5f375611912feafdb261a`](https://dashboard.tenderly.co/Faruukku/project/testnet/9774d5ff-af1c-417d-9e92-98ec1cef30f2/contracts/virtual/0xb72075b3ae789c32cfb5f375611912feafdb261a) |
| AccuracyLedger | [`0x4e838087caa08b88e4004ac9623f2c73c54cc156`](https://dashboard.tenderly.co/Faruukku/project/testnet/9774d5ff-af1c-417d-9e92-98ec1cef30f2/contracts/virtual/0x4e838087caa08b88e4004ac9623f2c73c54cc156) |
| MockFunctionsRouter | [`0x6909fc4d4cc07f389f686105904c75f5e7efd6e3`](https://dashboard.tenderly.co/Faruukku/project/testnet/9774d5ff-af1c-417d-9e92-98ec1cef30f2/contracts/virtual/0x6909fc4d4cc07f389f686105904c75f5e7efd6e3) |

---

## Live Predictions

Real predictions committed on-chain against Polymarket markets:

**Resolved (both correct):**
- "Will US or Israel strike Iran on March 6?" — predicted YES, outcome YES
- "Will Crude Oil hit $80 by end of March?" — predicted YES, outcome YES

**Pending (committed, awaiting resolution):**
- Fed 50bps rate cut in March
- Bitcoin above $150k by end of March
- Paradex token launch in March
- Iranian regime fall by June
- USD/Iranian rials below 800k by April

---

## Environment Variables

See `.env.example` for the full list. Required:

```
ANTHROPIC_API_KEY=         # or LLM_API_KEY for alternative providers
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
BACKEND_PRIVATE_KEY=       # deployer wallet
```

Frontend (in `frontend/.env.local`):
```
NEXT_PUBLIC_VAULT_ADDRESS=
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
```

---

## Troubleshooting

**"429 status code" in agent logs**
LLM API rate limit hit. Agents fall back to rule-based analysis automatically.

**Vault shows "--" for all stats**
Check that the wagmi config has a working Sepolia RPC in `frontend/src/lib/wallet.ts`.

**No signals appearing**
Market Scout runs every 5 minutes. Check agent logs or trigger manually via the orchestrator.

**`POST /ask` returns 401**
Include `X-API-Key` header with your configured key.

---

## License

MIT
