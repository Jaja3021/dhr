import { cn } from "@/lib/utils";
import type { RosterStatus } from "@/types/database";

const CONFIG: Record<RosterStatus, { label: string; dot: string; text: string }> = {
  working: { label: "Working", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400" },
  completed: { label: "Completed", dot: "bg-zinc-400", text: "text-zinc-600 dark:text-zinc-400" },
  incomplete: { label: "Incomplete", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400" },
  absent: { label: "Absent", dot: "bg-rose-500", text: "text-rose-700 dark:text-rose-400" },
};

export function StatusBadge({ status, className }: { status: RosterStatus; className?: string }) {
  const c = CONFIG[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium", c.text, className)}>
      <span className={cn("h-2 w-2 rounded-full", c.dot)} aria-hidden />
      {c.label}
    </span>
  );
}
