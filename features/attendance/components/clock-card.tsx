import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDuration, formatTime, elapsedMinutesSince } from "@/lib/datetime";
import type { Attendance } from "@/types/database";
import { LiveClock } from "./live-clock";
import { ClockButton } from "./clock-button";
import { StatusBadge } from "./status-badge";

export function ClockCard({ today }: { today: Attendance | null }) {
  const serverTimeIso = new Date().toISOString();
  const status = today?.status ?? null;

  return (
    <Card>
      <CardContent className="p-4 sm:p-6 md:p-8">
        <LiveClock serverTimeIso={serverTimeIso} />

        <div className="mt-4">
          {status === "working" && today ? (
            <StatusBadgeLine
              label="Currently working"
              minutes={elapsedMinutesSince(today.time_in)}
            />
          ) : status === "completed" ? (
            <p className="text-sm text-muted-foreground">
              <StatusInline status="completed" /> · {formatDuration(today?.total_minutes)} today
            </p>
          ) : status === "incomplete" ? (
            <p className="text-sm text-muted-foreground">
              <StatusInline status="incomplete" /> · missing time out
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Not yet timed in</p>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <TimeStat label="Time In" value={formatTime(today?.time_in)} />
          <TimeStat label="Time Out" value={formatTime(today?.time_out)} />
        </div>

        <div className="mt-6">
          {status === "working" ? (
            <ClockButton mode="out" />
          ) : status === "completed" || status === "incomplete" ? (
            <Button size="lg" className="h-14 w-full text-base font-medium" disabled variant="outline">
              Time In
            </Button>
          ) : (
            <ClockButton mode="in" />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function TimeStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-3 py-3 sm:px-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 truncate font-mono text-lg font-medium tabular-nums sm:text-xl">{value}</p>
    </div>
  );
}

function StatusInline({ status }: { status: "completed" | "incomplete" }) {
  return <StatusBadge status={status} className="inline-flex" />;
}

function StatusBadgeLine({ label, minutes }: { label: string; minutes: number }) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const elapsed = h > 0 ? `${h}h ${m}m` : `${m}m`;
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
      <span className="font-medium text-foreground">{label}</span>
      <span>· {elapsed} elapsed</span>
    </p>
  );
}
