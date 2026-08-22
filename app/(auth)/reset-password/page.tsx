import { SetPasswordForm } from "@/features/auth/components/set-password-form";

export default function ResetPasswordPage() {
  return (
    <div>
      <h1 className="mb-2 text-xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        This link is single-use. Set a new password to continue.
      </p>
      <SetPasswordForm />
    </div>
  );
}
