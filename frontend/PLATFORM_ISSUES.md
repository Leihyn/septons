# Platform Issues & Solutions

## ✅ FIXED: Speed Markets Not Showing on Dashboard

**Issue**: Placed a bet on Speed Markets but it doesn't appear on the dashboard.

**Root Cause**: The dashboard stats hook expected all APIs to return `{ stats: {...} }` but Speed Markets returns stats directly at root level.

**Solution**: Updated `lib/queries.ts` → `usePlatformSimulationStats()` to handle both response formats.

**Status**: ✅ Fixed - Commit `991f6c4` - Deployed

---

## ⚠️ ISSUE: Overtime (Sports) Markets - No Markets Available

**Issue**: "No markets on sports market" - The Sports/Overtime tab shows no markets.

**Root Cause**: Overtime uses The Odds API which requires an API key (`ODDS_API_KEY`) that is not configured.

**File**: `app/api/overtime/route.ts:165-168`

**Solution Options**:

### Option 1: Get The Odds API Key (Recommended for Live Data)
1. Sign up at https://the-odds-api.com/
2. Get your free API key (500 requests/month free tier)
3. Add to `.env.local`:
   ```env
   ODDS_API_KEY=your_api_key_here
   ```
4. Restart dev server

### Option 2: Add Mock Data Fallback (For Testing)
Modify `app/api/overtime/route.ts` to return mock sports markets when API key is missing.

**Temporary Workaround**: The platform is functional, it just needs live sports data configured.

---

## ✅ FIXED: Simulate Buttons Not Working on 6 Platforms

**Affected Platforms**:
- ✅ Drift
- ✅ Azuro
- ✅ Omen (Gnosis)
- ✅ Kalshi
- ✅ Manifold
- ✅ Metaculus

**Issue**: "Simulate bet" button was not working due to missing database tables.

**Root Cause**: The platforms didn't have their `*_simulated_trades` tables in Supabase. When users clicked "Simulate Bet," the API tried to insert into non-existent tables and failed.

**Solution Implemented**:
1. Created `supabase-missing-tables.sql` with complete table schemas
2. Executed SQL script in Supabase to create all 6 missing tables:
   - `drift_simulated_trades`
   - `azuro_simulated_trades`
   - `gnosis_simulated_trades`
   - `kalshi_simulated_trades`
   - `manifold_simulated_trades`
   - `metaculus_simulated_trades`

**Status**: ✅ Fixed - All APIs tested and returning data successfully

---

## ✅ VERIFIED: Limitless - Working Correctly

**Status**: ✅ Limitless API is working correctly

**Verification**: Tested API endpoint successfully returns stats. The `limitless_simulated_trades` table exists and is accessible.

**Note**: If simulate button appears non-functional in browser, verify:
1. Wallet is connected
2. Market status is 'open' (not 'closed' or 'resolved')
3. Browser console for any JavaScript errors

---

## ⚠️ ISSUE: Copy Trading - Missing Database Tables

**Issue**: Copy trading page loads but cannot track follows or simulations.

**Root Cause**: Three critical database tables are missing:
1. `simulated_trades` - For PancakeSwap copy trading simulation
2. `copy_follows` - For tracking which users follow which traders
3. `copy_trades` - For tracking executed copy trades

**Files Affected**:
- `app/api/copy-trading/simulation/route.ts:31-35` - Queries `simulated_trades` table
- `app/api/copy-trading/monitor/route.ts:42-46` - Queries `simulated_trades` table
- `app/api/copy-trade/follow/route.ts:73-78` - Queries `copy_follows` table
- `app/api/copy-trade/history/route.ts:58-60` - Queries `copy_trades` table

**Solution**: Execute the migration script to create/update tables

### Steps to Fix:

1. **Open Supabase SQL Editor**:
   - Go to https://supabase.com/dashboard
   - Select your Septons project (`rrmtzqqooondyufrgzwn`)
   - Click "SQL Editor" in the left sidebar
   - Click "New Query"

2. **Execute the Migration Script**:
   - Copy the entire contents of `supabase-copy-trading-migration.sql`
   - Paste into the SQL Editor
   - Click "Run"
   - **Note**: This script handles both new table creation and updating existing tables

3. **Verify Tables Were Created**:
   ```sql
   SELECT tablename
   FROM pg_tables
   WHERE schemaname = 'public'
   AND tablename IN ('simulated_trades', 'copy_follows', 'copy_trades')
   ORDER BY tablename;
   ```

4. **Test Copy Trading**:
   - Go to `/copy-trading` page
   - Check if stats display correctly
   - Try following a trader from the leaderboard
   - Verify simulation tab shows data

**Status**: ❌ **Requires Database Setup** - SQL script created, needs execution

---

## Summary

### Working ✅
- **Dashboard multi-platform support**: Shows all platforms with bets
- **NFT Minting**: Fixed double-mint prompt, added success notifications
- **Speed Markets**: Fixed stats display
- **PancakeSwap**: Fully functional
- **Polymarket**: Fully functional
- **Limitless**: API working correctly
- **Drift**: Database table created, API working
- **Azuro**: Database table created, API working
- **Omen (Gnosis)**: Database table created, API working
- **Kalshi**: Database table created, API working
- **Manifold**: Database table created, API working
- **Metaculus**: Database table created, API working
- **Modal scrolling**: All modals scroll properly
- **Platform tabs**: All 12 tabs accessible with horizontal scroll

### Configured ✅
- **Overtime (Sports)**: ODDS_API_KEY configured (key: 5f518551e66866f392b555c30baf40cc)

### Requires Database Setup ❌
- **Copy Trading**: Missing 3 database tables (`simulated_trades`, `copy_follows`, `copy_trades`)
  - SQL script created: `supabase-copy-trading-tables.sql`
  - Execute script in Supabase SQL Editor to enable copy trading

### Needs Testing ❓
- **All simulate buttons**: Test in browser to confirm end-to-end functionality

---

## Quick Fix Checklist

### To Get Sports Markets Working:
1. Visit https://the-odds-api.com/
2. Sign up for free account
3. Copy your API key
4. Add to `.env.local`: `ODDS_API_KEY=your_key_here`
5. Restart: `PORT=3001 npm run dev`

### To Fix Simulate Buttons:
1. Open browser console (F12)
2. Click "Place simulated bet" on affected platforms
3. Report the error message shown
4. Likely need to create missing database tables in Supabase

### To Enable Copy Trading:
1. Open Supabase SQL Editor (https://supabase.com/dashboard)
2. Select project `rrmtzqqooondyufrgzwn`
3. Click "SQL Editor" → "New Query"
4. Copy contents of `supabase-copy-trading-migration.sql`
5. Paste and click "Run"
6. Check the Messages tab for success confirmations
7. Verify tables created:
   ```sql
   SELECT tablename, COUNT(*) as column_count
   FROM information_schema.columns
   WHERE table_schema = 'public'
   AND table_name IN ('simulated_trades', 'copy_follows', 'copy_trades')
   GROUP BY tablename;
   ```
8. Navigate to `/copy-trading` to test

---

## Files to Check

- **Dashboard**: `app/dashboard/page.tsx`
- **Stats Hooks**: `lib/queries.ts`
- **Overtime API**: `app/api/overtime/route.ts`
- **Platform Cards**: `components/*/Market Card.tsx`
- **Simulate APIs**: `app/api/*/simulate/route.ts`
- **Copy Trading Page**: `app/copy-trading/page.tsx`
- **Copy Trading APIs**:
  - `app/api/copy-trading/simulation/route.ts`
  - `app/api/copy-trading/monitor/route.ts`
  - `app/api/copy-trading/stats/route.ts`
  - `app/api/copy-trade/follow/route.ts`
  - `app/api/copy-trade/history/route.ts`
- **Database Setup**:
  - `supabase-missing-tables.sql` (platform simulation tables)
  - `supabase-copy-trading-tables.sql` (copy trading tables)
- **Environment**: `.env.local`
