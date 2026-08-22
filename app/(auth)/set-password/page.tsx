import { SetPasswordForm } from "@/features/auth/components/set-password-form";

export default function SetPasswordPage() {
  return (
    <div>
      <h1 className="mb-2 text-xl font-semibold tracking-tight">Welcome</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Set a password for your new account to get started.
      </p>
      <SetPasswordForm />
    </div>
  );
}
