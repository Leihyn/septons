# Database Setup - Missing Tables

## Issues

### Issue 1: Platform Simulation Tables

6 platforms have broken "Simulate Bet" buttons because their database tables are missing:
- ✅ Drift
- ✅ Azuro
- ✅ Omen (Gnosis)
- ✅ Kalshi
- ✅ Manifold
- ✅ Metaculus

**Status**: ✅ **FIXED** - Tables created and verified

### Issue 2: Copy Trading Tables

Copy trading feature is non-functional because 3 database tables are missing:
- ❌ `simulated_trades` - PancakeSwap copy trading simulation
- ❌ `copy_follows` - User follow relationships
- ❌ `copy_trades` - Executed copy trade records

**Status**: ❌ **REQUIRES SETUP** - SQL script created, needs execution

## Solutions

Execute both SQL scripts to create all missing tables in Supabase.

## Steps

### 1. Open Supabase SQL Editor

1. Go to https://supabase.com/dashboard
2. Select your Septons project (`rrmtzqqooondyufrgzwn`)
3. Click "SQL Editor" in the left sidebar
4. Click "New Query"

### 2. Execute the SQL Scripts

#### Script 1: Platform Simulation Tables (✅ Already Done)

Copy the entire contents of `supabase-missing-tables.sql` and paste into the SQL Editor, then click "Run".

#### Script 2: Copy Trading Tables (⚠️ Required)

Copy the entire contents of `supabase-copy-trading-migration.sql` and paste into the SQL Editor, then click "Run".

**Important**: Use the migration script (`supabase-copy-trading-migration.sql`), not the tables script, as it handles existing tables and adds missing columns.

Or use the Supabase CLI:

```bash
# Install Supabase CLI if you haven't
npm install -g supabase

# Link to your project
supabase link --project-ref rrmtzqqooondyufrgzwn

# Run the migrations
supabase db execute --file supabase-missing-tables.sql
supabase db execute --file supabase-copy-trading-migration.sql
```

### 3. Verify Tables Were Created

Run these verification queries in the SQL Editor:

**Platform Simulation Tables (✅ Already Verified)**:
```sql
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
AND tablename LIKE '%_simulated_trades'
ORDER BY tablename;
```

Expected output should show 8+ tables:
- ✅ `azuro_simulated_trades`
- ✅ `drift_simulated_trades`
- ✅ `gnosis_simulated_trades`
- ✅ `kalshi_simulated_trades`
- ✅ `manifold_simulated_trades`
- ✅ `metaculus_simulated_trades`
- (plus existing tables like `polymarket_simulated_trades`, `speed_simulated_trades`, etc.)

**Copy Trading Tables (⚠️ Verify After Setup)**:
```sql
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('simulated_trades', 'copy_follows', 'copy_trades')
ORDER BY tablename;
```

Expected output:
- ❌ `copy_follows` (needs setup)
- ❌ `copy_trades` (needs setup)
- ❌ `simulated_trades` (needs setup)

### 4. Test Features

**Test Platform Simulate Buttons (✅ Already Working)**:
1. Go to http://localhost:3000/markets
2. Navigate to each platform tab:
   - Drift
   - Azuro
   - Gnosis (Omen)
   - Kalshi
   - Manifold
   - Metaculus
3. Click "Simulate Bet" on any market
4. Verify the modal opens and bet can be placed
5. Check dashboard to see the bets appearing

**Test Copy Trading (⚠️ After Database Setup)**:
1. Go to http://localhost:3000/copy-trading
2. Connect your wallet
3. Verify stats display correctly
4. Try following a top trader from leaderboard
5. Check simulation tab for PancakeSwap
6. Verify no "table does not exist" errors

## What the SQL Script Does

For each platform, it creates:

1. **Table** with appropriate columns for that platform's data
2. **Indexes** on `follower`, `market_id`/`condition_id`, and `outcome` for fast queries
3. **Row Level Security (RLS)** policies allowing:
   - Read access for all users
   - Insert/Update for authenticated users
4. **Unique constraint** to prevent duplicate bets on the same market

## Table Schemas

### Drift (`drift_simulated_trades`)
- Solana-based prediction markets
- Tracks: market_id, symbol, position (Yes/No), amount_usdc, price_at_entry

### Azuro (`azuro_simulated_trades`)
- Multi-chain sports betting
- Tracks: game_id, condition_id, sport, league, odds_at_entry, participants

### Gnosis/Omen (`gnosis_simulated_trades`)
- Gnosis Chain prediction markets
- Tracks: market_id, condition_id, question_id, position, odds_at_entry

### Kalshi (`kalshi_simulated_trades`)
- CFTC-regulated US markets
- Tracks: ticker, event_ticker, title, position (Yes/No), price_at_entry

### Manifold (`manifold_simulated_trades`)
- Play-money prediction markets
- Tracks: market_id, slug, question, position, amount_mana, probability_at_entry

### Metaculus (`metaculus_simulated_trades`)
- Forecasting platform
- Tracks: question_id, title, prediction, community_prediction, amount_points

## Troubleshooting

### Error: "relation already exists"
- Tables already created. Run verification query to confirm.

### Error: "permission denied"
- Make sure you're logged into the correct Supabase project
- Check that you have owner/admin permissions

### Tables created but buttons still not working
- Clear browser cache
- Restart dev server: `npm run dev`
- Check browser console for JavaScript errors
- Verify wallet is connected before clicking "Simulate Bet"

### Simulate still fails with "table does not exist"
- Check table names match exactly (lowercase, underscores)
- Verify you're connected to the correct Supabase project
- Check `.env.local` has correct `NEXT_PUBLIC_SUPABASE_URL`

## After Setup

### Platform Simulations (✅ Complete)

All 12 platforms are fully functional for simulated trading:

✅ Working Platforms:
- PancakeSwap (BSC)
- Polymarket (Polygon)
- Speed Markets (Optimism)
- Overtime (Optimism)
- Limitless (Base)
- SX Bet (SX Network)

✅ Fixed Platforms:
- Drift (Solana)
- Azuro (Multi-chain)
- Omen/Gnosis (Gnosis)
- Kalshi (Hybrid)
- Manifold (Off-chain)
- Metaculus (Off-chain)

### Copy Trading (⚠️ Requires Database Setup)

After executing `supabase-copy-trading-tables.sql`:

✅ Copy Trading Features:
- Follow/unfollow traders
- Allocation percentage settings
- PancakeSwap simulation tracking
- Polymarket simulation tracking
- Copy trade history
- Real-time stats aggregation

## Related Documentation

- **Platform Issues**: See `PLATFORM_ISSUES.md` for status of all features
- **Copy Trading Setup**: See `COPY_TRADING_SETUP.md` for detailed copy trading documentation
- **SQL Scripts**:
  - `supabase-missing-tables.sql` - Platform simulation tables (✅ executed)
  - `supabase-copy-trading-tables.sql` - Copy trading tables (⚠️ needs execution)

## Need Help?

If you encounter any issues:
1. Check browser console for errors (F12 → Console tab)
2. Check server logs: `tail -f /tmp/nextjs-3000.log`
3. Verify Supabase connection: https://supabase.com/dashboard/project/rrmtzqqooondyufrgzwn/settings/api
4. Verify tables exist:
   ```sql
   SELECT tablename FROM pg_tables WHERE schemaname = 'public'
   AND (tablename LIKE '%_simulated_trades' OR tablename IN ('copy_follows', 'copy_trades'))
   ORDER BY tablename;
   ```
5. Open an issue on GitHub with error details
