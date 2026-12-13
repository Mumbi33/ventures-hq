import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True once .env.local (or the hosting provider's environment variables) contain the Supabase URL and public key. */
export const supabaseConfigured = Boolean(url && key && !url.includes("your-project-ref"));

let client: SupabaseClient | null = null;

/** Browser Supabase client. Data access is protected by Row Level Security in the database. */
export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) {
    client = createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}
