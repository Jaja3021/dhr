"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteEmployeeAction } from "../actions";

export function DeleteEmployeeButton({ userId, name }: { userId: string; name: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    const confirmed = window.confirm(
      `Permanently delete ${name}? This cannot be undone. Employees with attendance history can't be deleted — disable the account instead.`,
    );
    if (!confirmed) return;

    startTransition(async () => {
      const result = await deleteEmployeeAction({ userId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${name} deleted`);
      router.refresh();
    });
  }

  return (
    <Button
      size="icon-sm"
      variant="ghost"
      disabled={isPending}
      onClick={handleClick}
      title="Delete employee"
      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
