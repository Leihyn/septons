# Septons - IMO Milestones v7.0

**Document Version:** 7.0 - RECALIBRATED TO TOKENOMICS REALITY
**Last Updated:** 2026-01-27
**Based on:** v6.0 (Outcome-Driven) + V4 Hybrid Budget (Recalibrated)
**Per-Milestone Budget:** $70,086 (actual, after 20% liquidity + 10% Seedify fee)
**Total Operations:** $350,431 (70% of $500,615 raise)

---

## EXECUTIVE SUMMARY

Septons is a cross-platform prediction market reputation protocol built with AI-assisted development ("vibe coding"). This document presents the milestone plan calibrated to the **actual funds available** after Seedify's fee structure.

### Budget Reality

| Item | IMO v6.0 Stated | Actual (Tokenomics) |
|------|-----------------|---------------------|
| Total Raise (Hard Cap) | $500,000 | $500,615 |
| Liquidity Allocation (20%) | Included in budget | $100,123 (separate) |
| Seedify Platform Fee (10%) | Not accounted | $50,062 (deducted) |
| **Operations Budget** | **$500,000** | **$350,431** |
| **Per Milestone (5 equal)** | **$100,000** | **$70,086** |

### What Changed from v6.0

- All milestone budgets reduced from $100,000 to $70,086 (-30%)
- Team size corrected from 3 to 4 members (per IMO KYC)
- DEX liquidity removed from upfront budget (covered by 20% raise allocation)
- Performance bonuses preserved but scaled proportionally
- Revenue model and targets unchanged
- Reserve of $57,587 (16%) maintained across all milestones

### The Vibe Coding Edge

- 80% of codebase written with Claude Code AI assistance
- 12 platform integrations built in 6 weeks (normally 3-5 months)
- 4-person team delivers 6-8 person output
- Deploy-Test-Iterate cycle: 2 days vs 4-5 weeks

---

## TOOLING & SUBSCRIPTIONS — FULL PRICING ANALYSIS

All milestones require paid tools. Below is every tool with its full pricing tiers, our selected plan, and what scaling up would cost.

---

### 1. AI Development Tools

#### Claude (Anthropic) — 2 seats on Max

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | Limited messages | Not viable for development |
| Pro | $20/mo | Extended usage, all models | Good for non-engineering roles |
| **Max (SELECTED)** | **$100/mo** | **5x Pro usage, extended context** | **Primary vibe coding tool** |
| Max (higher tier) | $200/mo | 20x Pro usage | If $100 tier hits limits |

**Our cost: 2 x $100 = $200/mo**
Scale-up path: If heavy coding hits limits, upgrade 1 seat to $200 tier = $300/mo (+$100)

#### Google Gemini — 2 seats on Advanced

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | Limited Gemini access | Basic queries only |
| **Gemini Advanced (SELECTED)** | **$20/mo** | **Gemini Ultra, 1M context, Google One 2TB** | **Research, code review, docs** |

**Our cost: 2 x $20 = $40/mo**
No higher tier needed. $20 plan includes full Gemini Ultra access.

#### Cursor — 1 seat on Pro

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Hobby | $0 | 50 premium requests/mo, 500 free model requests | Too limited |
| **Pro (SELECTED)** | **$20/mo** | **$20 credit pool, unlimited tab completions** | **AI-native IDE** |
| Pro+ | $60/mo | 3x usage of all models | If Pro pool depletes frequently |
| Ultra | $200/mo | 20x usage, priority features | Overkill for 1 user |
| Teams | $40/user/mo | Centralized billing, admin | If team adopts Cursor |

**Our cost: 1 x $20 = $20/mo**
Scale-up path: Upgrade to Pro+ at $60/mo if credit pool runs out mid-sprint (+$40)

#### GitHub Copilot — 2 seats

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | 2,000 completions/mo, 50 chat messages/mo | May be enough early on |
| **Individual (SELECTED)** | **$10/mo** | **Unlimited completions, unlimited chat** | **Autocomplete + boilerplate** |
| Business | $19/mo/user | Org policies, audit logs, IP indemnity | For larger teams |
| Enterprise | $39/mo/user | Custom models, fine-tuning | Not needed |

**Our cost: 2 x $10 = $20/mo**
Scale-up path: Add 2 more seats = $40/mo (+$20). Or switch to Business at $19/user = $76/mo for 4 users.

#### AI Tools Summary

| Config | Monthly Cost |
|--------|-------------|
| **Current (selected)** | **$280/mo** |
| Scaled (Max $200 + Pro+ Cursor + 4x Copilot) | $420/mo |
| Maximum (all highest tiers) | $560/mo |

---

### 2. Infrastructure & Hosting

#### Vercel — Frontend Hosting

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Hobby | $0 | Personal/non-commercial only | **Violates ToS for revenue-generating app** |
| **Pro (SELECTED)** | **$20/mo per member** | **$20 credit + $150 data transfer included** | **Required for commercial use** |
| Enterprise | ~$2,000/mo+ | Custom SLAs, SAML SSO | Not needed |

**Our cost: $20/mo** (1 deployer seat; others as free Viewer seats)
Scale-up path: Add deploy seats at $20/mo each. Usage overages billed against $200 default spend cap.
At 2,000+ users (M4): expect $40-60/mo with usage overages.

#### Supabase — Database & Auth

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | 500MB DB, 50k MAUs, pauses after 7 days inactive | **Not for production** |
| **Pro (SELECTED)** | **$25/mo + usage** | **8GB DB, 100k MAUs, no pause** | **Production-ready** |
| Team | $599/mo | SOC2, SSO, longer backups, SLAs | If compliance needed |
| Enterprise | Custom | Dedicated support, HIPAA | Not needed |

**Our cost: $25/mo base** (realistically $35-75/mo with usage)
Scale-up path:
- Upfront-M1 (100-250 users): ~$35/mo
- M2-M3 (500-1,000 users): ~$50-75/mo (more DB storage, egress)
- M4 (2,000 users): ~$75-100/mo
- Extra DB storage: $0.125/GB beyond 8GB
- Extra MAUs: $0.00325 per MAU beyond 100k (won't hit this early)

#### Upstash Redis — Real-time & Caching

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | 256MB, 500k commands/mo | Fine for Upfront/M1 |
| Pay-as-you-go | $0.20/100k requests | 100GB max, 200GB bandwidth free | Scales with usage |
| **Fixed 250MB (SELECTED)** | **$10/mo** | **No per-command billing** | **Predictable cost** |
| Fixed 1GB | $25/mo | Higher throughput | If cache grows |
| Fixed 5GB | $100/mo | 10k req/sec | High-scale |

**Our cost: $10/mo**
Scale-up path: Start free (Upfront/M1), upgrade to $10 fixed at M2, $25 at M4 if WebSocket state grows.

#### UptimeRobot — Monitoring

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | 50 monitors, 5-min intervals | Acceptable but slow |
| **Pro (SELECTED)** | **$7/mo** | **50 monitors, 1-min intervals, status page** | **Required for SLA proof** |
| Business | $19/mo | Multiple status pages, team members | If needed |
| Enterprise | $39/mo | Advanced API, phone alerts | Not needed |

**Our cost: $7/mo**
No scale-up needed. Pro tier is sufficient through M4.

#### Domain

| Item | Price | Notes |
|------|-------|-------|
| septons.xyz renewal | ~$35/year ($3/mo) | Annual payment |

#### Infrastructure Summary

| Config | Monthly Cost |
|--------|-------------|
| **Current (Upfront-M1)** | **$65/mo** |
| Growing (M2-M3, Supabase usage up) | $90-120/mo |
| Scaled (M4, 2,000 users) | $130-170/mo |

---

### 3. API Subscriptions & Data Feeds

#### The Odds API — Prediction Market Data

| Plan | Price | Requests/mo | Notes |
|------|-------|-------------|-------|
| Free | $0 | 500 | Testing only |
| Rookie | $20/mo | 20,000 | May work for Upfront |
| Champion | $49/mo | 90,000 | Comfortable for M1-M2 |
| **Superstar (SELECTED)** | **$99/mo** | **4,500,000** | **Required at scale (6+ platforms polling)** |
| Legend | $199/mo | 12,000,000 | If 9 platforms at high frequency |

**Our cost: $99/mo** (Superstar)
Scale-up path:
- Upfront: Start at Rookie $20/mo (low traffic)
- M1: Upgrade to Champion $49/mo (6 platforms)
- M2-M4: Superstar $99/mo (high frequency polling)
- If 9 platforms at M4 need more: Legend $199/mo (+$100)

#### Alchemy — RPC Nodes (BNB, Polygon, Base, Optimism)

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| **Free (START HERE)** | **$0** | **3x industry standard free tier** | **Generous, start here** |
| Pay-as-you-go | Usage-based | Billed per Compute Unit | Scale as needed |
| Enterprise | Custom | 24/7 support, SLAs | Not needed |

**Our cost: $0/mo initially** (free tier)
Scale-up path:
- Upfront-M2: Free tier is likely sufficient for low on-chain activity
- M3 (mainnet deploy): Expect $20-50/mo on PAYG as on-chain calls increase
- M4 (2,000 users, real transactions): $50-100/mo

*Alternative: Use free public RPCs for BNB Chain (binance.org) and save Alchemy for multi-chain.*

#### The Graph — Subgraph Queries

| Plan | Price | Notes |
|------|-------|-------|
| **Hosted (free) (SELECTED)** | **$0** | **Free for hosted subgraphs on supported chains** |
| Decentralized network | Pay per query (GRT) | ~$0.00004/query | For decentralized production |

**Our cost: $0/mo**
Scale-up: Decentralized network at M3+ for reliability, cost depends on query volume (~$10-30/mo).

#### Other Prediction Market APIs

| Platform | API Cost | Notes |
|----------|---------|-------|
| Polymarket (Gamma API) | $0 | Free public API |
| PancakeSwap (The Graph) | $0 | Free subgraph |
| Limitless | $0 | Free REST API |
| Overtime (Thales) | $0 | Free REST API |
| Azuro (The Graph) | $0 | Free subgraph |
| SX Bet | $0 | Free REST API |
| Hedgehog (M4) | $0 | Free REST API |
| Drift (M4) | $0 | Free REST API |

**All prediction market platform APIs are currently free.** The Odds API is the only paid data feed — it aggregates odds from bookmakers (DraftKings, FanDuel, etc.), not the on-chain platforms.

#### API Summary

| Config | Monthly Cost |
|--------|-------------|
| **Upfront (lean start)** | **$20/mo** (Rookie Odds API + free Alchemy) |
| M1-M2 (scaling) | $49-99/mo |
| **M3-M4 (full scale)** | **$99-149/mo** (Superstar + Alchemy PAYG) |
| Maximum (Legend + Enterprise) | $249-349/mo |

---

### 4. Social Media & Community

#### X/Twitter Premium

| Plan | Price | Features | Notes |
|------|-------|----------|-------|
| Basic | $3/mo | Edit posts, longer posts, no checkmark | No brand credibility |
| **Premium (SELECTED)** | **$8/mo** | **Blue checkmark, reduced ads, revenue share** | **Brand + founder accounts** |
| Premium+ | $40/mo | No ads, Grok AI, reply priority | Nice-to-have |
| Verified Org | $200/mo | Gold checkmark, employee badges | For established brands |

**Our cost: 2 x $8 = $16/mo** (brand + founder)
Scale-up path: Upgrade founder to Premium+ ($40) for better reach = $48/mo (+$32). Or Verified Org at $200/mo when brand is established.

#### Discord

| Item | Price | Notes |
|------|-------|-------|
| Server creation | $0 | Free |
| **Nitro (for boost discount)** | **$10/mo** | **2 free boosts + 30% discount on more** |
| Boost Level 1 (2 boosts) | $0 extra | Covered by Nitro's 2 free boosts |
| Boost Level 2 (7 boosts) | +5 x $3.49 = $17.45/mo | 50MB uploads, custom banner, more emoji |
| Boost Level 3 (14 boosts) | +12 x $3.49 = $41.88/mo | 100MB uploads, vanity URL |

**Our cost: $10/mo** (Nitro = Level 1 with 2 free boosts)
Scale-up path:
- Upfront-M1: Level 1 ($10/mo) — sufficient for 500 members
- M2-M3: Level 2 ($27/mo) — better for 1,500+ members
- M4: Level 2 sufficient, Level 3 ($52/mo) is vanity

#### Telegram Premium

| Plan | Price | Notes |
|------|-------|-------|
| Free | $0 | Basic messaging |
| **Premium (SELECTED)** | **$5/mo** | **Faster downloads, 4GB uploads, custom emoji** |

**Our cost: $5/mo**
No scale-up needed.

#### Buffer (Social Scheduling)

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | 3 channels, 10 scheduled posts | Very limited |
| Essentials | $6/mo/channel | Unlimited posts, analytics | Per-channel billing |
| **Team (SELECTED)** | **$12/mo/channel** | **Unlimited team, approval flows, reports** | **Needed for 4 people posting** |

**Our cost: ~$24/mo** (2 channels: X + LinkedIn/other)
Scale-up path: Add channels at $12/mo each. 4 channels = $48/mo.

*Alternative: Typefully at $15/mo flat for X-focused scheduling.*

#### Canva Pro

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | 250k templates, limited features | Watermarks on premium content |
| **Pro (SELECTED)** | **$15/mo** | **100M+ assets, brand kit, background remover** | **1 user** |
| Teams | $10/mo/person | Shared brand kits, collaboration | $40/mo for 4 people |

**Our cost: $15/mo** (1 marketing person)
Scale-up path: If multiple people need design access, Teams at $40/mo for 4 users.

#### Social Media Summary

| Config | Monthly Cost |
|--------|-------------|
| **Current (lean)** | **$70/mo** |
| Scaled (Premium+ X, Level 2 Discord, more Buffer channels) | $134/mo |
| Maximum (Verified Org, Level 3 Discord, Canva Teams) | $305/mo |

---

### 5. Dev & Operations

#### GitHub

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | Public repos, 2,000 CI mins, 500MB packages | Limited CI |
| **Team (SELECTED)** | **$4/mo/user** | **Private repos, 3,000 CI mins, code review** | **Standard for teams** |
| Enterprise | $21/mo/user | SAML SSO, advanced audit, IP allow lists | Not needed |

**Our cost: 4 x $4 = $16/mo**
No scale-up needed. Team plan is sufficient.

#### Google Workspace

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| **Business Starter (SELECTED)** | **$7/mo/user** | **30GB storage, custom email, Meet** | **@septons.xyz email** |
| Business Standard | $14/mo/user | 2TB storage, recording, AppSheet | If storage needed |
| Business Plus | $22/mo/user | 5TB, Vault, advanced endpoint | Not needed |

**Our cost: 4 x $7 = $28/mo**
Scale-up path: Business Standard at $14/user = $56/mo (+$28) if team needs more storage.

#### Notion

| Plan | Price | Limits | Notes |
|------|-------|--------|-------|
| Free | $0 | Unlimited pages for individuals | Limited team features |
| Plus | $10/mo/user | Unlimited blocks, file uploads, guests | Per-user billing |
| **Team use: Plus (SELECTED)** | **$10/mo** | **1 admin seat with guests** | **Keep lean** |
| Business | $18/mo/user | SAML SSO, advanced permissions | Not needed |

**Our cost: $10/mo** (1 seat + guest access for team)
Scale-up path: 4 seats at $10/user = $40/mo if full team collaboration needed.

#### Dev & Operations Summary

| Config | Monthly Cost |
|--------|-------------|
| **Current** | **$54/mo** |
| Scaled (Workspace Standard, Notion team) | $126/mo |

---

### TOTAL MONTHLY TOOLING — ALL TIERS

| Category | Current (Lean) | Scaled (Growth) | Maximum |
|----------|---------------|-----------------|---------|
| AI Development | $280 | $420 | $560 |
| Infrastructure | $65 | $120 | $170 |
| API Subscriptions | $20-99 | $99-149 | $349 |
| Social Media | $70 | $134 | $305 |
| Dev & Operations | $54 | $126 | $126 |
| **TOTAL** | **$489-568** | **$899-949** | **$1,510** |

### Tooling Cost by Milestone (Realistic Progression)

| Period | Duration | Config | Monthly | Total |
|--------|----------|--------|---------|-------|
| Upfront | 1.5 mo | Lean (free APIs, free Alchemy) | $489 | $734 |
| M1 | 1.5 mo | Growing (Champion Odds API) | $568 | $852 |
| M2 | 1.5 mo | Standard (Superstar Odds, Redis paid) | $618 | $927 |
| M3 | 1.75 mo | Scaling (Alchemy PAYG, Supabase usage up) | $718 | $1,257 |
| M4 | 1.5 mo | Full scale (all services at growth tier) | $818 | $1,227 |
| **Full Project** | **7.75 mo** | **Progressive scaling** | | **$4,997** |

### Is This Enough?

The current budget allocates $897/milestone for tooling. Analysis:

| Milestone | Budgeted | Realistic Need | Buffer |
|-----------|---------|---------------|--------|
| Upfront | $897 | $734 | +$163 |
| M1 | $897 | $852 | +$45 |
| M2 | $897 | $927 | -$30 (covered by contingency) |
| M3 | $1,047 | $1,257 | -$210 (covered by contingency) |
| M4 | $897 | $1,227 | -$330 (covered by contingency) |

**Verdict:** Current budget is tight at M3-M4 as tools scale. The contingency buffer ($3,000-5,000/milestone) absorbs this. If you want headroom to upgrade all tools aggressively, add ~$300/mo to M3-M4 infrastructure budgets.

*Pricing sources verified Jan 27, 2026*

---

## OUTCOME-DRIVEN MILESTONE FRAMEWORK

| Milestone | Budget | Revenue Target | User Growth | TVL Target | Key Outcome |
|-----------|--------|---------------|-------------|------------|-------------|
| Upfront | $70,086 | $0/mo | 100 wallets | $0 | Platform live, token liquid |
| M1 | $70,086 | $0/mo | 250 wallets | $0 | Cross-platform data proven |
| M2 | $70,086 | $500/mo | 500 wallets | $0 | Copy trading demand validated |
| M3 | $70,086 | $2,000/mo | 1,000 wallets | $15k staked | Revenue model live on-chain |
| M4 | $70,086 | $5,500/mo | 2,000 wallets | $50k staked | Self-sustaining revenue |
| Month 12 | — | $25,000/mo | 5,000+ | $200k+ | Profitable |

**Path to Profitability:** Month 10-11
**Monthly Burn Target:** $12,000-15,000
**Break-Even:** ~$15k monthly revenue

---

## REVENUE MODEL

### Revenue Stream 1: Copy Trading Fees (Launches M2)

Fee Structure: 2% of copy trade volume

| Period | Monthly Volume | Revenue |
|--------|---------------|---------|
| M2 | $25,000 | $500/mo |
| M3 | $50,000 | $1,000/mo |
| M4 | $100,000 | $2,000/mo |
| Month 12 | $500,000 | $10,000/mo |

### Revenue Stream 2: Staking Rewards Distribution (Launches M3)

Platform collects fees and distributes to $TBT stakers. Creates token buy pressure and TVL growth.

| Period | TVL | Revenue to Stakers |
|--------|-----|--------------------|
| M3 | $15k | $1,000/mo |
| M4 | $50k | $1,500/mo |
| Month 12 | $200k | $5,000/mo |

### Revenue Stream 3: API Access Tiers (Launches M4)

| Tier | Access | Requirement |
|------|--------|-------------|
| Free | 100 calls/day | None |
| Staker | 1,000 calls/day | 10,000 $TBT stake |
| Premium | 10,000 calls/day | 50,000 $TBT stake |

M4 Target: 20 premium users x $50/mo = $1,000/mo

### Revenue Stream 4: Premium Analytics (M4+)

Advanced trader insights, prediction analytics, alpha signals.
M4 Target: 20 subscribers x $50/mo = $1,000/mo

### Total Revenue Projection

| Period | Stream 1 | Stream 2 | Stream 3 | Stream 4 | Total |
|--------|----------|----------|----------|----------|-------|
| M2 | $500 | $0 | $0 | $0 | $500/mo |
| M3 | $1,000 | $1,000 | $0 | $0 | $2,000/mo |
| M4 | $2,000 | $1,500 | $1,000 | $1,000 | $5,500/mo |
| Month 12 | $10,000 | $5,000 | $5,000 | $5,000 | $25,000/mo |

---

## UPFRONT RAISE: Token Launch & Foundation

**Budget: $70,086**
**Spend: $36,500 | Reserve: $33,586**

### Deliverables

- $TBT Token: BEP-20 deployed on BNB Chain
- Liquidity: PancakeSwap V3 pool (funded by 20% raise allocation = $100,123)
- Platform: septons.xyz live
- Community: Twitter, Discord, Telegram active

### Funding Allocation

| Category | Amount | Justification |
|----------|--------|---------------|
| Token Deployment | $1,500 | BSC deployment, testnet iterations, auditing tools (Slither, Mythril) |
| Tooling & Subscriptions (1.5 mo) | $897 | All tools listed above: AI, infra, APIs, social, dev ops |
| Team Operations (1.5 months) | $20,000 | $5,000/person for 4 members. Survival wage to prove viability |
| Marketing & Launch | $4,000 | Organic focus: Twitter Spaces, AMAs, micro-influencers |
| Legal & Compliance | $2,500 | ToS + Privacy Policy + corporate structure consultation |
| Revenue Infrastructure | $1,500 | Payment systems, analytics dashboard, staking UI prep |
| Contingency | $5,689 | Buffer for gas spikes, API overages, unexpected costs |
| **TOTAL SPENT** | **$36,086** | |
| **Reserve** | **$34,000** | Carried forward for runway safety |

*Note: DEX liquidity is NOT in this budget. It is funded by the separate 20% raise allocation ($100,123), which provides less than 3% slippage on $1k swaps.*

### Success Metrics

| Metric | Target | Verification |
|--------|--------|--------------|
| Unique wallets connected | ~100 | Supabase query |
| DEX liquidity depth | $100k (from 20% allocation) | DexScreener |
| Platform uptime | 99%+ | UptimeRobot dashboard |
| Discord community | 500+ members | Discord Server Insights |
| Token trading volume | $50k+ cumulative | PancakeSwap analytics |

---

## M1: Multi-Platform Data Aggregation

**Budget: $70,086**
**Spend: $66,086 | Reserve: $4,000**
**Target Date:** 6 weeks from upfront

### Description

Prove Septons's core value: reliable cross-platform trader data at scale.

AI generates platform adapters in 30 min (vs 2-3 days manual). 6 platforms integrated in 6 weeks (vs 3-5 months traditional).

### Features Delivered

1. 6 Platform Integrations Live:
   - Polymarket (Polygon) via Gamma API
   - PancakeSwap (BSC) via The Graph
   - Limitless (Base) via REST API
   - Overtime (Optimism) via REST API
   - Azuro (Polygon) via The Graph
   - SX Bet (Polygon) via REST API

2. SeptonScore Algorithm:
   - Wilson Score implementation
   - Open-source on GitHub
   - Leaderboard with ranked traders

3. API Endpoints:
   - `/api/{platform}/simulate` for all 6 platforms
   - Stats endpoints returning trader performance
   - Public API documentation

### Outcomes

| Outcome | Target | Verification |
|---------|--------|--------------|
| User Growth | 100 to ~250 wallets (+150%) | Supabase query |
| Platform Reliability | 6+ platforms, 99% uptime | API health dashboard |
| Trader Rankings | 50+ ranked traders on leaderboard | Screenshot with timestamp |
| API Performance | Less than 500ms avg response | Server logs |
| Community Growth | Discord 500 to ~800 (+60%) | Discord Server Insights |
| Revenue | $0 (foundation phase) | N/A |

### Funding Allocation

| Category | Amount | Justification |
|----------|--------|---------------|
| Development (4 people x 6 weeks) | $35,000 | $8,750/person base compensation |
| Performance Bonus Pool | $10,000 | 50% if user target hit, 50% if uptime target hit |
| Tooling & Subscriptions (1.5 mo) | $897 | Claude Max, Gemini, Cursor, Copilot, Vercel, Supabase, APIs, social |
| Infrastructure Scaling | $5,223 | CDN, database optimization, server upgrades beyond Pro tiers |
| Marketing & User Acquisition | $7,000 | Twitter Spaces, influencer partnerships, community events |
| Contingency | $5,086 | Technical issues, API overages, emergency fixes |
| **TOTAL SPENT** | **$63,086** | |
| **Reserve** | **$7,000** | |

**Team Earnings (if bonuses hit):** $8,750 base + $2,500 bonus = $11,250/person

### Evidence Package

- Uptime monitoring (UptimeRobot screenshot)
- API response logs from each platform (IPFS hash)
- Leaderboard screenshot with SeptonScores
- Database query: wallet count
- GitHub: Wilson Score implementation
- API health check dashboard

---

## M2: Copy Trading & Growth Acceleration

**Budget: $70,086**
**Spend: $64,086 | Reserve: $6,000**
**Target Date:** 6 weeks from M1

### Description

Transform from passive tracker to active trading tool with simulated copy trading. First revenue milestone.

### Features Delivered

1. Copy Trading System:
   - Follow/unfollow traders (one-click)
   - Simulated position tracking
   - Portfolio dashboard with P&L
   - Real-time notifications via WebSocket

2. Mobile Optimization:
   - Responsive design (Lighthouse 75+)
   - PWA capabilities
   - Touch-optimized UI

3. Engagement Features:
   - Trader profiles
   - Performance charts
   - Social sharing

### Outcomes

| Outcome | Target | Verification |
|---------|--------|--------------|
| User Growth | 250 to ~500 wallets (+100%) | Database query |
| Revenue (FIRST!) | $0 to $500/month | Analytics + transaction logs |
| Simulated Copy Trades | 500+ trades recorded | Database export (CSV to IPFS) |
| WebSocket Performance | Less than 100ms latency | Server logs |
| Mobile Score | Lighthouse 75+ | Lighthouse report |
| Community | Discord 800 to ~1,500 (+88%) | Discord Server Insights |

### Revenue Model Launch

Copy Trading Fees: 2% of simulated volume
- 100 active copy traders
- Average $250/month simulated volume per user
- Total: $25,000 monthly volume
- Revenue: $500/month

Revenue Split: 80% protocol treasury, 20% trader success pool

### Funding Allocation

| Category | Amount | Justification |
|----------|--------|---------------|
| Development (4 people x 6 weeks) | $35,000 | Base compensation |
| Performance Bonus Pool | $10,000 | 33% user target, 33% revenue target, 34% trades target |
| Tooling & Subscriptions (1.5 mo) | $897 | Claude Max, Gemini, Cursor, Copilot, Vercel, Supabase, APIs, social |
| Real-Time Infrastructure | $4,223 | WebSocket servers, Redis upgrades, message queuing |
| Marketing & Growth | $8,000 | Revenue-focused user acquisition targeting prediction market traders |
| Contractor Support | $2,000 | UI/UX designer for mobile optimization |
| Contingency | $4,086 | Buffer |
| **TOTAL SPENT** | **$64,086** | |
| **Reserve** | **$6,000** | |

**Team Earnings (if all bonuses hit):** $8,750 base + $2,500 bonus = $11,250/person

### Evidence Package

- Video demo: follow, copy trade, P&L flow (3-5 min)
- Database export: simulated trades with timestamps (IPFS)
- P&L reconciliation spreadsheet
- WebSocket server logs
- Lighthouse report
- Revenue dashboard showing $500/month target

---

## M3: Mainnet Contracts & Revenue Proof

**Budget: $70,086**
**Spend: $64,086 | Reserve: $6,000**
**Target Date:** 7 weeks from M2 (includes audit time)

### Description

Deploy audited smart contracts and prove the revenue model works on-chain. This milestone transitions from simulated to real money on-chain.

### Features Delivered

1. Smart Contract Suite (4 contracts):
   - Staking Contract (multi-tier: 30/60/90/180 days)
   - SeptonScore Registry (on-chain verification)
   - Revenue Sharing Contract (fee distribution)
   - Copy Trade Executor (automated replication)

2. Security Audit:
   - Hacken, HashEx, or equivalent mid-tier auditor
   - 0 critical findings
   - All high/medium findings resolved

3. Mainnet Deployment:
   - All contracts verified on BscScan
   - Multi-sig wallet for governance
   - Emergency pause functionality

### Outcomes

| Outcome | Target | Verification |
|---------|--------|--------------|
| User Growth | 500 to ~1,000 wallets (+100%) | Database query |
| Revenue (SCALING) | $500 to $2,000/month | Revenue dashboard + on-chain data |
| TVL (NEW) | $0 to ~$15,000 staked | DefiLlama or DexScreener |
| Copy Trade Volume | $25k to ~$50k/month | On-chain analytics |
| Security Audit | 0 critical findings | Audit PDF (IPFS hash) |
| Community | Discord 1,500 to ~2,500 (+67%) | Discord Server Insights |

### Revenue Streams Active

Stream 1 - Copy Trading: $50k volume x 2% = $1,000/mo
Stream 2 - Staking: $1,000/mo distributed to stakers

Revenue Split: 50% to stakers, 30% protocol treasury, 20% trader pool

### Funding Allocation

| Category | Amount | Justification |
|----------|--------|---------------|
| Development (4 people x 7 weeks) | $20,000 | Lower rate during audit-heavy period |
| Security Audit (External) | $28,000 | Hacken/HashEx professional audit |
| Performance Bonus Pool | $6,000 | 33% user growth, 33% revenue, 33% TVL |
| Tooling & Subscriptions (1.75 mo) | $1,047 | Claude Max, Gemini, Cursor, Copilot, Vercel, Supabase, APIs, social |
| Deployment & Testing | $2,000 | Mainnet gas, integration testing |
| Marketing & Trust | $3,000 | Audit announcement, security transparency campaign |
| Contingency | $4,179 | Audit remediation, unexpected costs |
| **TOTAL SPENT** | **$64,086** | |
| **Reserve** | **$6,000** | |

**Team Earnings (if bonuses hit):** $5,000 base + $1,500 bonus = $6,500/person

### Evidence Package

- BscScan verified contract addresses (4 contracts)
- Security audit PDF (IPFS)
- TVL screenshot (DefiLlama/DexScreener)
- Revenue dashboard showing $2k/month
- On-chain transaction hashes
- Database query: wallet count

---

## M4: Ecosystem Scale & Path to Profitability

**Budget: $70,086**
**Spend: $62,086 | Reserve: $8,000**
**Target Date:** 6 weeks from M3

### Description

Validate product-market fit at scale and establish clear path to profitability. All four revenue streams active.

### Features Delivered

1. Platform Expansion:
   - 9 total platforms (6 existing + 3 new: Thales, Hedgehog, Drift)

2. Public API Launch:
   - api.septons.xyz live
   - OpenAPI 3.0 documentation
   - Tiered access (Free/Staker/Premium)

3. DAO Governance:
   - First community vote executed
   - Snapshot/Tally integration
   - Parameter governance (fees, staking, etc.)

### Outcomes

| Outcome | Target | Verification |
|---------|--------|--------------|
| User Growth | 1,000 to ~2,000 wallets (+100%) | Database query |
| Revenue (CRITICAL) | $2,000 to $5,500/month | Revenue dashboard (4 streams) |
| TVL Growth | $15k to ~$50,000 (+233%) | DeFiLlama screenshot |
| API Adoption | 20+ developers using API | API analytics logs |
| DAO Participation | First vote: 30+ voters | Snapshot/Tally results |
| Community | Discord 2,500 to ~4,000 (+60%) | Discord Server Insights |

### All Revenue Streams Active

| Stream | Monthly Revenue |
|--------|----------------|
| Copy Trading (2% of $100k volume) | $2,000 |
| Staking Distribution | $1,500 |
| API Access (20 premium users) | $1,000 |
| Premium Analytics (20 subs) | $1,000 |
| **Total** | **$5,500/mo** |

### Path to Profitability

| Month | Revenue | Burn | Gap |
|-------|---------|------|-----|
| M4 (Month 4) | $5,500 | $12,000 | -$6,500 |
| Month 6 | $10,000 | $12,000 | -$2,000 |
| Month 8 | $15,000 | $12,000 | +$3,000 |
| Month 10 | $20,000 | $12,000 | +$8,000 |
| Month 12 | $25,000 | $12,000 | +$13,000 |

Break-even: Month 7-8 at reduced burn ($12k/mo with 4-person team)

### Funding Allocation

| Category | Amount | Justification |
|----------|--------|---------------|
| Development (4 people x 6 weeks) | $32,000 | DAO + 3 new platform integrations |
| Performance Bonus Pool | $10,000 | 40% revenue target, 30% user growth, 30% TVL |
| Tooling & Subscriptions (1.5 mo) | $897 | Claude Max, Gemini, Cursor, Copilot, Vercel, Supabase, APIs, social |
| Platform Integrations (3 new) | $5,000 | API development and testing |
| Marketing & Partnerships | $8,000 | Growth: influencers, co-marketing, community events |
| API Infrastructure | $1,223 | Rate limiting, documentation, dedicated endpoints |
| DAO Tooling | $2,000 | Snapshot/Tally setup, governance UI |
| Contingency | $3,086 | Buffer |
| **TOTAL SPENT** | **$62,086** | |
| **Reserve** | **$8,000** | |

**Team Earnings (if all bonuses hit):** $8,000 base + $2,500 bonus = $10,500/person

### Evidence Package

- Database query: wallet count
- Revenue dashboard: $5.5k/month across 4 streams
- API health check: 9 platforms
- Swagger UI documentation + API analytics
- DAO vote transaction hash + Snapshot results
- Discord Server Insights

---

## FINANCIAL SUMMARY

### Milestone Spending

| Milestone | Available | Spent | Reserve | Cumulative Reserve |
|-----------|----------|-------|---------|-------------------|
| Upfront | $70,086 | $36,500 | $33,586 | $33,586 |
| M1 | $70,086 | $66,086 | $4,000 | $37,586 |
| M2 | $70,086 | $64,086 | $6,000 | $43,586 |
| M3 | $70,086 | $64,086 | $6,000 | $49,586 |
| M4 | $70,086 | $62,086 | $8,000 | **$57,586** |
| **TOTAL** | **$350,431** | **$292,844** | | **$57,587 reserve** |

Spend: 84% of operations budget
Reserve: 16% ($57,587) for runway extension

### Team Compensation (4 Members)

| Milestone | Duration | Base Pay | Bonus Pool | Total Team | Per Person |
|-----------|----------|---------|------------|------------|------------|
| Upfront | 1.5 mo | $20,000 | $0 | $20,000 | $5,000 |
| M1 | 1.5 mo | $35,000 | $10,000 | $45,000 | $11,250 |
| M2 | 1.5 mo | $35,000 | $10,000 | $45,000 | $11,250 |
| M3 | 1.75 mo | $20,000 | $6,000 | $26,000 | $6,500 |
| M4 | 1.5 mo | $32,000 | $10,000 | $42,000 | $10,500 |
| **TOTAL** | **7.75 mo** | **$142,000** | **$36,000** | **$178,000** | **$44,500** |

Per Person: $44,500 cash over 7.75 months (~$5,742/month)

### Plus Token Allocation (12% of Supply)

| Role | Tokens | At Listing ($0.00139) | At 5x ($0.00695) |
|------|--------|----------------------|-------------------|
| CEO (40%) | 48M | $66,720 | $333,600 |
| Marketing (18%) | 21.6M | $30,024 | $150,120 |
| Engineer (24%) | 28.8M | $40,032 | $200,160 |
| Community (18%) | 21.6M | $30,024 | $150,120 |
| **TOTAL** | **120M** | **$166,800** | **$834,000** |

Vesting: 6-month cliff, 30-month linear (3.33%/month after cliff)

### Total Compensation per Person

| Scenario | Cash | Tokens | Total |
|----------|------|--------|-------|
| Cash Only | $44,500 | — | $44,500 |
| At Listing | $44,500 | $41,700 | $86,200 |
| At 2x | $44,500 | $83,400 | $127,900 |
| At 5x | $44,500 | $208,500 | $253,000 |

---

## VIBE CODING IMPACT

### Development Speed

| Task | Traditional | With AI | Multiplier |
|------|------------|---------|------------|
| 12 Platform Integrations | 84-144 days | 6-9 days | 12-16x |
| Smart Contract Suite | 12-16 days | 10.5 hours | ~11x |
| WebSocket System | 2-3 weeks | 2 days | 7-10x |
| Mobile Optimization | 1-2 weeks | 3-4 days | 3-5x |

### Cost Savings

Traditional team (same output): 5-7 engineers x $8k/mo x 12 months = $480k-672k
Vibe coding team: 4 people x ~$5.7k/mo x 7.75 months = $178k
Savings: $302k-494k (63-73% cost reduction)

---

## RISK MITIGATION

### Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Platform API deprecation | Medium | High | Modular adapter architecture; 2-3 day swap time |
| Smart contract vulnerability | Low | Critical | Mid-tier audit ($28k), bug bounty, emergency pause |
| Database scaling | Medium | Medium | PostgreSQL + read replicas; TimescaleDB path |
| BNB Chain congestion | Low | Low | 3x gas buffer; deploy off-peak |

### Market Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Crypto bear market | Medium | High | 16% reserve extends runway 3-4 months |
| Slow user acquisition | Medium | Medium | Metrics are indicative benchmarks; focus on functional delivery |
| Revenue model underperforms | Low | High | 4 revenue streams = diversification |
| Competitor launches | Low | Medium | Ship 10x faster with vibe coding |

### Operational Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Team member leaves | Low | High | Cross-training, docs, AI onboards new dev quickly |
| Audit delays | Medium | Low | Engage auditor during M2; backup identified |
| Infrastructure outage | Low | Medium | Multi-region, auto-failover, 99.9% SLA |

---

## EVIDENCE & VERIFICATION FRAMEWORK

All milestones require:
1. Functional evidence (screenshots, videos, API responses)
2. On-chain verification (BscScan links, transaction hashes)
3. Third-party data (DefiLlama, DexScreener, UptimeRobot)
4. Database exports (IPFS hashes for transparency)
5. Performance metrics (Lighthouse, server logs)

All evidence packages include timestamped screenshots with URLs visible, machine-readable exports (JSON/CSV), on-chain transaction hashes, and third-party analytics from neutral sources.

---

## TEAM

| Name | Role | Commitment |
|------|------|------------|
| Onatola Timilehin Faruq | CEO / Founder | 40 hrs/week |
| Fagbenro Mustapha | Marketing | 40 hrs/week |
| Opabode Mujeeb | Frontend/Design Engineer | 40 hrs/week |
| Adegoroye Promise | Community Lead | 40 hrs/week |

### Deployed Smart Contracts (BNB Testnet)

| Contract | Address |
|----------|---------|
| SeptonsCore | `0x1aF9B68D3d1cF3e1A27ea33e44afb839a14012b6` |
| ReputationNFT | `0xa79805FAf84BCFb296b6C0fbA2BB222fDc319460` |
| ScoreCalculator | `0x7f0A9634E531Bfbc5496108Fd4823571849B1B5d` |
| PlatformRegistry | `0x7Da9A2bd1502400bBc79Da05D87Bf825b10177e8` |
| CopyTradingVault | `0xf660ae86f4A2EE85CF16d7D8E40F3a34045Ce7B9` |

---

## CONTACT

- CEO/Founder: Onatola Timilehin Faruq (onatolafaruq@gmail.com)
- Website: https://septons.xyz
- Twitter: @Septons
- Discord: discord.gg/septons
- GitHub: github.com/septons

---

**Document Version:** 7.0 - RECALIBRATED TO TOKENOMICS REALITY
**Based on:** V4 Hybrid Revised budget + v6.0 milestone structure
**Key Difference:** All budgets fit $70,086/milestone (not $100,000)
**Total Operations Spend:** $292,844 of $350,431 (84%)
**Reserve:** $57,587 (16%)

---

*Prepared for Seedify meeting - 2026-01-27*
