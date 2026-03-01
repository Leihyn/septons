# Copy Trading Database Error Fix

## The Error You Encountered

```
Error: Failed to run sql query: ERROR: 42703: column "follower_address" does not exist
```

## Why This Happened

The `copy_trades` table already exists in your Supabase database, but with an incomplete schema. When the first SQL script tried to use `CREATE TABLE IF NOT EXISTS`, it skipped creating the table because it already existed, but the existing table was missing critical columns like:

- `follower_address`
- `trader_address`
- `platform_id`
- `market_id`
- `position`
- `original_amount`
- `copied_amount`
- `allocation_percentage`
- `status`
- `error_message`

## The Solution

I've created a **migration script** (`supabase-copy-trading-migration.sql`) that:

1. ✅ Checks if each table exists before creating it
2. ✅ For existing tables, adds any missing columns
3. ✅ Creates indexes only if they don't exist
4. ✅ Sets up RLS policies properly
5. ✅ Provides feedback messages about what was created/updated

## How to Fix It

### Step 1: Use the Migration Script

1. Open Supabase SQL Editor: https://supabase.com/dashboard
2. Select project: `rrmtzqqooondyufrgzwn`
3. Click "SQL Editor" → "New Query"
4. Copy the **entire contents** of `supabase-copy-trading-migration.sql`
5. Paste into the editor
6. Click "Run"

### Step 2: Check the Messages Tab

After running the script, click the "Messages" tab in the SQL editor. You should see output like:

```
NOTICE: Created simulated_trades table
NOTICE: Created copy_follows table
NOTICE: copy_trades table exists, checking for missing columns
NOTICE: Added follower_address column
NOTICE: Added trader_address column
NOTICE: Added platform_id column
NOTICE: Added market_id column
NOTICE: Added position column
NOTICE: Added original_amount column
NOTICE: Added copied_amount column
NOTICE: Added allocation_percentage column
NOTICE: Added status column
NOTICE: Added error_message column
NOTICE: Added created_at column
```

### Step 3: Verify the Fix

Run this verification query:

```sql
SELECT
    table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'copy_trades'
ORDER BY ordinal_position;
```

You should see all these columns:
- id (uuid)
- copy_follow_id (uuid)
- original_bet_id (uuid)
- copied_bet_id (uuid)
- executed_at (timestamp)
- follower_address (text)
- trader_address (text)
- platform_id (integer)
- market_id (text)
- position (text)
- original_amount (text)
- copied_amount (text)
- allocation_percentage (integer)
- status (text)
- error_message (text)
- created_at (timestamp)

### Step 4: Test Copy Trading

1. Navigate to http://localhost:3000/copy-trading
2. Connect your wallet
3. Verify the page loads without errors
4. Check that stats display (will show 0 initially)
5. Try following a trader from the leaderboard

## What Changed

**Before** (incomplete schema):
```sql
CREATE TABLE copy_trades (
  id UUID PRIMARY KEY,
  copy_follow_id UUID,
  original_bet_id UUID,
  copied_bet_id UUID,
  executed_at TIMESTAMP
);
```

**After** (complete schema):
```sql
CREATE TABLE copy_trades (
  id UUID PRIMARY KEY,
  copy_follow_id UUID,
  original_bet_id UUID,
  copied_bet_id UUID,
  executed_at TIMESTAMP,
  follower_address TEXT,        -- NEW
  trader_address TEXT,           -- NEW
  platform_id INTEGER,           -- NEW
  market_id TEXT,                -- NEW
  position TEXT,                 -- NEW
  original_amount TEXT,          -- NEW
  copied_amount TEXT,            -- NEW
  allocation_percentage INTEGER, -- NEW
  status TEXT,                   -- NEW
  error_message TEXT,            -- NEW
  created_at TIMESTAMP           -- NEW
);
```

## If You Still Get Errors

### Error: "relation already exists"
**Solution**: This is OK - the script handles existing tables. Check the Messages tab for what was actually done.

### Error: "column already exists"
**Solution**: This is OK - the script checks before adding columns. Check the Messages tab.

### Error: "permission denied"
**Solution**: Make sure you're using the correct Supabase project and have admin permissions.

### Copy trading page still shows errors
**Solution**:
1. Clear browser cache and reload
2. Restart dev server: `npm run dev`
3. Check browser console (F12) for specific errors
4. Verify all 3 tables exist:
   ```sql
   SELECT tablename FROM pg_tables
   WHERE schemaname = 'public'
   AND tablename IN ('simulated_trades', 'copy_follows', 'copy_trades');
   ```

## Files to Use

- ✅ **Use this**: `supabase-copy-trading-migration.sql` (handles existing tables)
- ❌ **Don't use**: `supabase-copy-trading-tables.sql` (assumes clean slate)

## Summary

The migration script is **safe to run multiple times**. It will:
- Create tables that don't exist
- Add columns that are missing
- Skip things that already exist
- Provide clear feedback about what it did

You can run it again if needed without any risk of data loss or errors.
