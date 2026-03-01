`r# Septons — Project Milestones (IMO)

**Version:** 1.0
**Date:** 2026-01-28
**Network:** BNB Smart Chain (BEP-20)
**Token:** $TBT

---

## Project Introduction

Septons is a cross-platform prediction market reputation protocol that aggregates trader performance data across multiple prediction markets, computes verifiable reputation scores (SeptonScores), and enables copy trading based on proven track records.

The protocol solves a fundamental problem in decentralized prediction markets: there is no unified way to evaluate trader skill across platforms. Each platform (Polymarket, PancakeSwap Prediction, Azuro, etc.) operates in isolation. Septons connects them, creating a cross-platform reputation layer.

### Anti-Gaming Commitment

This IMO document uses specific, measurable completion criteria with defined verification methods. Each criterion includes a **Gameability Assessment** evaluating how resistant it is to artificial inflation or manipulation. Where gaming risks are identified, we disclose them transparently and describe mitigation measures.

User-count and volume metrics are assessed for Sybil resistance. On-chain metrics use public blockchain data for independent verification. All evidence is stored on IPFS with content-addressed hashes for tamper-proof auditability.

---

## Project Information

| Field | Value |
|-------|-------|
| **Project Name** | Septons |
| **Token Symbol** | $TBT |
| **Network** | BNB Smart Chain (BEP-20) |
| **Total Supply** | 1,000,000,000 $TBT |
| **Raise Model** | Bonding Curve IMO |
| **Hard Cap** | $500,615 |
| **Soft Cap** | $15,000 |
| **Listing Price** | $0.00139 |
| **Bonding Curve Start** | $0.00069 |
| **Liquidity Allocation** | 20% of raise ($100,123) |
| **Seedify Platform Fee** | 10% of raise ($50,062) |
| **Operations Budget** | 70% of raise ($350,431) |
| **Milestones** | 5 (Upfront + M1-M4) |
| **Per-Milestone Budget** | $70,086 |
| **Team Size** | 4 full-time members |
| **Website** | https://septons.xyz |
| **GitHub** | github.com/septons |

---

## Milestone Roadmap Overview

### Fund Distribution

| Milestone | Allocation | Amount | Cumulative |
|-----------|-----------|--------|------------|
| Upfront | 20% | $70,086 | $70,086 |
| Milestone 1 | 20% | $70,086 | $140,172 |
| Milestone 2 | 20% | $70,086 | $210,258 |
| Milestone 3 | 20% | $70,086 | $280,344 |
| Milestone 4 | 20% | $70,086 | $350,431 |

### Timeline Overview

| Milestone | Duration | Target Date | Key Deliverable |
|-----------|----------|-------------|-----------------|
| Upfront | 6 weeks | TGE + 6 weeks | Platform live, token liquid |
| Milestone 1 | 6 weeks | TGE + 12 weeks | 6-platform data aggregation |
| Milestone 2 | 6 weeks | TGE + 18 weeks | Copy trading + first revenue |
| Milestone 3 | 7 weeks | TGE + 25 weeks | Mainnet contracts + audit |
| Milestone 4 | 6 weeks | TGE + 31 weeks | Ecosystem scale, 4 revenue streams |

---

## Upfront Raise: Token Launch & Foundation

### Basic Information

| Field | Value |
|-------|-------|
| **Milestone** | Upfront |
| **Funding** | $70,086 |
| **Timeline** | TGE to TGE + 6 weeks |
| **Dependencies** | Successful IMO raise |
| **Status** | Pending |

### Funding Allocation

**Total: $70,086**

| Category | Amount | % of Milestone | Justification |
|----------|--------|---------------|---------------|
| Token Deployment | $1,500 | 2.1% | BSC deployment, testnet iterations, Slither/Mythril auditing tools |
| Tooling & Subscriptions (1.5 mo) | $897 | 1.3% | AI dev tools, infrastructure, APIs, social media, dev ops |
| Team Operations (1.5 months) | $20,000 | 28.5% | $5,000/person x 4 members — survival wage to prove viability |
| Marketing & Launch | $4,000 | 5.7% | Organic: Twitter Spaces, AMAs, micro-influencers |
| Legal & Compliance | $2,500 | 3.6% | Terms of Service, Privacy Policy, corporate structure consultation |
| Revenue Infrastructure | $1,500 | 2.1% | Payment systems, analytics dashboard, staking UI prep |
| Contingency | $5,689 | 8.1% | Gas spikes, API overages, unexpected costs |
| **Subtotal Spend** | **$36,086** | **51.5%** | |
| **Reserve** | **$34,000** | **48.5%** | Carried forward for runway safety |

**Note:** DEX liquidity is NOT in this budget. It is funded by the separate 20% raise allocation ($100,123).

### Description

**What:** Deploy $TBT token on BNB Smart Chain, establish PancakeSwap V3 liquidity pool, launch septons.xyz as a live web application, and build initial community across Twitter, Discord, and Telegram.

**Why:** This milestone creates the foundational infrastructure that all subsequent milestones build upon. Without a live token, liquid trading pair, and active community channels, no further development is meaningful. The large reserve (48.5%) is intentional — it provides runway safety while the team proves viability at minimal cost.

**How:** The token contract is a standard BEP-20 deployed via Hardhat with OpenZeppelin libraries. The liquidity pool is one-sided on PancakeSwap V3, funded entirely by the 20% raise allocation. The frontend is a Next.js application deployed on Vercel with Supabase as the database and authentication layer. Community channels are established with moderation bots and engagement frameworks.

### Completion Criteria

#### Criterion 1: $TBT Token Deployment

| Field | Detail |
|-------|--------|
| **Statement** | $TBT BEP-20 token contract is deployed and verified on BNB Smart Chain mainnet |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | 1 verified contract on BscScan |
| **Measurement Method** | BscScan contract verification status check |
| **Data Sources** | BscScan API, contract address |
| **Verification Instructions** | Navigate to the contract address on bscscan.com. Verify the "Contract" tab shows verified source code. Confirm token name is "Septons", symbol is "TBT", total supply is 1,000,000,000. |
| **Evidence Required** | BscScan contract URL, verified source code screenshot |
| **Gameability Assessment** | **Low risk.** Token deployment is a binary on-chain event. The contract either exists and is verified or it doesn't. Cannot be faked — BscScan independently verifies source code against deployed bytecode. |

#### Criterion 2: DEX Liquidity Pool Active

| Field | Detail |
|-------|--------|
| **Statement** | PancakeSwap V3 TBT/USDT or TBT/BNB liquidity pool is live with ≥$90,000 liquidity |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥$90,000 total liquidity in pool |
| **Measurement Method** | DexScreener or PancakeSwap pool page showing liquidity depth |
| **Data Sources** | DexScreener API, PancakeSwap V3 pool contract |
| **Verification Instructions** | Search "TBT" on DexScreener. Verify the BNB Chain pool shows total liquidity ≥$90,000. Cross-reference with PancakeSwap pool page. |
| **Evidence Required** | DexScreener screenshot with timestamp, pool contract address |
| **Gameability Assessment** | **Low risk.** Liquidity depth is independently verifiable on-chain. The 20% raise allocation ($100,123) funds this directly. Slight variance from $100k is expected due to pool setup mechanics. |

#### Criterion 3: Platform Live

| Field | Detail |
|-------|--------|
| **Statement** | septons.xyz is publicly accessible with wallet connection functionality |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | Live website with functional wallet connect |
| **Measurement Method** | Manual site visit, wallet connection test |
| **Data Sources** | septons.xyz, browser console |
| **Verification Instructions** | Visit septons.xyz. Verify the page loads without errors. Click "Connect Wallet" and confirm MetaMask/WalletConnect prompt appears. Complete connection and verify wallet address displays. |
| **Evidence Required** | Screenshot of live site with connected wallet, UptimeRobot dashboard showing 99%+ uptime |
| **Gameability Assessment** | **Low risk.** A website either loads and connects wallets or it doesn't. UptimeRobot provides independent third-party uptime monitoring. Manual review confirms functional wallet integration. |

#### Criterion 4: Community Channels Active

| Field | Detail |
|-------|--------|
| **Statement** | Discord server has ≥500 members, Twitter account has regular posting activity |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | ≥500 Discord members, ≥100 connected wallets |
| **Measurement Method** | Discord Server Insights, Supabase database query |
| **Data Sources** | Discord analytics, Supabase admin panel |
| **Verification Instructions** | Open Discord Server Insights and verify member count ≥500. Run Supabase query `SELECT COUNT(DISTINCT wallet_address) FROM users` to verify ≥100 connected wallets. |
| **Evidence Required** | Discord Server Insights screenshot, database query result screenshot |
| **Gameability Assessment** | **Medium risk.** Discord members can be inflated via bot accounts or paid joins. Mitigation: we report unique connected wallets (requires on-chain signature) as the primary user metric. Discord is secondary. Wallet connections require cryptographic proof and are expensive to Sybil at scale. |

### Evidence Package Requirements

All evidence for this milestone must include:

1. **On-chain data**: BscScan contract verification URL, pool contract address, LP token details
2. **Third-party monitoring**: UptimeRobot uptime report (PDF export)
3. **Database exports**: Supabase query results exported as CSV, uploaded to IPFS
4. **Screenshots**: Timestamped with URL bar visible, taken on two separate days
5. **Video walkthrough**: 3-5 minute screen recording demonstrating wallet connect, site navigation, and pool interaction

### Evidence Integrity Commitments

- All screenshots include browser URL bar and system clock
- Database exports are raw query results, not filtered or modified
- IPFS hashes are pinned via Pinata with public gateway access
- On-chain references use mainnet addresses only (no testnet substitutions)
- Third-party data sources (DexScreener, UptimeRobot) are independently queryable

### Risk Disclosures

| Risk | Probability | Impact | Mitigation | Fallback |
|------|------------|--------|------------|----------|
| BNB Chain congestion delays deployment | Low | Low | Deploy during low-activity hours, 3x gas buffer | Retry within 24h |
| PancakeSwap V3 pool setup issues | Low | Medium | Test on testnet first, follow PCS documentation | Use V2 pool as backup |
| Low initial community traction | Medium | Medium | Pre-launch community building, AMA schedule | Focus on quality over quantity |
| Wallet connect compatibility issues | Low | Low | Support MetaMask, WalletConnect, Coinbase Wallet | Add adapters as needed |

---

## Milestone 1: Multi-Platform Data Aggregation

### Basic Information

| Field | Value |
|-------|-------|
| **Milestone** | M1 |
| **Funding** | $70,086 |
| **Timeline** | Upfront completion + 6 weeks |
| **Dependencies** | Upfront milestone completed |
| **Status** | Pending |

### Funding Allocation

**Total: $70,086**

| Category | Amount | % of Milestone | Justification |
|----------|--------|---------------|---------------|
| Development (4 people x 6 weeks) | $35,000 | 49.9% | $8,750/person base compensation |
| Performance Bonus Pool | $10,000 | 14.3% | 50% if user target hit, 50% if uptime target hit |
| Tooling & Subscriptions (1.5 mo) | $897 | 1.3% | AI tools, infra, APIs, social, dev ops |
| Infrastructure Scaling | $5,223 | 7.5% | CDN, database optimization, server upgrades |
| Marketing & User Acquisition | $7,000 | 10.0% | Twitter Spaces, influencer partnerships, community events |
| Contingency | $5,086 | 7.3% | Technical issues, API overages |
| **Subtotal Spend** | **$63,086** | **90.0%** | |
| **Reserve** | **$7,000** | **10.0%** | |

### Description

**What:** Integrate 6 prediction market platforms (Polymarket, PancakeSwap Prediction, Limitless, Overtime/Thales, Azuro, SX Bet), implement the SeptonScore reputation algorithm, launch a public leaderboard, and publish API documentation.

**Why:** Septons's core value proposition is cross-platform reputation data. No other protocol aggregates trader performance across multiple prediction markets into a single score. This milestone proves the technical feasibility and data reliability of that vision. Without multi-platform data, copy trading (M2) and on-chain verification (M3) have nothing to build on.

**How:** Each platform integration uses a modular adapter pattern. AI-assisted development generates platform adapters in ~30 minutes (vs 2-3 days manually). Data is fetched via:
- **Polymarket**: Gamma API (REST, Polygon)
- **PancakeSwap**: The Graph subgraph (BSC)
- **Limitless**: REST API (Base)
- **Overtime**: REST API (Optimism)
- **Azuro**: The Graph subgraph (Polygon)
- **SX Bet**: REST API (Polygon)

The SeptonScore algorithm uses Wilson Score confidence intervals, providing statistically robust ranking that accounts for sample size. The algorithm is open-sourced on GitHub.

### Completion Criteria

#### Criterion 1: Platform Integration Count

| Field | Detail |
|-------|--------|
| **Statement** | At least 6 prediction market platforms are integrated and returning live data |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥6 platforms with successful API responses |
| **Measurement Method** | API health check endpoint returning status for each platform |
| **Data Sources** | `/api/health` endpoint, individual platform simulate endpoints |
| **Verification Instructions** | Call `GET /api/health` and verify 6+ platforms show `status: "ok"`. For each platform, call `GET /api/{platform}/simulate` and verify a valid JSON response with trader data. |
| **Evidence Required** | API health check response (JSON), individual platform API responses, UptimeRobot dashboard showing per-platform monitors |
| **Gameability Assessment** | **Low risk.** Platform integrations are verifiable by calling the APIs directly. Each endpoint returns real data from the underlying platform's public API. A reviewer can independently query Polymarket's Gamma API to confirm data matches. Fake integrations would be immediately detectable. |

#### Criterion 2: SeptonScore Algorithm Live

| Field | Detail |
|-------|--------|
| **Statement** | SeptonScore algorithm is implemented, open-source, and producing ranked leaderboard |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | ≥50 ranked traders on leaderboard with scores from ≥2 platforms each |
| **Measurement Method** | Leaderboard page review, GitHub repository inspection |
| **Data Sources** | septons.xyz/leaderboard, GitHub repository |
| **Verification Instructions** | Visit the leaderboard page. Verify ≥50 traders are listed with SeptonScores. Click into 3-5 trader profiles and confirm data from multiple platforms. Review the GitHub repository for the Wilson Score implementation. |
| **Evidence Required** | Leaderboard screenshot with ≥50 entries, GitHub link to scoring algorithm, sample trader profile showing multi-platform data |
| **Gameability Assessment** | **Medium risk.** Trader count could be inflated via Sybil wallets on the underlying platforms. Mitigation: we report traders with data from ≥2 platforms (cross-platform Sybil is significantly harder). The algorithm itself is open-source and auditable. Score calculation can be independently verified against raw platform data. |

#### Criterion 3: User Growth

| Field | Detail |
|-------|--------|
| **Statement** | Platform has ≥250 unique connected wallets |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥250 unique wallet addresses |
| **Measurement Method** | Supabase database query |
| **Data Sources** | Supabase admin panel |
| **Verification Instructions** | Run `SELECT COUNT(DISTINCT wallet_address) FROM users WHERE created_at <= [milestone_date]`. Verify result ≥250. |
| **Evidence Required** | Database query result screenshot, CSV export uploaded to IPFS |
| **Gameability Assessment** | **Medium risk.** Wallet addresses are free to create, so count can be inflated. Mitigation: wallet connection requires cryptographic signature (not free in user effort). We track active users (≥1 action after connect) as a secondary metric. At 250 wallets, Sybil cost is low but so is the target — this is a directional metric, not a revenue claim. |

#### Criterion 4: Platform Reliability

| Field | Detail |
|-------|--------|
| **Statement** | Platform maintains ≥99% uptime and API responses average <500ms |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥99% uptime, <500ms average API response |
| **Measurement Method** | UptimeRobot monitoring data, server access logs |
| **Data Sources** | UptimeRobot dashboard, application server logs |
| **Verification Instructions** | Export UptimeRobot report for the milestone period. Verify uptime ≥99%. Review server logs for average API response time <500ms (sample of 1,000 requests). |
| **Evidence Required** | UptimeRobot PDF report, server log sample (IPFS), API latency histogram |
| **Gameability Assessment** | **Low risk.** UptimeRobot is an independent third-party monitor. It cannot be manipulated without compromising UptimeRobot's infrastructure. Server logs could theoretically be fabricated, but UptimeRobot data corroborates. |

### Evidence Package Requirements

1. **API responses**: JSON output from all 6 platform endpoints (IPFS)
2. **Health dashboard**: UptimeRobot PDF export for full milestone period
3. **Leaderboard**: Timestamped screenshot + video walkthrough
4. **GitHub**: Link to public repository with SeptonScore implementation
5. **Database**: Wallet count query CSV (IPFS)
6. **Performance**: Server log sample with response times (IPFS)

### Evidence Integrity Commitments

- API responses are raw JSON, not modified
- UptimeRobot reports are exported directly from the dashboard
- Database exports include timestamps and are uploaded to IPFS within 24h of milestone submission
- GitHub repository is public and commit history is intact

### Risk Disclosures

| Risk | Probability | Impact | Mitigation | Fallback |
|------|------------|--------|------------|----------|
| Platform API deprecation | Medium | High | Modular adapter pattern; 2-3 day swap time | Replace with alternative platform |
| Rate limiting on free APIs | Medium | Low | Implement caching, respect rate limits | Upgrade to paid tiers |
| SeptonScore algorithm disputes | Low | Medium | Open-source for community review | Iterate based on feedback |
| Slow user growth | Medium | Medium | Indicative benchmarks; focus on functional delivery | Reduce target, extend timeline |

---

## Milestone 2: Copy Trading & Revenue Launch

### Basic Information

| Field | Value |
|-------|-------|
| **Milestone** | M2 |
| **Funding** | $70,086 |
| **Timeline** | M1 completion + 6 weeks |
| **Dependencies** | M1 completed (6 platforms live, SeptonScore active) |
| **Status** | Pending |

### Funding Allocation

**Total: $70,086**

| Category | Amount | % of Milestone | Justification |
|----------|--------|---------------|---------------|
| Development (4 people x 6 weeks) | $35,000 | 49.9% | Base compensation |
| Performance Bonus Pool | $10,000 | 14.3% | 33% user target, 33% revenue target, 34% trade count |
| Tooling & Subscriptions (1.5 mo) | $897 | 1.3% | AI tools, infra, APIs, social, dev ops |
| Real-Time Infrastructure | $4,223 | 6.0% | WebSocket servers, Redis upgrades, message queuing |
| Marketing & Growth | $8,000 | 11.4% | Revenue-focused user acquisition |
| Contractor Support | $2,000 | 2.9% | UI/UX designer for mobile optimization |
| Contingency | $4,086 | 5.8% | Buffer |
| **Subtotal Spend** | **$64,086** | **91.4%** | |
| **Reserve** | **$6,000** | **8.6%** | |

### Description

**What:** Build and launch simulated copy trading system where users can follow top-ranked traders and mirror their prediction market positions. Implement real-time notifications via WebSocket, mobile-optimized UI, and generate the protocol's first revenue through copy trading fees.

**Why:** This milestone transforms Septons from a passive data viewer into an active trading tool. Copy trading is the primary revenue driver (2% of volume) and the strongest product-market fit signal. First revenue proves the business model works before committing to expensive smart contract development in M3.

**How:** The copy trading system uses:
- **Follow/unfollow**: One-click wallet-to-wallet following stored in Supabase
- **Position tracking**: Simulated positions mirroring leader trades (no real funds at risk)
- **Real-time updates**: WebSocket connections via Upstash Redis pub/sub
- **Revenue**: 2% fee on simulated copy trade volume (paid in $TBT)
- **Mobile**: Responsive design validated by Lighthouse score ≥75

### Completion Criteria

#### Criterion 1: Copy Trading System Functional

| Field | Detail |
|-------|--------|
| **Statement** | Users can follow traders and execute simulated copy trades with P&L tracking |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | ≥500 simulated copy trades recorded in the system |
| **Measurement Method** | Database query for copy trade records |
| **Data Sources** | Supabase trades table |
| **Verification Instructions** | Run `SELECT COUNT(*) FROM copy_trades WHERE created_at <= [milestone_date]`. Verify ≥500. Manually test: follow a trader, verify position mirrors, check P&L calculation. |
| **Evidence Required** | Video demo (3-5 min) showing follow → copy → P&L flow, database export of trades (CSV, IPFS), trade count query result |
| **Gameability Assessment** | **Medium risk.** Trade count can be inflated by the team creating trades. Mitigation: trades are tied to unique wallet addresses (Sybil cost). We also report unique traders followed and unique followers as secondary metrics. Video demo shows real functionality, not just database entries. |

#### Criterion 2: Revenue Generation

| Field | Detail |
|-------|--------|
| **Statement** | Protocol generates ≥$500/month in copy trading fee revenue |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | ≥$500 monthly revenue |
| **Measurement Method** | Revenue dashboard with transaction-level detail |
| **Data Sources** | Analytics dashboard, transaction logs |
| **Verification Instructions** | Review revenue dashboard showing fee collection. Verify individual transactions sum to ≥$500/month. Cross-reference with copy trade volume ($25k x 2% = $500). |
| **Evidence Required** | Revenue dashboard screenshot, transaction log CSV (IPFS), volume reconciliation spreadsheet |
| **Gameability Assessment** | **Medium-High risk.** Revenue from simulated trading could be inflated by wash trading. Mitigation: revenue is from simulated copy trading fees, not real asset transfers. We disclose this clearly — the metric validates user engagement with the copy trading feature, not real money flow. Real on-chain revenue begins in M3. |

#### Criterion 3: User Growth

| Field | Detail |
|-------|--------|
| **Statement** | Platform has ≥500 unique connected wallets |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥500 unique wallet addresses |
| **Measurement Method** | Supabase database query |
| **Data Sources** | Supabase admin panel |
| **Verification Instructions** | Run `SELECT COUNT(DISTINCT wallet_address) FROM users WHERE created_at <= [milestone_date]`. Verify result ≥500. |
| **Evidence Required** | Database query result, CSV export (IPFS) |
| **Gameability Assessment** | **Medium risk.** Same as M1 — wallet addresses are cheap to create. Target remains directional. Active user count (≥3 actions) reported as secondary metric. |

#### Criterion 4: Mobile Optimization

| Field | Detail |
|-------|--------|
| **Statement** | Mobile Lighthouse performance score ≥75 |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | Lighthouse mobile score ≥75 |
| **Measurement Method** | Google Lighthouse audit |
| **Data Sources** | Lighthouse CLI or Chrome DevTools |
| **Verification Instructions** | Run Lighthouse audit on septons.xyz in mobile mode. Verify overall performance score ≥75. |
| **Evidence Required** | Lighthouse HTML report (IPFS) |
| **Gameability Assessment** | **Low risk.** Lighthouse is a Google tool that runs standardized tests. Results are reproducible by any reviewer running the same audit. Cannot be faked without modifying the Lighthouse tool itself. |

#### Criterion 5: Real-Time Infrastructure

| Field | Detail |
|-------|--------|
| **Statement** | WebSocket notifications deliver trade updates in <100ms latency |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | <100ms average WebSocket message latency |
| **Measurement Method** | Server-side latency logging |
| **Data Sources** | Application server logs, Redis pub/sub metrics |
| **Verification Instructions** | Review server logs for WebSocket message send timestamps. Calculate average latency from message publish to client delivery for a sample of 100 messages. |
| **Evidence Required** | Server log sample with timestamps (IPFS), latency distribution chart |
| **Gameability Assessment** | **Low risk.** Latency is a measurable technical metric. Server logs show real timestamps. A reviewer can connect to the WebSocket and measure latency independently. |

### Evidence Package Requirements

1. **Video demo**: 3-5 minute recording showing complete copy trading flow
2. **Database exports**: Copy trades CSV, user count query (IPFS)
3. **Revenue data**: Transaction log with fee calculations (IPFS)
4. **P&L reconciliation**: Spreadsheet showing trade-level P&L accuracy
5. **Lighthouse report**: HTML export (IPFS)
6. **WebSocket logs**: Latency sample with timestamps (IPFS)

### Evidence Integrity Commitments

- Video demos are uncut screen recordings with system clock visible
- Revenue figures are reconcilable to individual transactions
- Lighthouse reports are generated from public URL, not localhost
- All CSVs uploaded to IPFS within 24h of milestone submission

### Risk Disclosures

| Risk | Probability | Impact | Mitigation | Fallback |
|------|------------|--------|------------|----------|
| Low copy trading adoption | Medium | High | Focus on top 10 traders for marketing | Extend M2 by 2 weeks |
| WebSocket scaling issues | Low | Medium | Redis pub/sub handles 10k+ connections | Fall back to polling |
| Revenue target miss | Medium | Medium | Target is indicative benchmark | Report actual revenue transparently |
| Mobile performance issues | Low | Low | Server-side rendering, image optimization | Iterate on Lighthouse feedback |

---

## Milestone 3: Mainnet Contracts & Revenue Proof

### Basic Information

| Field | Value |
|-------|-------|
| **Milestone** | M3 |
| **Funding** | $70,086 |
| **Timeline** | M2 completion + 7 weeks (includes audit) |
| **Dependencies** | M2 completed (copy trading live, revenue model validated) |
| **Status** | Pending |

### Funding Allocation

**Total: $70,086**

| Category | Amount | % of Milestone | Justification |
|----------|--------|---------------|---------------|
| Development (4 people x 7 weeks) | $20,000 | 28.5% | Lower rate during audit-heavy period |
| Security Audit (External) | $28,000 | 39.9% | Professional audit by Hacken, HashEx, or equivalent |
| Performance Bonus Pool | $6,000 | 8.6% | 33% user growth, 33% revenue, 33% TVL |
| Tooling & Subscriptions (1.75 mo) | $1,047 | 1.5% | AI tools, infra, APIs, social, dev ops |
| Deployment & Testing | $2,000 | 2.9% | Mainnet gas, integration testing |
| Marketing & Trust | $3,000 | 4.3% | Audit announcement, security transparency campaign |
| Contingency | $4,179 | 6.0% | Audit remediation, unexpected costs |
| **Subtotal Spend** | **$64,086** | **91.4%** | |
| **Reserve** | **$6,000** | **8.6%** | |

### Description

**What:** Deploy 4 audited smart contracts to BNB Smart Chain mainnet: Staking Contract (multi-tier: 30/60/90/180 days), SeptonScore Registry (on-chain verification), Revenue Sharing Contract (fee distribution), and Copy Trade Executor (automated replication). Complete professional security audit with 0 critical findings.

**Why:** This milestone transitions Septons from an off-chain application to a verifiable on-chain protocol. Smart contracts enable trustless staking, on-chain reputation verification, and automated revenue distribution. The security audit is essential for investor confidence and user fund safety. This is the most expensive milestone due to the audit cost ($28k), which is non-negotiable for a protocol handling user funds.

**How:** Smart contracts are developed in Solidity using Hardhat with OpenZeppelin libraries. The test suite covers ≥95% of contract code. The audit is performed by a mid-tier security firm (Hacken, HashEx, or equivalent) with a typical 3-4 week timeline. All contracts include emergency pause functionality controlled by a multi-sig wallet. Deployment follows a testnet → staging → mainnet pipeline with progressive testing at each stage.

### Completion Criteria

#### Criterion 1: Smart Contract Deployment

| Field | Detail |
|-------|--------|
| **Statement** | 4 smart contracts deployed and verified on BNB Smart Chain mainnet |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | 4 verified contracts on BscScan |
| **Measurement Method** | BscScan contract verification status |
| **Data Sources** | BscScan API |
| **Verification Instructions** | For each contract address, navigate to BscScan. Verify the "Contract" tab shows "Verified" status. Confirm contract names match: Staking, SeptonScoreRegistry, RevenueSharing, CopyTradeExecutor. |
| **Evidence Required** | 4 BscScan URLs with verified source code, deployment transaction hashes |
| **Gameability Assessment** | **Low risk.** On-chain deployment is a binary verifiable event. BscScan independently verifies source code. Contract functionality can be tested by any reviewer calling contract methods. |

#### Criterion 2: Security Audit Completed

| Field | Detail |
|-------|--------|
| **Statement** | Professional security audit completed with 0 critical findings, all high/medium resolved |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | Audit report with 0 critical, 0 unresolved high/medium findings |
| **Measurement Method** | Audit report review |
| **Data Sources** | Audit firm's published report |
| **Verification Instructions** | Review the audit PDF. Verify it is from a recognized audit firm. Check the findings summary for 0 critical issues. Verify all high/medium findings show "Resolved" status with fix references. |
| **Evidence Required** | Full audit report PDF (IPFS), audit firm's public announcement or listing |
| **Gameability Assessment** | **Low risk.** The audit is performed by an independent third party. The firm's reputation depends on honest reporting. The report is published publicly on IPFS and can be verified with the audit firm directly. A fabricated audit would be career-ending for any auditor. |

#### Criterion 3: TVL Growth

| Field | Detail |
|-------|--------|
| **Statement** | Total Value Locked in staking contracts reaches ≥$15,000 |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥$15,000 TVL |
| **Measurement Method** | On-chain balance query or DeFiLlama listing |
| **Data Sources** | BscScan token balance, DeFiLlama, DexScreener |
| **Verification Instructions** | Query the staking contract's token balance on BscScan. Multiply by current $TBT price. Verify total ≥$15,000. Cross-reference with DeFiLlama if listed. |
| **Evidence Required** | BscScan staking contract balance screenshot, price reference, calculation, DeFiLlama screenshot if available |
| **Gameability Assessment** | **Medium risk.** TVL can be inflated by the team depositing their own tokens. Mitigation: TVL is measured in USD value (requires real market price). Team tokens are locked in vesting — any team deposits would need to come from purchased tokens or earned tokens. We disclose the top 5 staking addresses for transparency. |

#### Criterion 4: Revenue Scaling

| Field | Detail |
|-------|--------|
| **Statement** | Monthly protocol revenue reaches ≥$2,000 across copy trading and staking fees |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | ≥$2,000/month total revenue |
| **Measurement Method** | Revenue dashboard with on-chain transaction references |
| **Data Sources** | Revenue dashboard, on-chain transaction hashes, analytics |
| **Verification Instructions** | Review revenue dashboard showing ≥$2,000/month. Verify fee transactions on-chain. Cross-reference copy trade volume with 2% fee rate. Verify staking reward distribution transactions. |
| **Evidence Required** | Revenue dashboard screenshot, on-chain transaction hashes for fee collection, monthly revenue CSV (IPFS) |
| **Gameability Assessment** | **Medium risk.** Revenue from copy trading could be inflated via wash trading. Mitigation: on-chain transactions are public and independently verifiable. Fee collection addresses are disclosed. Revenue is from multiple streams (copy trading + staking), making coordinated inflation harder. We report unique paying users alongside revenue. |

#### Criterion 5: User Growth

| Field | Detail |
|-------|--------|
| **Statement** | Platform has ≥1,000 unique connected wallets |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥1,000 unique wallet addresses |
| **Measurement Method** | Supabase database query |
| **Data Sources** | Supabase admin panel |
| **Verification Instructions** | Run `SELECT COUNT(DISTINCT wallet_address) FROM users WHERE created_at <= [milestone_date]`. Verify ≥1,000. |
| **Evidence Required** | Database query result, CSV export (IPFS) |
| **Gameability Assessment** | **Medium risk.** Same Sybil concerns as previous milestones. At 1,000 wallets, we also report wallets with ≥1 on-chain transaction (staking or copy trading) as a higher-quality metric. |

### Evidence Package Requirements

1. **On-chain**: 4 BscScan verified contract URLs, deployment tx hashes, staking contract balance
2. **Security**: Full audit report PDF (IPFS), audit firm confirmation
3. **Revenue**: Revenue dashboard, on-chain fee transaction hashes, monthly CSV (IPFS)
4. **TVL**: DeFiLlama/DexScreener screenshot, staking contract balance query
5. **Database**: User count CSV (IPFS)
6. **Multi-sig**: Multi-sig wallet address and signer confirmation

### Evidence Integrity Commitments

- Smart contract source code matches audit report scope exactly
- Audit report is the final version, not a draft
- On-chain data is from mainnet only
- Revenue figures are reconcilable to individual on-chain transactions
- TVL calculation methodology is disclosed (token balance × price source)

### Risk Disclosures

| Risk | Probability | Impact | Mitigation | Fallback |
|------|------------|--------|------------|----------|
| Audit delays | Medium | Medium | Engage auditor during M2 development | Backup auditor identified |
| Critical audit findings | Low | High | Thorough testing before submission | Remediate and re-audit (contingency budget) |
| Low staking adoption | Medium | Medium | Competitive APY from fee distribution | TVL target is indicative benchmark |
| Smart contract vulnerability post-deploy | Low | Critical | Emergency pause, multi-sig governance | Pause, fix, redeploy |
| BNB Chain gas cost spikes | Low | Low | 3x gas buffer in deployment budget | Deploy during off-peak |

---

## Milestone 4: Ecosystem Scale & Path to Profitability

### Basic Information

| Field | Value |
|-------|-------|
| **Milestone** | M4 |
| **Funding** | $70,086 |
| **Timeline** | M3 completion + 6 weeks |
| **Dependencies** | M3 completed (contracts live, audit passed, revenue proven) |
| **Status** | Pending |

### Funding Allocation

**Total: $70,086**

| Category | Amount | % of Milestone | Justification |
|----------|--------|---------------|---------------|
| Development (4 people x 6 weeks) | $32,000 | 45.7% | DAO + 3 new platform integrations + public API |
| Performance Bonus Pool | $10,000 | 14.3% | 40% revenue target, 30% user growth, 30% TVL |
| Tooling & Subscriptions (1.5 mo) | $897 | 1.3% | AI tools, infra, APIs, social, dev ops |
| Platform Integrations (3 new) | $5,000 | 7.1% | Thales, Hedgehog, Drift — API development and testing |
| Marketing & Partnerships | $8,000 | 11.4% | Growth: influencers, co-marketing, community events |
| API Infrastructure | $1,223 | 1.7% | Rate limiting, documentation, dedicated endpoints |
| DAO Tooling | $2,000 | 2.9% | Snapshot/Tally setup, governance UI |
| Contingency | $3,086 | 4.4% | Buffer |
| **Subtotal Spend** | **$62,086** | **88.6%** | |
| **Reserve** | **$8,000** | **11.4%** | |

### Description

**What:** Expand to 9 total platforms (adding Thales, Hedgehog, Drift), launch public API at api.septons.xyz with OpenAPI 3.0 documentation and tiered access, implement DAO governance with first community vote, and achieve $5,500/month revenue across 4 streams.

**Why:** This milestone validates product-market fit at scale and establishes the path to self-sustaining revenue. With 4 active revenue streams (copy trading, staking, API access, premium analytics), Septons demonstrates it can operate independently of IMO funding. DAO governance begins the decentralization transition, aligning with the protocol's long-term vision.

**How:**
- **New platforms**: Same modular adapter pattern as M1, leveraging AI-assisted development for rapid integration
- **Public API**: Next.js API routes with rate limiting (Upstash), OpenAPI 3.0 spec generated via Swagger, tiered access gated by $TBT staking amount
- **DAO**: Snapshot for off-chain voting (gasless), Tally for on-chain execution if needed, governance parameters include fee rates, staking tiers, and treasury allocation
- **Revenue streams**: Copy trading fees (2% volume), staking distributions, API access tiers (staking-gated), premium analytics subscriptions

### Completion Criteria

#### Criterion 1: Platform Expansion

| Field | Detail |
|-------|--------|
| **Statement** | At least 9 prediction market platforms are integrated and returning live data |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥9 platforms with successful API responses |
| **Measurement Method** | API health check endpoint |
| **Data Sources** | `/api/health` endpoint |
| **Verification Instructions** | Call `GET /api/health` and verify 9+ platforms show `status: "ok"`. Test 3 new platforms individually. |
| **Evidence Required** | API health check JSON response, individual API responses for 3 new platforms |
| **Gameability Assessment** | **Low risk.** Same as M1 — platform integrations are independently verifiable by calling the APIs. |

#### Criterion 2: Revenue Target

| Field | Detail |
|-------|--------|
| **Statement** | Monthly protocol revenue reaches ≥$5,500 across 4 revenue streams |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | ≥$5,500/month total revenue from ≥4 distinct streams |
| **Measurement Method** | Revenue dashboard with per-stream breakdown |
| **Data Sources** | Revenue dashboard, on-chain transactions, API analytics, subscription records |
| **Verification Instructions** | Review revenue dashboard showing per-stream breakdown. Verify each stream independently: (1) copy trading fees via on-chain tx, (2) staking distribution via contract events, (3) API access via staking gate verification, (4) premium analytics via payment records. Total ≥$5,500/month. |
| **Evidence Required** | Revenue dashboard with 4-stream breakdown, on-chain transaction references per stream, monthly revenue CSV (IPFS) |
| **Gameability Assessment** | **Medium risk.** Revenue across 4 streams is harder to fake than a single stream. On-chain streams (copy trading, staking) are publicly verifiable. API access requires real staking (real capital). Premium analytics subscriptions can be verified via payment processor records. We disclose unique paying users per stream. |

#### Criterion 3: Public API Launch

| Field | Detail |
|-------|--------|
| **Statement** | Public API at api.septons.xyz is live with documentation and ≥20 external developers |
| **Type** | ☐ Programmatic ☑ Manual Review |
| **Target** | Live API, OpenAPI 3.0 docs, ≥20 registered API users |
| **Measurement Method** | API analytics, Swagger UI review |
| **Data Sources** | API gateway logs, developer registration database |
| **Verification Instructions** | Visit api.septons.xyz/docs and verify Swagger UI loads with endpoint documentation. Verify API key registration flow works. Review API analytics for ≥20 unique API keys with ≥1 successful request each. |
| **Evidence Required** | Swagger UI screenshot, API analytics showing unique keys, sample API response |
| **Gameability Assessment** | **Medium risk.** API key count can be inflated by creating keys without real usage. Mitigation: we report keys with ≥10 requests (active developers) as the primary metric. API analytics show request patterns that distinguish real usage from token creation. |

#### Criterion 4: DAO Governance

| Field | Detail |
|-------|--------|
| **Statement** | First DAO governance vote executed with ≥30 participating wallets |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥1 completed vote, ≥30 unique voting wallets |
| **Measurement Method** | Snapshot/Tally vote results |
| **Data Sources** | Snapshot.org or Tally.xyz |
| **Verification Instructions** | Navigate to the Septons space on Snapshot. Verify ≥1 completed proposal. Check voter count ≥30. Verify votes are from unique wallets with $TBT balance. |
| **Evidence Required** | Snapshot proposal URL, voter list with wallet addresses, vote result screenshot |
| **Gameability Assessment** | **Medium risk.** Snapshot votes can be Sybiled with multiple wallets holding small $TBT amounts. Mitigation: Snapshot supports token-weighted voting — total voting power matters more than voter count. We disclose both voter count and total voting power. 30 voters is a low bar, indicating early governance, not mass participation. |

#### Criterion 5: User Growth and TVL

| Field | Detail |
|-------|--------|
| **Statement** | Platform has ≥2,000 unique connected wallets and ≥$50,000 TVL |
| **Type** | ☑ Programmatic ☐ Manual Review |
| **Target** | ≥2,000 wallets, ≥$50,000 TVL |
| **Measurement Method** | Database query, on-chain balance query |
| **Data Sources** | Supabase, BscScan, DeFiLlama |
| **Verification Instructions** | Run wallet count query (≥2,000). Query staking contract balance on BscScan and calculate USD value (≥$50,000). |
| **Evidence Required** | Database query CSV (IPFS), staking contract balance screenshot, TVL calculation with price source |
| **Gameability Assessment** | **Medium risk.** TVL can be inflated by team/insider deposits. Mitigation: team tokens are vesting-locked. We disclose top 10 staking addresses and their percentage of total TVL. If >50% of TVL comes from <5 addresses, we flag this transparently. |

### Evidence Package Requirements

1. **API health**: 9-platform health check JSON response
2. **Revenue**: Per-stream revenue breakdown with on-chain references (IPFS)
3. **Public API**: Swagger UI documentation, API analytics dashboard, developer count
4. **DAO**: Snapshot proposal URL, voter list, vote results
5. **On-chain**: Staking contract balance, TVL calculation
6. **Database**: Wallet count CSV (IPFS)
7. **Community**: Discord Server Insights screenshot

### Evidence Integrity Commitments

- Revenue figures are independently verifiable on-chain for copy trading and staking streams
- API analytics are from production gateway logs, not test environments
- DAO votes are on public Snapshot/Tally infrastructure
- TVL top-holder list is disclosed for transparency
- All evidence uploaded to IPFS within 24h of submission

### Risk Disclosures

| Risk | Probability | Impact | Mitigation | Fallback |
|------|------------|--------|------------|----------|
| Revenue target miss | Medium | High | 4 diversified streams reduce single-point failure | Report actual revenue, adjust targets |
| Low API adoption | Medium | Medium | Developer outreach, hackathon sponsorships | Focus on internal API usage first |
| DAO voter apathy | Medium | Low | Incentivized first vote, clear governance topics | Lower voter threshold |
| New platform APIs unavailable | Low | Low | 3 backup platforms identified | Integrate alternatives |
| $TBT price decline affects TVL | Medium | Medium | TVL measured at time of submission | Report both token count and USD value |

---

## Financial Projections

### Path to Profitability

| Month | Revenue | Monthly Burn | Net | Cumulative |
|-------|---------|-------------|-----|-----------|
| Month 1-2 (Upfront) | $0 | $12,000 | -$12,000 | -$24,000 |
| Month 3 (M1) | $0 | $12,000 | -$12,000 | -$36,000 |
| Month 4-5 (M2) | $500 | $12,000 | -$11,500 | -$59,000 |
| Month 5-6 (M3) | $2,000 | $12,000 | -$10,000 | -$79,000 |
| Month 7 (M4) | $5,500 | $12,000 | -$6,500 | -$85,500 |
| Month 8 | $10,000 | $12,000 | -$2,000 | -$87,500 |
| Month 10 | $15,000 | $12,000 | +$3,000 | -$81,500 |
| Month 12 | $25,000 | $12,000 | +$13,000 | -$55,500 |

**Break-even: Month 7-8** at $12,000/month burn rate.

### Revenue Streams at Scale (Month 12)

| Stream | Monthly Revenue | % of Total |
|--------|----------------|-----------|
| Copy Trading Fees (2% of $500k volume) | $10,000 | 40% |
| Staking Reward Distribution | $5,000 | 20% |
| API Access Tiers | $5,000 | 20% |
| Premium Analytics | $5,000 | 20% |
| **Total** | **$25,000** | **100%** |

### Token Value Accrual

Revenue creates $TBT demand through:
1. **Staking**: Users must hold and stake $TBT to earn fee distributions
2. **API access**: Premium API tiers require $TBT stake (10,000-50,000 $TBT)
3. **Copy trading**: Fees collected in $TBT, creating buy pressure
4. **Governance**: Voting power proportional to $TBT holdings

---

## Disclaimers

### General

- All user growth targets (wallet counts, community members) are **indicative benchmarks**, not guaranteed outcomes. The primary evaluation criterion is functional delivery of working features.
- Revenue projections are based on market assumptions that may not materialize. Actual revenue depends on user adoption, market conditions, and competitive dynamics.
- The prediction market industry is evolving rapidly. Platform APIs may change, new regulations may apply, and market conditions may shift significantly during the milestone timeline.

### Financial

- The per-milestone budget of $70,086 reflects the actual amount available after the 20% liquidity allocation and 10% Seedify platform fee. This is 70% of the total raise.
- Team compensation includes performance bonuses contingent on milestone targets. If targets are not met, team compensation is limited to base pay.
- The 16% cumulative reserve ($57,587) provides 3-4 months of extended runway at reduced burn if needed.

### Technical

- Smart contract security is addressed through professional audit, but no audit guarantees zero vulnerabilities. Emergency pause functionality and multi-sig governance provide additional safety layers.
- AI-assisted development ("vibe coding") accelerates development speed but introduces unique risks around code quality and technical debt. All AI-generated code is reviewed by human developers.
- Platform integrations depend on third-party APIs that may deprecate, rate-limit, or change without notice.

### Token

- $TBT token value is not guaranteed. The token's utility is tied to protocol usage (staking, API access, governance, fee distribution).
- Team tokens (12% of supply) are subject to a 6-month cliff and 30-month linear vesting schedule to align long-term incentives.
- Bonding curve participants have tokens that vest over 4 months (20% TGE + 20% monthly), creating sell pressure that may impact price.

---

## IPFS Evidence Storage Structure

All milestone evidence is uploaded to IPFS via Pinata and organized as follows:

```
/septons-imo-evidence/
├── upfront/
│   ├── contract-deployment-tx.json
│   ├── bscscan-verification-screenshots/
│   ├── dexscreener-liquidity-screenshot.png
│   ├── uptimerobot-report.pdf
│   ├── supabase-wallet-count.csv
│   ├── platform-walkthrough-video.mp4
│   └── manifest.json (CID index)
├── milestone-1/
│   ├── api-health-check-responses.json
│   ├── platform-api-responses/
│   │   ├── polymarket.json
│   │   ├── pancakeswap.json
│   │   ├── limitless.json
│   │   ├── overtime.json
│   │   ├── azuro.json
│   │   └── sxbet.json
│   ├── leaderboard-screenshot.png
│   ├── septonscore-github-link.txt
│   ├── uptimerobot-report.pdf
│   ├── server-latency-logs.json
│   ├── supabase-wallet-count.csv
│   └── manifest.json
├── milestone-2/
│   ├── copy-trading-demo-video.mp4
│   ├── copy-trades-export.csv
│   ├── revenue-dashboard-screenshot.png
│   ├── revenue-transactions.csv
│   ├── pnl-reconciliation.xlsx
│   ├── lighthouse-report.html
│   ├── websocket-latency-logs.json
│   ├── supabase-wallet-count.csv
│   └── manifest.json
├── milestone-3/
│   ├── smart-contracts/
│   │   ├── staking-bscscan-url.txt
│   │   ├── septonscore-registry-bscscan-url.txt
│   │   ├── revenue-sharing-bscscan-url.txt
│   │   ├── copy-trade-executor-bscscan-url.txt
│   │   └── deployment-tx-hashes.json
│   ├── security-audit-report.pdf
│   ├── tvl-screenshot.png
│   ├── tvl-calculation.json
│   ├── revenue-dashboard-screenshot.png
│   ├── revenue-transactions.csv
│   ├── supabase-wallet-count.csv
│   └── manifest.json
├── milestone-4/
│   ├── api-health-check-9-platforms.json
│   ├── revenue-breakdown-4-streams.csv
│   ├── swagger-ui-screenshot.png
│   ├── api-analytics-dashboard.png
│   ├── snapshot-vote-url.txt
│   ├── snapshot-voter-list.csv
│   ├── staking-tvl-screenshot.png
│   ├── tvl-top-holders.csv
│   ├── supabase-wallet-count.csv
│   ├── discord-server-insights.png
│   └── manifest.json
└── README.md (evidence index with all CIDs)
```

Each `manifest.json` contains:
- IPFS CID for every file in the milestone folder
- Timestamp of upload
- SHA-256 hash of each file for integrity verification
- Pinata pin status

---

## Team

| Name | Role | Commitment | Responsibilities |
|------|------|------------|-----------------|
| Onatola Timilehin Faruq | CEO / Founder | Full-time (40 hrs/week) | Architecture, smart contracts, AI-assisted development, strategy |
| Fagbenro Mustapha | Marketing | Full-time (40 hrs/week) | Content, social media, partnerships, growth |
| Opabode Mujeeb | Frontend/Design Engineer | Full-time (40 hrs/week) | UI/UX, frontend development, mobile optimization |
| Adegoroye Promise | Community Lead | Full-time (40 hrs/week) | Discord, Telegram, community events, support |

### Existing Testnet Deployments

The following contracts are already deployed on BNB Testnet, demonstrating technical capability:

| Contract | Address |
|----------|---------|
| SeptonsCore | `0x1aF9B68D3d1cF3e1A27ea33e44afb839a14012b6` |
| ReputationNFT | `0xa79805FAf84BCFb296b6C0fbA2BB222fDc319460` |
| ScoreCalculator | `0x7f0A9634E531Bfbc5496108Fd4823571849B1B5d` |
| PlatformRegistry | `0x7Da9A2bd1502400bBc79Da05D87Bf825b10177e8` |
| CopyTradingVault | `0xf660ae86f4A2EE85CF16d7D8E40F3a34045Ce7B9` |

---

## Contact

- **CEO/Founder:** Onatola Timilehin Faruq (onatolafaruq@gmail.com)
- **Website:** https://septons.xyz
- **Twitter:** @Septons
- **Discord:** discord.gg/septons
- **GitHub:** github.com/septons

---

*Prepared for Seedify IMO submission — 2026-01-28*
