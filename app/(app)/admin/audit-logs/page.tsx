import { requireAdminOrRedirect } from "@/lib/auth/guards";
import { getAuditLogs } from "@/features/audit/queries";
import { AuditLogList } from "@/features/audit/components/audit-log-list";

export default async function AuditLogsPage() {
  await requireAdminOrRedirect();
  const logs = await getAuditLogs({ limit: 100 });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit Logs</h1>
        <p className="text-sm text-muted-foreground">
          Every clock-in, clock-out, and correction — immutable and attributed.
        </p>
      </div>

      <AuditLogList rows={logs} />
    </div>
  );
}
