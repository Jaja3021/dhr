import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";

export default async function SettingsPage() {
  await requireAdminOrRedirect();
  const supabase = await createClient();
  const { data: settings } = await supabase.from("app_settings").select("*").single();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          System-wide attendance configuration.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
          <Field label="Timezone" value={settings?.timezone ?? "Asia/Manila"} />
          <Field label="Work Start Time" value={settings?.work_start_time ?? "08:00"} />
          <Field label="Grace Period" value={`${settings?.grace_minutes ?? 10} minutes`} />
          <Field label="Standard Hours" value={`${settings?.standard_hours ?? 8} hours/day`} />
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        These values are stored for upcoming late-detection and overtime features and aren&apos;t
        yet enforced by the current clock-in/out logic.
      </p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
