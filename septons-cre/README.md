# Septons — CRE Signal Recorder

Septons is an AI agents platform for prediction markets. Every 10 minutes, this CRE workflow fetches the latest AI-generated signals from the Septons API, reaches DON consensus on confidence, platform, and direction, and writes a cryptographically-signed report to `SignalRegistry.sol` on Ethereum Sepolia.

This gives prediction market participants a verifiable, tamper-proof record of AI signal accuracy — written by a decentralized oracle network, not a single server.

---

## How It Works

```
Cron trigger (*/10 * * * *)
    └── HTTP fetch → Septons API /signals?status=active
        └── DON consensus (median aggregation)
            └── ABI-encode → encodeAbiParameters(uint256 x4)
                └── writeReport → SignalRegistry.sol (Ethereum Sepolia)
                    └── emit SignalRecorded(reportId, confidenceBps, platformCode, directionCode, signalCount)
```

The DON only aggregates numeric types, so platform and direction are encoded as integers before consensus:

| Value | Meaning |
|-------|---------|
| `platformCode` 1 | Polymarket |
| `platformCode` 2 | Kalshi |
| `platformCode` 3 | Manifold |
| `platformCode` 4 | Metaculus |
| `directionCode` 0 | Bullish |
| `directionCode` 1 | Bearish |
| `confidenceBps` 7500 | 75% confidence |

---

## Deployed Contract

**SignalRegistry** on Ethereum Sepolia:
`0xc6C76f434A1C5fBFF76D6C7aea18f884b4bb49c6`

First live broadcast tx:
`0x76341db62451def1579c59ee1af866195455bedf289461f1015c3c19bcc5beea`

---

## Files

| File | Purpose |
|------|---------|
| `signal-recorder/main.ts` | CRE workflow — fetch, consensus, write |
| `signal-recorder/config.staging.json` | Staging config (Sepolia, 10-min cron) |
| `signal-recorder/workflow.yaml` | Workflow name + artifact paths |
| `contracts/src/SignalRegistry.sol` | Receiver contract — decodes report, emits event |
| `project.yaml` | RPC endpoints for staging + production |

---

## Running the Simulation

```bash
# Install deps
cd signal-recorder && bun install

# Simulate (requires Septons API running on port 3005)
cd .. && cre workflow simulate signal-recorder --target staging-settings

# Broadcast to Sepolia
cre workflow simulate signal-recorder --target staging-settings --broadcast
```

---

## Chainlink Usage

- **CRE** — workflow runtime, DON consensus, `writeReport`
- **CRE SDK** — `ConsensusAggregationByFields`, `median`, `EVMClient`, `HTTPClient`, `CronCapability`
- **Ethereum Sepolia** — target chain for `writeReport`

Main workflow: [`signal-recorder/main.ts`](./signal-recorder/main.ts)
Receiver contract: [`contracts/src/SignalRegistry.sol`](./contracts/src/SignalRegistry.sol)
