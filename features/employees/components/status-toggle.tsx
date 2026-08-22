"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setAccountStatusAction } from "../actions";
import type { AccountStatus } from "@/types/database";

export function StatusToggle({ userId, status }: { userId: string; status: AccountStatus }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const nextStatus: AccountStatus = status === "active" ? "disabled" : "active";

  function handleClick() {
    const confirmed = window.confirm(
      nextStatus === "disabled"
        ? "Disable this account? They will be signed out and unable to log in."
        : "Enable this account? They will regain access immediately.",
    );
    if (!confirmed) return;

    startTransition(async () => {
      const result = await setAccountStatusAction({ userId, status: nextStatus });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(nextStatus === "disabled" ? "Account disabled" : "Account enabled");
      router.refresh();
    });
  }

  return (
    <Button
      size="sm"
      variant={status === "active" ? "outline" : "default"}
      disabled={isPending}
      onClick={handleClick}
    >
      {isPending ? "Please wait…" : status === "active" ? "Disable" : "Enable"}
    </Button>
  );
}
