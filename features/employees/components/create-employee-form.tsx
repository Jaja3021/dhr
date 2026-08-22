"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createEmployeeAction } from "../actions";
import { createEmployeeSchema } from "../schemas";

function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => chars[n % chars.length]).join("");
}

export function CreateEmployeeForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"employee" | "admin">("employee");
  const [password, setPassword] = useState(() => generatePassword());
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = createEmployeeSchema.safeParse({ fullName, email, role, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    startTransition(async () => {
      const result = await createEmployeeAction(parsed.data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCreated({ email: result.email, password: result.password });
    });
  }

  async function handleCopy() {
    if (!created) return;
    await navigator.clipboard.writeText(
      `Email: ${created.email}\nPassword: ${created.password}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (created) {
    return (
      <div className="max-w-md space-y-5">
        <div className="rounded-lg border bg-muted/30 p-5">
          <p className="text-sm font-medium">Account created</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Share these credentials with the employee directly. They&apos;ll be required to set
            their own password the first time they sign in.
          </p>

          <div className="mt-4 space-y-2 rounded-md border bg-background p-3 font-mono text-sm break-all">
            <p>
              <span className="text-muted-foreground">Email:</span> {created.email}
            </p>
            <p>
              <span className="text-muted-foreground">Password:</span> {created.password}
            </p>
          </div>

          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={handleCopy}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy credentials"}
          </Button>
        </div>

        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setCreated(null);
              setFullName("");
              setEmail("");
              setPassword(generatePassword());
            }}
          >
            Create another
          </Button>
          <Button
            type="button"
            onClick={() => {
              router.push("/admin/employees");
              router.refresh();
            }}
          >
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-5">
      <div className="space-y-2">
        <Label htmlFor="fullName">Full Name</Label>
        <Input
          id="fullName"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Juan Dela Cruz"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="juan@company.com"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="role">Role</Label>
        <Select value={role} onValueChange={(v) => setRole(v as "employee" | "admin")}>
          <SelectTrigger id="role" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="employee">Employee</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Temporary Password</Label>
        <div className="flex gap-2">
          <Input
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-w-0 font-mono"
            required
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setPassword(generatePassword())}
            title="Generate a new password"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Give this to the employee yourself. They&apos;ll be asked to set their own password on
          first login.
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Creating…" : "Create User"}
      </Button>
    </form>
  );
}
