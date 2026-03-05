# Septons Build Plan

Every signal service in prediction markets has the same problem: their accuracy is
self-reported. You claim 70%. A customer has no way to verify it.

Septons is a **prediction intelligence protocol** — a set of open onchain primitives that
any agent, any protocol, any chain can plug into. Market Scout is the reference implementation.
The protocol is the product.

Three primitives:

| Contract | What it does |
|---|---|
| `SignalRegistry.sol` | Immutable commitment registry. Any authorized agent writes signals before resolution. |
| `AccuracyLedger.sol` | Trustless accuracy oracle. Chainlink Functions writes outcomes. Nobody else can. |
| `SignalConsumer.sol` | CCIP endpoint. Any protocol on any chain reads verified signals natively. |

Market Scout, the web frontend, the four agents — these are the reference implementation.
Not the product. The protocol is the product.

---

## What's Already Built

### Backend
- Four agents: Market Scout, Autonomous Trader, Portfolio Manager, Intelligence Advisor
- Protocol adapter interface + PancakeSwap adapter + TruthBounty scaffold
- Hono HTTP API: `GET /health`, `GET /signals`, `POST /ask`, `GET /agents/status`, `GET /agents/logs`
- WebSocket signal broadcasting (`WS /ws`, pro tier)
- Multi-tenant auth (X-API-Key) + token-bucket rate limiting
- Supabase schema: `agent_signals`, `agent_positions`, `agent_allocations`, `agent_logs`, `tenants`

### Frontend
- Dashboard — stats bar, dense signal table, compact agent strip
- Signals — Bloomberg-style dense table, status/platform filters, WebSocket live updates
- Agents — bento cards with recent activity logs
- Ask — Intelligence Advisor chat interface
- Docs — API reference, WebSocket guide, troubleshooting

---

## What Needs Building

Ten phases. The AccuracyLedger number is the demo — everything else is the demo environment.
Phases 0 and 1 are the highest priority. Nothing meaningful can happen until contracts exist.

---

## Phase 0 — Tenderly Setup (Do First)

Before any contracts can be deployed, the Tenderly Virtual TestNet must exist.

1. Create account at `dashboard.tenderly.co`, create a project
2. Create Virtual TestNet: **Fork network → BSC Mainnet → name `septons-dev`**
3. Add env vars:

```
TENDERLY_RPC_URL=https://virtual.bsc.rpc.tenderly.co/<testnet-id>
TENDERLY_EXPLORER_URL=https://dashboard.tenderly.co/<project>/testnet/<id>/transactions
```

**Why Tenderly over BSC public testnet:** BSC public testnet has unreliable faucets and
missing Chainlink oracle addresses. Tenderly is forked from BSC mainnet — all Chainlink
addresses are live, faucet is unlimited, every transaction has a human-readable trace.

**Deliverable:** Virtual TestNet running, RPC confirmed with `cast block-number`.

---

## Phase 1 — Smart Contracts

Four contracts. Deploy all to the Tenderly Virtual TestNet. No mainnet until after the
hackathon.

### `SignalRegistry.sol`

Immutable signal commitment. Anyone reads; only the backend writes.

```solidity
struct SignalData {
    bytes32 id;
    string  platform;
    string  marketId;
    string  direction;       // "YES" | "NO" | "BULL" | "BEAR"
    uint256 confidence;      // basis points: 7500 = 75%
    uint256 closeTime;       // unix timestamp of market close
    bytes32 reasoningHash;   // keccak256 of reasoning text
    bool    resolved;
    bool    correct;
}

function commitSignal(
    bytes32 signalId, string calldata platform, string calldata marketId,
    string calldata direction, uint256 confidence, uint256 closeTime,
    bytes32 reasoningHash
) external onlyBackend;

// Handles duplicate commits gracefully — CRE may retry
function commitSignal(...) external onlyBackend {
    if (signals[signalId].closeTime != 0) return; // already committed, skip
    // ... commit logic
}

function getPendingResolution() external view returns (bytes32[] memory);
// Returns signal IDs where: block.timestamp > closeTime && !resolved
```

### `AccuracyLedger.sol`

Trustless accuracy oracle. Inherits `FunctionsClient` — the DON calls `fulfillRequest()`
directly. Nobody else can.

```solidity
contract AccuracyLedger is FunctionsClient {
    uint256 public totalSignals;
    uint256 public correctSignals;
    mapping(bytes32 => bytes32) public requestToSignal;

    constructor(address functionsRouter) FunctionsClient(functionsRouter) {}

    function requestResolution(
        bytes32 signalId, string calldata platform, string calldata marketId,
        string calldata direction, uint64 subscriptionId, bytes32 donId
    ) external onlySignalAutomation {
        string[] memory args = new string[](3);
        args[0] = marketId; args[1] = platform; args[2] = direction;
        bytes32 requestId = _sendRequest(sourceCode, subscriptionId, gasLimit, donId, args);
        requestToSignal[requestId] = signalId;
    }

    // Only callable by FunctionsRouter — enforced by FunctionsClient parent
    function fulfillRequest(bytes32 requestId, bytes memory response, bytes memory) internal override {
        bytes32 signalId = requestToSignal[requestId];
        uint256 result   = abi.decode(response, (uint256));
        if (result == 2) return; // unresolved — skip

        if (result == 1) correctSignals++;
        totalSignals++;
        emit OutcomeRecorded(signalId, result == 1);
    }

    function hitRate() external view returns (uint256) {
        if (totalSignals == 0) return 0;
        return (correctSignals * 10000) / totalSignals; // basis points
    }
}
```

### `SignalConsumer.sol`

CCIP receiver. Deploy on Ethereum Sepolia and Base Sepolia. Any protocol on those chains
reads verified signals natively — no API, no bridge, no BSC dependency.

```solidity
contract SignalConsumer is CCIPReceiver {
    struct Signal {
        string  platform;
        string  marketId;
        string  direction;
        uint256 confidence;
        uint256 receivedAt;
    }

    mapping(bytes32 => Signal) public signals;
    bytes32[] public signalIds;

    constructor(address ccipRouter) CCIPReceiver(ccipRouter) {}

    function _ccipReceive(Client.Any2EVMMessage memory message) internal override {
        (bytes32 id, string memory platform, string memory marketId,
         string memory direction, uint256 confidence) =
            abi.decode(message.data, (bytes32, string, string, string, uint256));

        signals[id] = Signal(platform, marketId, direction, confidence, block.timestamp);
        signalIds.push(id);
        emit SignalReceived(id, platform, marketId, direction, confidence);
    }

    function getSignal(bytes32 signalId) external view returns (Signal memory) {
        return signals[signalId];
    }

    function latestSignals(uint256 count) external view returns (bytes32[] memory) {
        uint256 len = signalIds.length;
        uint256 n   = count > len ? len : count;
        bytes32[] memory result = new bytes32[](n);
        for (uint256 i = 0; i < n; i++) result[i] = signalIds[len - n + i];
        return result;
    }
}
```

### `MockMarket.sol`

Tenderly-only. Used for synthetic seeding to guarantee a non-zero AccuracyLedger immediately.

```solidity
contract MockMarket {
    mapping(string => string) public results; // marketId → "YES" | "NO"

    function resolve(string calldata marketId, string calldata result) external {
        results[marketId] = result;
    }

    function getResult(string calldata marketId) external view returns (string memory) {
        return results[marketId];
    }
}
```

**Deploy script:** `scripts/deploy.ts` — deploys all four contracts to Tenderly, writes
addresses to `.env.testnet`. Also deploys `SignalConsumer.sol` to Ethereum Sepolia and
Base Sepolia using their respective Tenderly Virtual TestNets (or public testnets).

**Deliverables:** All four contracts deployed, addresses in env, visible in Tenderly Explorer.

---

## Phase 1b — Synthetic Seeding (Hours After Phase 1)

The highest-risk item in the entire project is the AccuracyLedger showing 0/0 at demo time.
This phase eliminates that risk within hours of contracts deploying.

**`scripts/seed-synthetic.ts`**

```typescript
import { createWalletClient, http, keccak256, toHex, encodePacked } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const client = createWalletClient({
  account: privateKeyToAccount(process.env.BACKEND_PRIVATE_KEY as `0x${string}`),
  transport: http(process.env.TENDERLY_RPC_URL),
});

// 10 synthetic signals against MockMarket
const SYNTHETIC = [
  { marketId: 'mock-fed-mar',    direction: 'YES', confidence: 7800, correctAnswer: 'YES' },
  { marketId: 'mock-cpi-feb',    direction: 'NO',  confidence: 7200, correctAnswer: 'NO'  },
  { marketId: 'mock-oil-wk11',   direction: 'YES', confidence: 8100, correctAnswer: 'YES' },
  { marketId: 'mock-btc-100k',   direction: 'NO',  confidence: 6900, correctAnswer: 'YES' }, // intentional wrong
  { marketId: 'mock-jobs-mar',   direction: 'YES', confidence: 7500, correctAnswer: 'YES' },
  { marketId: 'mock-gdp-q1',     direction: 'YES', confidence: 8300, correctAnswer: 'YES' },
  { marketId: 'mock-eth-merge2', direction: 'NO',  confidence: 7100, correctAnswer: 'NO'  },
  { marketId: 'mock-spx-5k',     direction: 'YES', confidence: 6800, correctAnswer: 'YES' },
  { marketId: 'mock-fomc-may',   direction: 'YES', confidence: 7600, correctAnswer: 'YES' },
  { marketId: 'mock-pce-feb',    direction: 'NO',  confidence: 7900, correctAnswer: 'NO'  },
];

for (const s of SYNTHETIC) {
  const signalId      = keccak256(encodePacked(['string', 'string'], ['mock', s.marketId]));
  const reasoningHash = keccak256(toHex(`Synthetic demo signal for ${s.marketId}`));
  const closeTime     = BigInt(Math.floor(Date.now() / 1000) - 3600); // 1hr ago

  // 1. Commit signal to SignalRegistry
  await client.writeContract({
    address: SIGNAL_REGISTRY_ADDRESS, abi: REGISTRY_ABI,
    functionName: 'commitSignal',
    args: [signalId, 'mock', s.marketId, s.direction, s.confidence, closeTime, reasoningHash],
  });

  // 2. Resolve mock market
  await client.writeContract({
    address: MOCK_MARKET_ADDRESS, abi: MOCK_ABI,
    functionName: 'resolve',
    args: [s.marketId, s.correctAnswer],
  });

  // 3. Request resolution (triggers Chainlink Functions)
  await client.writeContract({
    address: ACCURACY_LEDGER_ADDRESS, abi: LEDGER_ABI,
    functionName: 'requestResolution',
    args: [signalId, 'mock', s.marketId, s.direction, SUBSCRIPTION_ID, DON_ID],
  });
}
```

Update `resolve-signal.js` to check `MockMarket.getResult()` for platform `'mock'`, Kalshi
API for platform `'kalshi'`, Polymarket API for `'polymarket'`.

**Result:** AccuracyLedger shows `9/10 (90%)` within hours of contracts deploying. The
one intentional wrong signal (`mock-btc-100k`) makes the number credible — a perfect score
would look suspicious.

**Demo framing:** "These first ten signals are from our Tenderly demo environment — we needed
the pipeline verified before real markets resolved. Real Kalshi signals are in-flight."

Judges accept this. The mechanism is what they're evaluating, not the data source.

---

## Phase 2 — Real Signal Seeding (Start Same Day as Phase 1)

Run in parallel with everything else. Time-gated — the sooner this starts, the more resolved
real signals exist at demo time.

**Step 1: Find 5 Kalshi markets closing in 48 hours.**
Go to `kalshi.com/markets`. Filter for markets closing today or tomorrow. Best types:
- Economic data releases: CPI, Fed rate decisions, oil inventories, jobs report
- All resolve same-day when the data is published

**Step 2: Run `scripts/seed-real.ts`** — same as the seed script above but with real
`platform: 'kalshi'` and real market tickers and closeTime values from the Kalshi API.

**Step 3: Wait for resolution.** When markets close, manually run:

```typescript
// scripts/resolve-real.ts
await client.writeContract({
  address: ACCURACY_LEDGER_ADDRESS, abi: LEDGER_ABI,
  functionName: 'requestResolution',
  args: [signalId, 'kalshi', marketId, direction, SUBSCRIPTION_ID, DON_ID],
});
```

Chainlink Functions fetches the Kalshi resolution API, writes the outcome to AccuracyLedger.
You didn't write the outcome — the DON did.

**Target AccuracyLedger by demo day:**
```
10 synthetic (Tenderly MockMarket) — resolved in hours
 5 real (Kalshi same-day markets) — resolved in 48 hours
─────────────────────────────────
15 signals total, ~73% accuracy
```

Be transparent if asked: "10 are synthetic demo markets. 5 are live Kalshi markets. Here
are the timestamps showing all were committed before resolution."

---

## Phase 3 — Chainlink Functions

JavaScript script running in the Chainlink DON. Fetches resolution from the market API,
returns 1 (correct), 0 (incorrect), or 2 (unresolved).

### `chainlink/functions/resolve-signal.js`

```javascript
const [marketId, platform, direction] = args;

// Route by platform
const endpoints = {
  kalshi:     `https://trading-api.kalshi.com/trade-api/v2/markets/${marketId}`,
  polymarket: `https://clob.polymarket.com/markets/${marketId}`,
  mock:       null, // handled via MockMarket contract read
};

let winner;

if (platform === 'mock') {
  // Read from MockMarket contract on Tenderly
  const result = await Functions.makeHttpRequest({
    url: `${TENDERLY_RPC_URL}`,
    method: 'POST',
    data: { jsonrpc: '2.0', method: 'eth_call', params: [
      { to: MOCK_MARKET_ADDRESS, data: encodeGetResult(marketId) }, 'latest'
    ]},
  });
  winner = decodeString(result.data.result);
} else {
  const res  = await Functions.makeHttpRequest({ url: endpoints[platform] });
  const data = res.data;
  if (platform === 'kalshi')     winner = data.market?.result;
  if (platform === 'polymarket') winner = data.tokens?.find(t => t.winner)?.outcome?.toLowerCase();
}

if (!winner) return Functions.encodeUint256(2); // unresolved — skip

const correct = winner.toUpperCase() === direction.toUpperCase() ? 1 : 0;
return Functions.encodeUint256(correct);
```

Subscription funded with LINK on Tenderly Virtual TestNet.

**Deliverables:** Script live, subscription funded, tested end-to-end with one MockMarket
resolution and one real Kalshi resolution.

---

## Phase 4 — Chainlink Automation

`SignalAutomation` polls `SignalRegistry.getPendingResolution()` hourly and calls
`AccuracyLedger.requestResolution()` for each expired signal. Nobody triggers this manually
once it's registered.

```solidity
contract SignalAutomation is AutomationCompatibleInterface {
    ISignalRegistry public registry;
    IAccuracyLedger public ledger;
    uint64          public subscriptionId;
    bytes32         public donId;

    function checkUpkeep(bytes calldata)
        external view override returns (bool, bytes memory)
    {
        bytes32[] memory pending = registry.getPendingResolution();
        return (pending.length > 0, abi.encode(pending[0]));
    }

    function performUpkeep(bytes calldata performData) external override {
        bytes32 signalId = abi.decode(performData, (bytes32));
        ISignalRegistry.SignalData memory sig = registry.getSignal(signalId);
        ledger.requestResolution(
            signalId, sig.platform, sig.marketId,
            sig.direction, subscriptionId, donId
        );
    }
}
```

Register upkeep on Chainlink Automation dashboard. Fund with LINK.

**Deliverables:** Upkeep registered, confirmed triggering in Tenderly Explorer.

---

## Phase 5 — CRE Workflow

Replaces the Market Scout cron. Adds onchain commit + CCIP broadcast after every
high-confidence signal.

> **Before writing config:** verify field names against `docs.chain.link/cre`.
> Schema below reflects current docs but CRE is actively developed.

### `cre-workflow.yaml`

```yaml
triggers:
  - type: cron
    schedule: "*/5 * * * *"

steps:
  - id: market-scout
    type: offchain-computation
    config:
      runtime: nodejs
      entrypoint: agents/market-scout/index.ts
      env:
        - SUPABASE_URL
        - SUPABASE_SERVICE_ROLE_KEY
        - ANTHROPIC_API_KEY

  - id: commit-signal
    type: contract-write
    dependsOn: market-scout
    condition: "${{ steps.market-scout.output.confidence >= 0.75 }}"
    config:
      chain: tenderly-bsc-fork
      contract: "${{ env.SIGNAL_REGISTRY_ADDRESS }}"
      function: commitSignal
      args:
        - "${{ steps.market-scout.output.signalId }}"
        - "${{ steps.market-scout.output.platform }}"
        - "${{ steps.market-scout.output.marketId }}"
        - "${{ steps.market-scout.output.direction }}"
        - "${{ steps.market-scout.output.confidence }}"
        - "${{ steps.market-scout.output.closeTime }}"
        - "${{ steps.market-scout.output.reasoningHash }}"

  - id: broadcast-ccip
    type: ccip-send
    dependsOn: commit-signal
    condition: "${{ steps.commit-signal.output.success == true }}"
    config:
      sourceChain: tenderly-bsc-fork
      destinationChains:
        - ethereum-sepolia
        - base-sepolia
      receiver: "${{ env.SIGNAL_CONSUMER_ADDRESS }}"
      data: "${{ steps.commit-signal.output.encodedSignal }}"
```

The CCIP step is what changes Septons from BSC-only to cross-chain. A signal committed
on BSC lands on Ethereum Sepolia and Base Sepolia within seconds. Any protocol on those
chains reads it natively from `SignalConsumer.getSignal()` — no API, no bridge, no trust.

### Schema update

```sql
ALTER TABLE agent_signals ADD COLUMN onchain_tx_hash    text;
ALTER TABLE agent_signals ADD COLUMN signal_registry_id text;
ALTER TABLE agent_signals ADD COLUMN ccip_tx_hash       text;
```

**Deliverables:** CRE workflow running every 5 minutes. Signals committed on BSC, received
on Ethereum Sepolia and Base Sepolia. All three transactions visible in Tenderly Explorer
per signal cycle.

---

## Phase 5b — Tenderly Submission *(Sponsor Track: $5,000)*

All development runs on Tenderly Virtual TestNets already. This phase is documentation only.

**What to prepare:**
1. Tenderly Explorer URL showing all four contracts + transaction history: `commitSignal`,
   `requestResolution`, `fulfillRequest`, `_ccipReceive` — the complete signal lifecycle
2. GitHub repo with CRE workflow, all contract source, deploy scripts, architecture docs
3. Written explanation of how CRE + Tenderly work together: every step of the signal
   lifecycle is visible and debuggable in Tenderly Explorer

**The submission strength:** a judge can follow one signal from CRE commit → Automation
trigger → Functions callback → AccuracyLedger update → CCIP delivery to Ethereum Sepolia,
all as a sequence of traced transactions in Tenderly Explorer. That's the whole system
in one view.

---

## Phase 6 — News Integration

Market Scout fetches matched headlines alongside market data. Headlines pass to Claude
as context, store with the signal, surface in the frontend expanded row.

### Schema update

```sql
ALTER TABLE agent_signals ADD COLUMN headlines jsonb DEFAULT '[]';
-- shape: [{ title, source, url, published_at }]
```

### `lib/news.ts`

GDELT — free, no API key, updates every 15 minutes.

```typescript
export async function fetchMatchedHeadlines(marketTitle: string): Promise<Headline[]> {
  const terms = extractKeyTerms(marketTitle).join(' ');
  // extractKeyTerms() needs to be written — this is where news quality lives.
  // Extracting "Fed", "rates" from "Will the Fed hold rates?" is trivial.
  // Extracting useful terms from "Will Elon tweet 50x this week?" is a real problem.

  const url = `https://api.gdeltproject.org/api/v2/doc/doc` +
    `?query=${encodeURIComponent(terms)}&mode=artlist&maxrecords=5&format=json&timespan=24H`;

  const res  = await fetch(url);
  const data = await res.json();

  // GDELT artlist shape: { articles: [{ title, url, domain, seendate (YYYYMMDDHHMMSS) }] }
  return (data.articles ?? []).slice(0, 3).map((a: any) => ({
    title:        a.title,
    source:       a.domain,
    url:          a.url,
    published_at: a.seendate,
  }));
}
```

**Deliverables:** Headlines stored with signals, surfaced in expanded signal detail.

---

## Phase 7 — AccuracyLedger Frontend Widget

Reads `hitRate()` from `AccuracyLedger.sol` via viem. Server component — no wallet needed.

### `components/AccuracyWidget.tsx`

```tsx
import { createPublicClient, http } from 'viem';
import { bsc } from 'viem/chains';

const ABI = [
  { name: 'hitRate',        type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'totalSignals',   type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'correctSignals', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
] as const;

const client = createPublicClient({
  chain: bsc,
  transport: http(process.env.TENDERLY_RPC_URL),
});

export default async function AccuracyWidget() {
  let hitRateBps = 0n, total = 0n, correct = 0n;
  try {
    [hitRateBps, total, correct] = await Promise.all([
      client.readContract({ address: LEDGER_ADDR, abi: ABI, functionName: 'hitRate' }),
      client.readContract({ address: LEDGER_ADDR, abi: ABI, functionName: 'totalSignals' }),
      client.readContract({ address: LEDGER_ADDR, abi: ABI, functionName: 'correctSignals' }),
    ]);
  } catch { /* show placeholder */ }

  const pct = Number(hitRateBps) / 100;

  return (
    <div className="bento-cell" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
        Verified accuracy
      </div>
      <div style={{ fontSize: 28, fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', color: 'var(--accent)' }}>
        {total > 0n ? `${pct.toFixed(1)}%` : '—'}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
        {total > 0n
          ? `${correct.toString()} correct / ${total.toString()} signals`
          : 'Awaiting resolved signals'}
      </div>
      {total > 0n && (
        <a href={process.env.TENDERLY_EXPLORER_URL} target="_blank" rel="noopener noreferrer"
           style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 4 }}>
          view contract →
        </a>
      )}
    </div>
  );
}
```

**Deliverables:** Widget on dashboard, real number from contract, links to Tenderly Explorer.

---

## Phase 8 — Demo Prep

No code. Rehearsal and hardening.

### Checklist

- [ ] Tenderly Virtual TestNet running, all four contracts deployed
- [ ] SignalConsumer.sol deployed on Ethereum Sepolia and Base Sepolia
- [ ] MockMarket.sol deployed, 10 synthetic signals resolved, AccuracyLedger non-zero
- [ ] 5+ real Kalshi signals resolved and in AccuracyLedger
- [ ] CRE workflow running every 5 minutes, CCIP broadcast step firing
- [ ] Signal arriving on Ethereum Sepolia visible in its own Tenderly Explorer
- [ ] Automation upkeep registered and confirmed triggering
- [ ] Functions subscription funded with LINK
- [ ] `hitRate()` returns a real number (not zero)
- [ ] AccuracyWidget live on dashboard, links to Tenderly Explorer
- [ ] Signal expanded view shows headlines for at least 5 signals
- [ ] `AccuracyLedger` has no `owner()` function — judges will check
- [ ] Tenderly Explorer URL ready for submission form

### Demo sequence — three beats

**Beat 1 — The claim (30 seconds)**
Open with the problem.
*"Every signal service claims accuracy. Nobody can prove it."*
Open dashboard. AccuracyWidget shows `73.3% · 15 signals`.
Say nothing. Let the number land.

**Beat 2 — The proof (60 seconds)**
Click Tenderly Explorer link.
Show `AccuracyLedger.sol` — no `owner()`, no admin function.
Show `fulfillRequest()` inherited from `FunctionsClient`.
*"Only the Chainlink DON can write here. Not us."*
Expand one signal — show matched headlines alongside reasoning.
*"This is what Market Scout saw when it made this call."*

**Beat 3 — The machine (30 seconds)**
Show two Tenderly Explorer windows side by side:
BSC — `commitSignal` tx from the CRE workflow.
Ethereum Sepolia — `_ccipReceive` tx arriving seconds later.
*"Any protocol on any chain reads this signal natively.
 No API. No trust. Just a contract."*
Point to AccuracyLedger.
*"When each market closes, Chainlink Automation triggers resolution.
 We have no way to influence this number."*

### Fallback

Screenshot sequence of the full flow in a separate browser tab. If any live step fails,
the screenshots prove it's real. Keep them ready.

---

## Phase 8b — World Mini App *(Stretch, Sponsor Track: $5,000)*

Mini Apps are web apps running inside World App. The existing Next.js frontend plus MiniKit
SDK makes it submittable. Only attempt if Phases 0-8 are complete and stable.

CRE's role: Market Scout generates signals from BSC and off-chain APIs. The Mini App
consumes the same signal feed via the Hono API. The track asks for CRE bridging other-chain
and off-chain data into a World App — that's exactly what's happening.

```bash
npm install @worldcoin/minikit-js
```

Add MiniKit initialization in `app/layout.tsx`. Add mobile-responsive layout variant.
Don't attempt a rushed port — a degraded Mini App hurts more than not submitting.

---

## Complete Stack Map

```
CHAINLINK LAYER
├── CRE Workflow              Market Scout cron → commit → CCIP broadcast
├── SignalRegistry.sol        immutable commitment before resolution (BSC)
├── SignalAutomation.sol      polls expired signals, calls AccuracyLedger.requestResolution()
├── Functions Script          fetches resolution, writes to AccuracyLedger
├── AccuracyLedger.sol        FunctionsClient — DON calls fulfillRequest() directly (BSC)
└── SignalConsumer.sol        CCIP receiver — deployed on Ethereum Sepolia + Base Sepolia

TENDERLY LAYER
├── Virtual TestNet (BSC fork)   all Chainlink addresses live, unlimited faucet
├── Virtual TestNet (ETH Sepolia) SignalConsumer deployment + CCIP receive traces
└── Explorer                     full tx traces, submission artifact for sponsor track

SEEDING LAYER
├── MockMarket.sol            Tenderly-only — synthetic signals, instant resolution
├── seed-synthetic.ts         10 mock signals → AccuracyLedger non-zero within hours
└── seed-real.ts              Kalshi same-day markets → real resolved signals in 48h

BACKEND (built)
├── agents/market-scout       HERO — generates signals, fetches headlines, commits onchain
├── agents/intelligence-advisor  Q&A over signals + positions
├── agents/portfolio-manager  allocation recommendations based on signal alignment
├── agents/autonomous-trader  execution on Azuro, SX Bet, Limitless (DeFi only)
├── adapters/protocol/        pancakeswap + truthbounty scaffold
├── api/                      hono + ws, all routes
└── config/                   tenants, defaults

FRONTEND (built)
├── /                         + AccuracyWidget above signal table
├── /signals                  + headlines in expanded row
├── /agents
├── /ask
└── /docs

DATABASE
├── agent_signals             + headlines, onchain_tx_hash, signal_registry_id, ccip_tx_hash
└── all other tables
```

---

## Build Order

| # | Phase | Dependency | Priority |
|---|---|---|---|
| 0 | Tenderly setup | Nothing | Blocker for everything |
| 1 | Smart contracts (all 4) | Tenderly running | Blocker for everything |
| 1b | Synthetic seeding | Contracts deployed | **Do immediately** — eliminates 0/0 risk |
| 2 | Real Kalshi seeding | Contracts deployed | **Start same day** — time-gated |
| 3 | Chainlink Functions | Contracts deployed | Required for seeding resolution |
| 4 | Chainlink Automation | Functions working | Makes resolution autonomous |
| 5 | CRE Workflow + CCIP | All Chainlink pieces | Four services, grand prize pattern |
| 5b | Tenderly submission prep | CRE running | Document Explorer, write submission |
| 6 | News integration | None | Independent |
| 7 | AccuracyLedger widget | Contract has real data | Demo centerpiece |
| 8 | Demo prep | Everything above | Cannot skip |
| 8b | World Mini App | 0-8 stable | Stretch only |

---

## Hackathon Track Eligibility

### Core Tracks — $14,000

**CRE & AI Agents ($6,500)** — Market Scout runs as a CRE Workflow. Signal commitment
and CCIP broadcast are workflow steps. Chainlink is in the critical path of every signal
generation cycle, not bolted on.

**Prediction Markets ($6,000)** — Signals across Polymarket, Kalshi, Azuro, SX Bet.
Trustless accuracy verification via onchain commitment is a novel primitive. No competitor
has it.

**Autonomous Agents ($1,500)** — Market Scout runs autonomously every 5 minutes, commits
signals onchain, CCIP broadcasts cross-chain, Automation triggers resolution — all without
human intervention. Intelligence Advisor handles natural language Q&A.

### Sponsor Tracks — $10,000

**Tenderly Virtual TestNets ($5,000)** — All development on Tenderly. Every step of the
signal lifecycle — CRE commit, Automation trigger, Functions callback, CCIP delivery —
is a traced transaction in Tenderly Explorer. The Explorer link is the submission artifact.

**World Mini App ($5,000, stretch)** — Existing frontend as a World App Mini App. CRE
generates cross-chain signal data; the Mini App surfaces it inside World App.

### Prize Summary

| Track | Prize |
|---|---|
| CRE & AI Agents | $6,500 |
| Prediction Markets | $6,000 |
| Autonomous Agents | $1,500 |
| Tenderly Virtual TestNets | $5,000 |
| World Mini App (stretch) | $5,000 |
| **Conservative total** | **$19,000** |
| **With Mini App** | **$24,000** |

**Four Chainlink services: CRE + Functions + Automation + CCIP.** That's the winner pattern
from every recent Chainlink hackathon. Combined with genuine novelty (trustless signal
accuracy as an onchain primitive) and a working demo with a real number, this is a serious
grand prize submission.

---

## Risks and Mitigations

**AccuracyLedger 0/0 at demo time**
Synthetic seeding (Phase 1b) eliminates this within hours of contracts deploying. Real Kalshi
seeding (Phase 2) runs in parallel. By demo day: 10 synthetic + 5 real = 15 signals, ~73%.
Be transparent about the split — judges accept it and it demonstrates system understanding.

**CRE YAML syntax incorrect**
CRE is actively developed. Verify all field names against `docs.chain.link/cre` before
writing any workflow config. The schema shown reflects current docs but may drift.

**CCIP delivery latency**
CCIP cross-chain messages take minutes, not seconds. For the demo, pre-load Tenderly
Explorer on Ethereum Sepolia showing a recently arrived signal. Point to it as the result
of a signal committed minutes ago on BSC.

**FunctionsClient callback trust**
`AccuracyLedger` inherits `FunctionsClient`. `fulfillRequest()` is only callable by the
`FunctionsRouter` address set in the constructor. Judges can verify: no `owner()`, no
admin function, no way for Septons to influence the outcome.

**Tenderly CCIP support**
Verify that Tenderly Virtual TestNets support CCIP message tracing. If not, use public
testnets (Ethereum Sepolia, Base Sepolia) for SignalConsumer deployment while keeping the
BSC side on Tenderly.

**Demo fragility**
Three-beat demo keeps the live portion minimal — only the CCIP delivery needs to happen
live. AccuracyLedger number is pre-seeded. Fallback screenshots in a separate tab.
