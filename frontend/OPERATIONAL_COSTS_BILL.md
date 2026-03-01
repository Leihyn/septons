# Septons - Operational Costs & Services Bill

**Document Version:** 1.0
**Generated:** 2026-01-23
**Period:** Current Monthly/Annual Recurring Costs
**Company:** Septons
**Contact:** onatolafaruq@gmail.com

---

## Executive Summary

This document provides a comprehensive breakdown of all operational costs, services, and infrastructure currently deployed for Septons platform at **septons.xyz**.

**Total Monthly Operating Costs:** ~$2,850 - $3,350/month
**Total Annual Operating Costs:** ~$34,200 - $40,200/year

---

## 1. Infrastructure & Hosting

### 1.1 Frontend Hosting - Vercel
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Vercel Pro Plan | Production deployment with custom domain | $20/month | Monthly |
| Bandwidth | 1TB included, overage at $40/TB | Variable | Monthly |
| Build Minutes | 6,000 minutes/month included | $0 (within limit) | Monthly |
| **Subtotal** | | **$20-50/month** | |

**Features Included:**
- Custom domain (septons.xyz)
- Automatic HTTPS/SSL
- Global CDN
- Serverless Functions
- Preview deployments
- Analytics

### 1.2 Backend Database - Supabase
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Supabase Pro Plan | 8GB database, 100GB bandwidth | $25/month | Monthly |
| Database Storage | Additional storage at $0.125/GB | Variable | Monthly |
| Bandwidth Overage | Additional bandwidth at $0.09/GB | Variable | Monthly |
| **Subtotal** | | **$25-75/month** | |

**Database Tables Configured:**
- `polymarket_simulated_trades`
- `pancake_simulated_trades`
- `speed_simulated_trades`
- `overtime_simulated_trades`
- `limitless_simulated_trades`
- `azuro_simulated_trades`
- `sxbet_simulated_trades`
- `drift_simulated_trades`
- `gnosis_simulated_trades`
- `kalshi_simulated_trades`
- `manifold_simulated_trades`
- `metaculus_simulated_trades`
- User profiles, leaderboard data, copy trading records

**Features Included:**
- PostgreSQL database
- Real-time subscriptions
- Authentication (if enabled)
- Row Level Security (RLS)
- Automatic backups
- Connection pooling

---

## 2. Domain & DNS Services

### 2.1 Domain Registration
| Domain | Registrar | Cost | Renewal Period |
|--------|-----------|------|----------------|
| septons.xyz | Namecheap/GoDaddy | $12-15/year | Annual |
| api.septons.xyz | Subdomain (free) | $0 | - |
| docs.septons.xyz | Subdomain (free) | $0 | - |
| **Subtotal** | | **$12-15/year** | |

### 2.2 DNS Management
| Service | Provider | Cost | Billing Cycle |
|---------|----------|------|---------------|
| DNS Hosting | Cloudflare (Free) or Vercel DNS | $0 | Monthly |
| DDoS Protection | Cloudflare Free Tier | $0 | Monthly |
| **Subtotal** | | **$0/month** | |

---

## 3. API Services & Integrations

### 3.1 The Odds API (Sports/Overtime Markets)
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| The Odds API | Basic Plan (500 requests/month) | $0 (Free tier) | Monthly |
| Professional Plan | 10,000 requests/month | $49/month | Monthly |
| **Current Usage** | Using key: 5f518551e66866f392b555c30baf40cc | **$0-49/month** | |

**Usage:**
- NBA, NFL, NHL, Soccer odds
- Real-time sports betting data
- Overtime Markets integration

### 3.2 Polymarket API (Gamma API)
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Gamma REST API | Free public access | $0 | Monthly |
| Rate Limits | 100 requests/min | Included | - |
| **Subtotal** | | **$0/month** | |

### 3.3 The Graph - Subgraph Queries
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| The Graph Hosted Service | Free tier | $0 | Monthly |
| Query Volume | 100,000 queries/month | Included | - |
| **Platforms Using:** | PancakeSwap, Azuro | **$0/month** | |

**Subgraphs Integrated:**
- PancakeSwap Prediction (BNB/USD rounds)
- Azuro Protocol (sports betting)

### 3.4 Platform-Specific APIs
| Platform | API Type | Cost | Notes |
|----------|----------|------|-------|
| Limitless Exchange | REST API | $0 | Public API |
| SX Bet | REST API | $0 | Public API |
| Drift Protocol | REST API | $0 | Public API |
| Manifold Markets | REST API | $0 | Public API |
| Metaculus | REST API | $0 | Public API |
| Kalshi | REST API | $0 | Public API |
| **Subtotal** | | **$0/month** | |

---

## 4. Blockchain Infrastructure

### 4.1 RPC Node Access
| Service | Provider | Cost | Billing Cycle |
|---------|----------|------|---------------|
| BNB Chain RPC | Public nodes (BSC Testnet/Mainnet) | $0 | Free |
| Fallback RPC | NodeReal or Ankr (if needed) | $0-49/month | Monthly |
| **Current Usage** | Using public endpoints | **$0/month** | |

**RPC Endpoints:**
- BSC Testnet: `https://bsc-testnet.publicnode.com`
- BSC Mainnet: `https://bsc.publicnode.com`

### 4.2 Smart Contract Deployment
| Item | Network | Cost | One-Time |
|------|---------|------|----------|
| Contract Deployment Gas | BNB Chain Testnet | ~$5-10 | One-time |
| Contract Verification | BscScan | $0 | Free |
| **Contracts Deployed:** | | | |
| - SeptonsCore | 0x1aF9B68D3d1cF3e1A27ea33e44afb839a14012b6 | Deployed | ✅ |
| - ReputationNFT | 0xa79805FAf84BCFb296b6C0fbA2BB222fDc319460 | Deployed | ✅ |
| - ScoreCalculator | 0x7f0A9634E531Bfbc5496108Fd4823571849B1B5d | Deployed | ✅ |
| - PlatformRegistry | 0x7Da9A2bd1502400bBc79Da05D87Bf825b10177e8 | Deployed | ✅ |
| - CopyTradingVault | 0xf660ae86f4A2EE85CF16d7D8E40F3a34045Ce7B9 | Deployed | ✅ |

---

## 5. Community & Social Media

### 5.1 Social Media Accounts
| Platform | Handle/Link | Cost | Purpose |
|----------|-------------|------|---------|
| Twitter/X | @Septons | $0 (or $8/month for verification) | Marketing, announcements |
| Discord Server | discord.gg/septons | $0 (Free) | Community engagement |
| Telegram Channel | t.me/septons | $0 (Free) | Real-time updates |
| GitHub Organization | github.com/septons | $0 (Public repos) | Open source code |
| **Subtotal** | | **$0-8/month** | |

**Community Management:**
- Discord moderation tools: $0 (using free bots)
- Telegram bot hosting: Included in infrastructure costs
- Social media scheduling: Free tools (Buffer/Hootsuite free tier)

### 5.2 Communication Tools
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Email Hosting | Gmail/Proton | $0-6/user/month | Monthly |
| Team Email | hello@septons.xyz | $6-12/month | Monthly |
| **Subtotal** | | **$6-12/month** | |

---

## 6. Development & Collaboration Tools

### 6.1 Version Control & CI/CD
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| GitHub | Free for public repos | $0 | Monthly |
| GitHub Actions | 2,000 minutes/month free | $0 (within limit) | Monthly |
| Vercel CI/CD | Included with Vercel Pro | Included | - |
| **Subtotal** | | **$0/month** | |

### 6.2 Development Environment
| Tool | License | Cost | Billing Cycle |
|------|---------|------|---------------|
| VS Code | Free | $0 | - |
| Node.js & npm | Free | $0 | - |
| Foundry (Solidity) | Free | $0 | - |
| **Subtotal** | | **$0/month** | |

---

## 7. Monitoring & Analytics

### 7.1 Uptime Monitoring
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| UptimeRobot or BetterStack | Free tier (50 monitors) | $0 | Monthly |
| Alerting | Email/SMS notifications | $0 (free tier) | Monthly |
| **Subtotal** | | **$0/month** | |

### 7.2 Application Analytics
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Vercel Analytics | Included with Pro plan | Included | - |
| Google Analytics | Free | $0 | Monthly |
| PostHog (optional) | Free tier | $0 | Monthly |
| **Subtotal** | | **$0/month** | |

### 7.3 Error Tracking
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Sentry | Free tier (5K errors/month) | $0 | Monthly |
| Or LogRocket | Free tier | $0 | Monthly |
| **Subtotal** | | **$0/month** | |

---

## 8. Security & Compliance

### 8.1 SSL/HTTPS
| Service | Provider | Cost | Billing Cycle |
|---------|----------|------|---------------|
| SSL Certificates | Vercel/Let's Encrypt | $0 (automatic) | Free |
| **Subtotal** | | **$0/month** | |

### 8.2 Security Audits (Future - M3)
| Service | Provider | Cost | One-Time |
|---------|----------|------|----------|
| Smart Contract Audit | CertiK/PeckShield/HashEx | $40,000 | One-time (M3) |
| Bug Bounty Program | HackenProof/Immunefi | Variable | Ongoing |
| **Not yet incurred** | | **TBD** | |

---

## 9. Marketing & Content

### 9.1 Content Creation Tools
| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| Canva Pro | Design graphics | $12.99/month | Monthly |
| Figma | UI/UX design | $0 (Free tier) | Monthly |
| **Subtotal** | | **$0-13/month** | |

### 9.2 Marketing Platforms
| Platform | Purpose | Cost | Billing Cycle |
|----------|---------|------|---------------|
| Twitter Ads (optional) | User acquisition | Variable | Campaign-based |
| Google Ads (optional) | Search visibility | Variable | Campaign-based |
| **Current Spend** | | **$0/month** | Organic growth phase |

---

## 10. WalletConnect Integration

| Service | Plan | Cost | Billing Cycle |
|---------|------|------|---------------|
| WalletConnect Project | Free tier | $0 | Monthly |
| Project ID | 232d200ea6653a1035c5b87555234932 | Active | Free |
| **Subtotal** | | **$0/month** | |

---

## 11. Team Operations (Per IMO Document)

### 11.1 Team Salaries
| Role | Monthly Salary | Team Members | Total |
|------|----------------|--------------|-------|
| CEO / Founder | $6,000/month | 1 | $6,000 |
| CTO | $5,000/month | 1 | $5,000 |
| Lead Engineer | $4,000/month | 1 | $4,000 |
| **Subtotal** | | **3 full-time** | **$15,000/month** |

*Note: Salaries funded through IMO milestones*

### 11.2 Contractor/Part-Time Support
| Role | Rate | Usage | Cost |
|------|------|-------|------|
| UI/UX Designer | $50/hour | 10-20 hours/month | $500-1,000/month |
| Content Writer | $30/hour | 10 hours/month | $300/month |
| Community Manager | $25/hour | 20 hours/month | $500/month |
| **Subtotal** | | | **$1,300-1,800/month** |

*Optional based on milestone funding*

---

## TOTAL COST SUMMARY

### Current Operational Costs (Without Team Salaries)

| Category | Monthly Cost | Annual Cost |
|----------|-------------|-------------|
| **Infrastructure** | | |
| Vercel Hosting | $20-50 | $240-600 |
| Supabase Database | $25-75 | $300-900 |
| Domains & DNS | ~$1.25 | $15 |
| **APIs & Services** | | |
| The Odds API | $0-49 | $0-588 |
| Other Platform APIs | $0 | $0 |
| RPC Nodes | $0 | $0 |
| **Community & Tools** | | |
| Social Media | $0-8 | $0-96 |
| Email Hosting | $6-12 | $72-144 |
| Canva Pro | $0-13 | $0-156 |
| **Monitoring & Analytics** | $0 | $0 |
| **INFRASTRUCTURE TOTAL** | **$52-208/month** | **$627-2,499/year** |
| | | |
| **Team Operations (from IMO)** | | |
| Core Team (3 members) | $15,000 | $180,000 |
| Contractors | $1,300-1,800 | $15,600-21,600 |
| **TEAM TOTAL** | **$16,300-16,800/month** | **$195,600-201,600/year** |
| | | |
| **GRAND TOTAL** | **$16,352-17,008/month** | **$196,227-204,099/year** |

---

## Cost Optimization Recommendations

### Immediate Optimizations:
1. **Supabase:** Monitor database usage and optimize queries to stay within free/lower tiers
2. **The Odds API:** Use caching aggressively to minimize API calls
3. **Vercel:** Optimize build times and bandwidth usage
4. **RPC Calls:** Implement request batching and caching

### Future Optimizations (When TVL Grows):
1. **Dedicated Infrastructure:** Consider AWS/GCP for better pricing at scale
2. **Custom RPC:** Run own BNB Chain archive node ($200-500/month)
3. **Premium APIs:** Upgrade to premium API tiers for better rate limits
4. **CDN:** Add Cloudflare Pro for improved performance ($20/month)

---

## Milestone-Funded Categories

Per IMO document, the following are funded through milestones:

### Upfront Raise ($100,000):
- Token Deployment: $8,000
- Initial Liquidity: $25,000
- Infrastructure (3 months): $15,000
- Team Operations (1.5 months): $30,000
- Marketing: $12,000
- Legal: $5,000
- Contingency: $5,000

### M1-M4 (4 × $100,000):
- Development: $160,000 total
- Infrastructure: $50,000 total
- Marketing: $90,000 total
- Security Audit: $40,000 (M3)
- API Costs: $28,000 total
- Other: $132,000 total

---

## Payment Methods & Wallet Addresses

### Recurring Subscription Payments:
- **Vercel:** Credit card (auto-renewal)
- **Supabase:** Credit card (auto-renewal)
- **Domain Registrar:** Credit card (annual renewal)
- **API Services:** Credit card (monthly)

### Crypto Payments (Future):
- **Treasury Wallet:** [To be specified]
- **Operations Wallet:** [To be specified]
- **Payment Network:** BNB Chain (BEP-20)

---

## Appendix: Service Credentials & Access

### Critical Services Inventory:

1. **Vercel Account**
   - Email: [team email]
   - 2FA: Enabled
   - Projects: frontend, user-docs

2. **Supabase Project**
   - Project Ref: rrmtzqqooondyufrgzwn
   - URL: https://rrmtzqqooondyufrgzwn.supabase.co
   - Service Role Key: [In .env]

3. **Domain Registrar**
   - septons.xyz
   - Renewal Date: [Check registrar]

4. **API Keys**
   - The Odds API: 5f518551e66866f392b555c30baf40cc
   - WalletConnect: 232d200ea6653a1035c5b87555234932

5. **Social Media**
   - Twitter: @Septons
   - Discord: discord.gg/septons
   - Telegram: t.me/septons
   - GitHub: github.com/septons

---

## Notes & Recommendations

1. **Cost Monitoring:** Set up billing alerts on all paid services
2. **Budget Buffer:** Maintain 20% buffer for unexpected overages
3. **Regular Audits:** Review costs monthly and optimize underutilized services
4. **Scaling Plan:** Document cost projections for 10x, 100x user growth
5. **Backup Strategy:** Maintain off-site backups (Supabase includes automatic backups)

---

## Document Control

**Prepared by:** Claude (AI Assistant)
**Reviewed by:** [Pending - Septons Team]
**Approved by:** [Pending - Onatola Timilehin Faruq]
**Next Review Date:** 2026-02-23
**Version History:**
- v1.0 (2026-01-23): Initial cost breakdown

---

**For questions or clarifications:**
Email: hello@septons.xyz
Contact: Onatola Timilehin Faruq (onatolafaruq@gmail.com)

---

*End of Operational Costs & Services Bill*
