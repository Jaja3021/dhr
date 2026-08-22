import { requireAdmin } from "@/lib/auth/guards";
import { getReportRows } from "@/features/reports/queries";
import { toCsv } from "@/features/reports/csv";

export async function GET(request: Request) {
  await requireAdmin();

  const { searchParams } = new URL(request.url);
  const rows = await getReportRows({
    employeeId: searchParams.get("employeeId") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    status: searchParams.get("status") ?? undefined,
  });

  const csv = toCsv(rows);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-report-${Date.now()}.csv"`,
    },
  });
}
