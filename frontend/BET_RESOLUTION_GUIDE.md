# Bet Resolution Guide

## Why Are My Bets Stuck in "Pending"?

### The Problem

Your simulated bets on **Speed Markets** (and other platforms) show as "pending" because:

1. ✅ **Bet Placed Successfully** - Your bet was recorded in the database
2. ⏰ **Waiting for Maturity** - The bet has a maturity timestamp (e.g., 60 seconds, 5 minutes, 1 hour)
3. ❌ **Auto-Resolution Not Running** - There's no automatic background job resolving bets
4. 📊 **Manual Resolution Required** - You need to call the resolve endpoint to check prices and determine winners

---

## How Bet Resolution Works

### Speed Markets Example:

1. **You Place a Bet**:
   - Direction: UP (you think BTC will go up)
   - Strike Price: $95,000 (current price)
   - Amount: $50 USD
   - Time Frame: 60 seconds
   - Maturity: Current time + 60 seconds

2. **Database Record Created**:
   ```sql
   INSERT INTO speed_simulated_trades (
     follower, asset, direction, amount_usd, strike_price,
     maturity, outcome
   ) VALUES (
     '0x123...', 'BTC', 'UP', 50, 95000,
     '2026-01-24T00:00:00Z', 'pending'
   );
   ```

3. **Resolution Happens When**:
   - Current time > maturity timestamp
   - `/api/speedmarkets/resolve` endpoint is called
   - It fetches current BTC price (e.g., $95,500)
   - Compares: $95,500 > $95,000 → You won!
   - Updates database: `outcome = 'win'`, `pnl_usd = 45` (90% profit)

4. **Dashboard Updates**:
   - Pending count decreases
   - Wins count increases
   - PnL updates
   - Win rate recalculates

---

## How to Resolve Your Bets

### Method 1: Dashboard Button (NEW! ⭐)

The easiest way - just added to your dashboard:

1. Go to **http://localhost:3000/dashboard**
2. Look at the **"Pending"** card (top stats)
3. You'll see a small **🔄 button** next to "Pending"
4. Click it to resolve all pending bets across all platforms
5. See toast notification with results

**Features**:
- ✅ Resolves all 12 platforms at once
- ✅ Shows how many bets were resolved
- ✅ Auto-refreshes your stats
- ✅ Works for Speed Markets, PancakeSwap, Polymarket, and all others

### Method 2: API Endpoint (Manual)

Call the resolve endpoint manually:

```bash
# Resolve ALL platforms at once
curl http://localhost:3000/api/resolve-all

# Or resolve just Speed Markets
curl http://localhost:3000/api/speedmarkets/resolve

# Or just PancakeSwap
curl http://localhost:3000/api/pancakeswap/resolve

# Or just Polymarket
curl http://localhost:3000/api/polymarket/resolve
```

**Example Response**:
```json
{
  "success": true,
  "summary": {
    "totalResolved": 15,
    "totalPending": 3,
    "totalWins": 9,
    "totalLosses": 6,
    "overallWinRate": "60.0%"
  },
  "platforms": {
    "speedmarkets": {
      "resolved": 5,
      "pending": 1,
      "wins": 3,
      "losses": 2,
      "winRate": "60.0%"
    },
    ...
  }
}
```

### Method 3: Browser Console

1. Open http://localhost:3000/dashboard
2. Press F12 (open Dev Tools)
3. Go to Console tab
4. Paste and run:
```javascript
fetch('/api/resolve-all')
  .then(r => r.json())
  .then(data => console.log(data));
```

---

## Platform-Specific Resolution Logic

### Speed Markets (BTC/ETH)

**How it resolves**:
1. Fetches current BTC/ETH prices from CoinGecko or Binance
2. Compares final price vs strike price
3. UP wins if: `finalPrice > strikePrice`
4. DOWN wins if: `finalPrice <= strikePrice`
5. Payout: 1.9x (90% profit on win, -100% on loss)

**Maturity Check**:
- Only resolves bets where `maturity < NOW()`
- Pending bets not yet matured are skipped

### PancakeSwap Prediction

**How it resolves**:
1. Connects to BNB Chain and reads PancakeSwap Prediction contract
2. Gets rounds that have closed (`currentEpoch > betEpoch`)
3. Reads lock price and close price for each round
4. Bull wins if: `closePrice > lockPrice`
5. Bear wins if: `closePrice <= lockPrice`
6. Payout: Based on pool distribution (typically ~1.9-2.0x)

### Polymarket

**How it resolves**:
1. Fetches market data from Polymarket API
2. Checks if market is resolved
3. If resolved, determines winning outcome
4. Updates PnL based on shares owned and final outcome
5. Payout: Shares × $1 if you picked winning outcome

---

## Automatic Resolution (Future Enhancement)

Currently, resolution is **manual**. Here's how to set up automatic resolution:

### Option 1: Browser Extension (Simple)

Create a simple browser extension that calls `/api/resolve-all` every 5 minutes when you have the dashboard open.

### Option 2: Cron Job (Recommended)

**Using Vercel Cron** (for production):

1. Create `/api/cron/resolve-bets/route.ts`:
```typescript
export async function GET(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Call resolve-all
  const response = await fetch(`${process.env.NEXT_PUBLIC_URL}/api/resolve-all`);
  return Response.json(await response.json());
}
```

2. Add to `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/cron/resolve-bets",
    "schedule": "*/5 * * * *"
  }]
}
```

3. Add environment variable:
   - `CRON_SECRET`: Random secret key
   - `NEXT_PUBLIC_URL`: https://septons.xyz

**Using GitHub Actions** (free alternative):

```yaml
# .github/workflows/resolve-bets.yml
name: Resolve Pending Bets
on:
  schedule:
    - cron: '*/5 * * * *' # Every 5 minutes
  workflow_dispatch: # Manual trigger

jobs:
  resolve:
    runs-on: ubuntu-latest
    steps:
      - name: Resolve bets
        run: curl https://septons.xyz/api/resolve-all
```

### Option 3: Desktop Script (Local Development)

Create `scripts/auto-resolve.sh`:
```bash
#!/bin/bash
while true; do
  echo "[$(date)] Resolving bets..."
  curl http://localhost:3000/api/resolve-all
  echo ""
  sleep 300 # 5 minutes
done
```

Run it:
```bash
chmod +x scripts/auto-resolve.sh
./scripts/auto-resolve.sh &
```

---

## Troubleshooting

### "No matured trades to resolve"

**Cause**: All pending bets haven't reached maturity yet.

**Solution**: Wait for the maturity time to pass. Speed Markets typically mature in 60-300 seconds.

### "Unable to fetch prices from any API"

**Cause**: Both CoinGecko and Binance APIs are down or rate-limited.

**Solution**: Wait a few minutes and try again. The resolve endpoint will automatically fall back between APIs.

### "Resolved: 0"

**Cause**: No pending bets, or all pending bets haven't matured yet.

**Solution**: Check your pending count on dashboard. If it's > 0, wait for maturity.

### Bets resolved but dashboard doesn't update

**Cause**: Frontend cache not refreshed.

**Solution**: Click the refresh button (🔄) on the dashboard, or reload the page.

---

## Summary

### Quick Fix (Right Now):

1. ✅ Go to http://localhost:3000/dashboard
2. ✅ Click the 🔄 button next to "Pending" count
3. ✅ See toast notification: "Resolved X bets"
4. ✅ Your stats update automatically

### Long-Term Fix:

Set up automatic resolution using:
- Vercel Cron (recommended for production)
- GitHub Actions (free alternative)
- Custom background worker

### Why This Happens:

- Simulated bets need manual resolution
- No automatic background job is running
- Markets resolve based on real-world data (prices, rounds, outcomes)
- Resolution checks maturity timestamp before updating

---

## Files Reference

- **Resolve All**: `/app/api/resolve-all/route.ts`
- **Speed Markets Resolve**: `/app/api/speedmarkets/resolve/route.ts`
- **Dashboard Button**: `/app/dashboard/page.tsx` (line ~478-495)
- **PancakeSwap Resolve**: `/app/api/pancakeswap/resolve/route.ts`
- **Polymarket Resolve**: `/app/api/polymarket/resolve/route.ts`
