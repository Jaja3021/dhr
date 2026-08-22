import { requireActiveUserOrRedirect } from "@/lib/auth/guards";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { SetPasswordForm } from "@/features/auth/components/set-password-form";
import { Separator } from "@/components/ui/separator";

export default async function ProfilePage() {
  const profile = await requireActiveUserOrRedirect();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">Manage your account details.</p>
      </div>

      <ProfileForm profile={profile} />

      <Separator className="max-w-md" />

      <div className="max-w-md space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Change Password</h2>
          <p className="text-sm text-muted-foreground">Choose a new password for your account.</p>
        </div>
        <SetPasswordForm />
      </div>
    </div>
  );
}
