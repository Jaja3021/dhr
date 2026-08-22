"use client";

import { useEffect, useState } from "react";

/**
 * Ticks a clock anchored to the server's time, not the browser's. The
 * caller passes the server-rendered timestamp captured at page load; every
 * tick after that is `Date.now() + offset`, so a wrong local system clock
 * never disagrees with what actually gets recorded in the database.
 */
export function useServerClock(serverTimeIso: string) {
  const [offset] = useState(() => new Date(serverTimeIso).getTime() - Date.now());
  const [now, setNow] = useState(() => new Date(Date.now() + offset));

  useEffect(() => {
    const id = setInterval(() => setNow(new Date(Date.now() + offset)), 1000);
    return () => clearInterval(id);
  }, [offset]);

  return now;
}
