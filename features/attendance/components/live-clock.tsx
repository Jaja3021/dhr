"use client";

import { format } from "date-fns";
import { useServerClock } from "@/hooks/use-server-clock";
import { toManila } from "@/lib/datetime";

export function LiveClock({ serverTimeIso }: { serverTimeIso: string }) {
  const now = useServerClock(serverTimeIso);
  const manila = toManila(now);

  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
        {format(manila, "EEEE, MMMM d, yyyy")}
      </p>
      <p className="mt-1 font-mono text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl md:text-6xl">
        {format(manila, "h:mm:ss a")}
      </p>
    </div>
  );
}
