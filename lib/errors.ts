// Maps stable Postgres RPC error codes (raised via `raise exception 'CODE'`
// in supabase/migrations/0001_init.sql) to copy shown in the UI. The
// database is the authority on *what* is wrong; this only translates it.

const MESSAGES: Record<string, string> = {
  ALREADY_CLOCKED_IN: "You're already timed in for today.",
  NOT_CLOCKED_IN: "You haven't timed in yet, so there's nothing to time out.",
  ACCOUNT_INACTIVE: "Your account is disabled. Contact your administrator.",
  NOT_AUTHORIZED: "You don't have permission to do that.",
  REASON_REQUIRED: "Please enter a reason of at least 10 characters.",
  ATTENDANCE_NOT_FOUND: "That attendance record no longer exists.",
};

export function friendlyErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  for (const code of Object.keys(MESSAGES)) {
    if (raw.includes(code)) return MESSAGES[code];
  }
  if (raw.includes("duplicate key value") || raw.includes("unique_violation")) {
    return "That action conflicts with an existing record. Please refresh and try again.";
  }
  return "Something went wrong. Please try again.";
}
