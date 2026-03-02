import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  throw new Error(
    'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment. ' +
    'Copy .env.example to .env and fill in real values.'
  );
}

// Service-role client — bypasses RLS. Only used server-side by agents.
export const db = createClient(url, key, {
  auth: { persistSession: false },
});
