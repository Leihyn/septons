import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL ?? 'http://localhost:54321';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'stub-key';

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.warn(
    '[Supabase] SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set. ' +
    'DB calls will fail. Set real values in .env to enable persistence.'
  );
}

// Service-role client — bypasses RLS. Only used server-side by agents.
export const db = createClient(url, key, {
  auth: { persistSession: false },
});
