# Copy Trading Setup Guide

## Overview

Copy trading allows users to automatically replicate the trades of top performers on Septons. The system has two modes:

1. **Simulation Mode**: Virtual copy trading using real mainnet data (no funds at risk)
2. **Live Mode**: Actual on-chain copy trading through the Copy Trading Vault smart contract

## Current Status

**✅ Frontend**: Complete and functional
- Copy trading dashboard page (`/copy-trading`)
- Vault deposit/withdraw UI
- Follow/unfollow traders
- Simulation tabs for PancakeSwap and Polymarket
- Real-time stats display

**✅ Smart Contract**: Deployed on BSC Testnet
- Copy Trading Vault: `0xf660ae86f4A2EE85CF16d7D8E40F3a34045Ce7B9`
- Features: Time-locked withdrawals, allocation limits, reentrancy protection

**❌ Database**: Missing 3 required tables
- `simulated_trades` - PancakeSwap copy trading simulation
- `copy_follows` - User follow relationships
- `copy_trades` - Executed copy trade records

## Database Schema

### 1. simulated_trades

Stores virtual copy trades for simulation mode (PancakeSwap Prediction).

**Columns**:
- `id`: Primary key
- `follower`: Wallet address of the follower
- `leader`: Wallet address of the trader being copied
- `epoch`: PancakeSwap prediction round number
- `amount`: Bet amount in wei (as string)
- `is_bull`: Boolean (true = bullish, false = bearish)
- `outcome`: 'pending' | 'win' | 'loss'
- `pnl`: Profit/loss in wei (as string, can be negative)
- `simulated_at`: Timestamp when trade was simulated
- `resolved_at`: Timestamp when round resolved

**Indexes**:
- `follower` - Fast lookups by follower
- `leader` - Fast lookups by leader
- `epoch` - Fast lookups by round
- `outcome` - Filter by win/loss/pending

**Unique Constraint**: `(follower, epoch)` - One bet per follower per round

### 2. copy_follows

Tracks which users are following which traders.

**Columns**:
- `id`: UUID primary key
- `follower_id`: UUID foreign key to `users.id`
- `trader_id`: UUID foreign key to `users.id`
- `platform_id`: Integer foreign key to `platforms.id` (nullable)
- `allocation_percentage`: 1-100% of follower's balance to allocate
- `max_bet_amount`: Maximum bet size in wei (as string)
- `is_active`: Boolean (can pause/resume follows)
- `created_at`: Timestamp
- `updated_at`: Timestamp

**Indexes**:
- `follower_id` - Fast lookups by follower
- `trader_id` - Fast lookups by trader
- `is_active` - Filter active follows
- `platform_id` - Filter by platform

**Unique Constraint**: `(follower_id, trader_id, platform_id)` - One follow per trader per platform

**Check Constraint**: `follower_id != trader_id` - Cannot follow yourself

### 3. copy_trades

Records of executed copy trades (live mode).

**Columns**:
- `id`: UUID primary key
- `copy_follow_id`: UUID foreign key to `copy_follows.id`
- `original_bet_id`: UUID foreign key to `bets.id` (the trader's bet)
- `copied_bet_id`: UUID foreign key to `bets.id` (the follower's bet)
- `follower_address`: Wallet address
- `trader_address`: Wallet address
- `platform_id`: Integer foreign key to `platforms.id`
- `market_id`: Market identifier string
- `position`: Position taken (e.g., 'Bull', 'Bear', 'Yes', 'No')
- `original_amount`: Trader's bet amount in wei
- `copied_amount`: Follower's bet amount in wei (scaled by allocation %)
- `allocation_percentage`: Percentage used for this trade
- `status`: 'pending' | 'executed' | 'failed' | 'cancelled'
- `error_message`: Error details if status is 'failed'
- `executed_at`: Timestamp
- `created_at`: Timestamp

**Indexes**:
- `copy_follow_id` - Fast lookups by follow relationship
- `original_bet_id` - Link to trader's original bet
- `copied_bet_id` - Link to follower's copied bet
- `follower_address` - Fast lookups by follower
- `trader_address` - Fast lookups by trader
- `status` - Filter by execution status
- `platform_id` - Filter by platform

## Setup Instructions

### Step 1: Execute SQL Script

1. Open Supabase Dashboard:
   - Go to https://supabase.com/dashboard
   - Select project: `rrmtzqqooondyufrgzwn`

2. Open SQL Editor:
   - Click "SQL Editor" in left sidebar
   - Click "New Query"

3. Execute the migration script:
   - Copy entire contents of `supabase-copy-trading-migration.sql`
   - Paste into SQL Editor
   - Click "Run" button
   - **Important**: Use the migration script, not the tables script, as it handles existing tables

### Step 2: Verify Tables Created

Run this query in the SQL Editor:

```sql
SELECT tablename, schemaname
FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('simulated_trades', 'copy_follows', 'copy_trades')
ORDER BY tablename;
```

Expected output:
```
tablename         | schemaname
------------------|-----------
copy_follows      | public
copy_trades       | public
simulated_trades  | public
```

### Step 3: Check Table Structures

```sql
-- Check simulated_trades structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'simulated_trades'
ORDER BY ordinal_position;

-- Check copy_follows structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'copy_follows'
ORDER BY ordinal_position;

-- Check copy_trades structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'copy_trades'
ORDER BY ordinal_position;
```

### Step 4: Test Copy Trading

1. Navigate to http://localhost:3000/copy-trading
2. Connect your wallet
3. Check if stats display (should show 0 trades initially)
4. Try following a trader from the leaderboard
5. Verify the simulation tab shows correct data structure

## API Endpoints

### Simulation Stats
```bash
GET /api/copy-trading/simulation?stats=true
GET /api/copy-trading/simulation?stats=true&follower=0x...
```

Returns aggregated statistics for all simulated trades.

### Recent Trades
```bash
GET /api/copy-trading/simulation?limit=20&follower=0x...
```

Returns recent simulated trades with details.

### Follow Trader
```bash
POST /api/copy-trade/follow
Body: {
  followerAddress: "0x...",
  traderAddress: "0x...",
  allocationPercentage: 10,
  maxBetAmount: "1000000000000000000", // 1 ETH in wei
  platforms: ["PancakeSwap"]
}
```

### Get Follows
```bash
GET /api/copy-trade/follow?follower=0x...
GET /api/copy-trade/follow?trader=0x...
```

### Copy Trade History
```bash
GET /api/copy-trade/history?follower=0x...
```

## How Simulation Works

1. **Leader Monitoring**: Backend monitors mainnet for top traders' bets
2. **Virtual Execution**: When a leader places a bet, simulate a copy trade
3. **Database Logging**: Record the simulated trade in `simulated_trades`
4. **Resolution**: When the round resolves, calculate virtual PnL
5. **Stats Display**: Aggregate and display stats on the dashboard

## How Live Copy Trading Works

1. **Deposit**: User deposits BNB to the Copy Trading Vault contract
2. **Follow**: User selects traders to follow with allocation percentages
3. **Monitor**: Backend watches for followed traders' bets
4. **Execute**: Backend executor wallet copies the bet proportionally
5. **Record**: Log the copy trade in `copy_trades` table
6. **Withdraw**: User can request withdrawal (1-hour time lock)

## Security Features

- **Time-locked withdrawals**: 1-hour delay prevents flash loan attacks
- **Vault size cap**: 100 BNB max TVL during beta
- **Allocation limits**: Max 50% per trader prevents concentration
- **Reentrancy guard**: OpenZeppelin protection
- **RLS Policies**: Row-level security on all tables
- **Cannot follow yourself**: Database constraint prevents self-copying

## Troubleshooting

### Error: "table does not exist"
**Solution**: Execute the SQL script in Supabase

### Stats show empty/null
**Solution**: Tables exist but no data yet - try following a trader

### "Cannot follow trader"
**Solution**: Check wallet is connected and trader address is valid

### Simulation not updating
**Solution**: Backend monitor may not be running (requires separate backend service)

### Copy trades not executing
**Solution**: Live copy trading requires:
1. Backend executor service running
2. Executor wallet funded with BNB
3. User deposited funds in vault
4. Active PancakeSwap rounds

## Next Steps After Setup

1. **Test Simulation Mode**:
   - Follow a top trader from leaderboard
   - Wait for them to place mainnet bets
   - Verify simulation records appear

2. **Test Live Mode** (Testnet):
   - Deposit testnet BNB to vault
   - Follow a trader
   - Place a test bet as that trader
   - Verify copy trade executes

3. **Monitor Backend Logs**:
   - Check if backend is monitoring mainnet
   - Verify simulation logic is running
   - Check executor wallet activity

## Files Reference

- **SQL Script**: `supabase-copy-trading-tables.sql`
- **Frontend Page**: `app/copy-trading/page.tsx`
- **API Routes**:
  - Simulation: `app/api/copy-trading/simulation/route.ts`
  - Monitor: `app/api/copy-trading/monitor/route.ts`
  - Stats: `app/api/copy-trading/stats/route.ts`
  - Follow: `app/api/copy-trade/follow/route.ts`
  - History: `app/api/copy-trade/history/route.ts`
- **React Hooks**: `lib/queries.ts` (lines 939-951, 956-976)
- **Smart Contract**: Deployed at `0xf660ae86f4A2EE85CF16d7D8E40F3a34045Ce7B9`

## Support

If you encounter issues:
1. Check browser console for errors (F12 → Console)
2. Verify tables exist in Supabase
3. Check `.env.local` has correct Supabase credentials
4. Verify smart contract address is set
5. Test API endpoints directly with curl/Postman
