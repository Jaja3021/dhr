"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { clockInAction, clockOutAction } from "../actions";
import { friendlyErrorMessage } from "@/lib/errors";

export function ClockButton({ mode }: { mode: "in" | "out" }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    startTransition(async () => {
      const result = mode === "in" ? await clockInAction({}) : await clockOutAction({});
      if (!result.ok) {
        toast.error(friendlyErrorMessage(new Error(result.error)));
        router.refresh();
        return;
      }
      toast.success(mode === "in" ? "Timed in successfully" : "Timed out successfully");
      router.refresh();
    });
  }

  return (
    <Button
      size="lg"
      className="h-14 w-full text-base font-medium"
      variant={mode === "in" ? "default" : "outline"}
      disabled={isPending}
      onClick={handleClick}
    >
      {isPending ? "Please wait…" : mode === "in" ? "Time In" : "Time Out"}
    </Button>
  );
}
