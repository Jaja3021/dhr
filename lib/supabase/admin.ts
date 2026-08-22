import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// SERVICE ROLE client. `import "server-only"` above makes the build fail
// if any client component (even transitively) imports this module.
//
// Use ONLY for supabase.auth.admin.* calls (create user, ban user, revoke
// sessions, generate invite links). Never use it to read/write application
// tables — those must always go through the RLS-scoped server client so
// authorization is enforced by the database, not by application code.
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
