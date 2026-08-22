import { requireActiveUserOrRedirect } from "@/lib/auth/guards";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireActiveUserOrRedirect();
  return <AppShell profile={profile}>{children}</AppShell>;
}
