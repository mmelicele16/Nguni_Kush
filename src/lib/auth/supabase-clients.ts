import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name} (required when NEXT_PUBLIC_DATA_SOURCE=supabase).`);
  return v;
}

/** Per-request client acting AS the signed-in user (RLS applies). */
export async function createUserClient(): Promise<SupabaseClient> {
  const jar = await cookies();
  return createServerClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Called from a Server Component: cookie writes are ignored; middleware refreshes the session.
        }
      },
    },
  });
}

/**
 * Service-role client. BYPASSES RLS. Server-only, used for registration writes
 * (which must succeed before the user has a session, e.g. while email
 * confirmation is pending) and never reachable from client code.
 */
export function createAdminClient(): SupabaseClient {
  return createClient(need("NEXT_PUBLIC_SUPABASE_URL"), need("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
