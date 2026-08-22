import { SidebarNav } from "./sidebar-nav";
import { Topbar } from "./topbar";
import type { Profile } from "@/types/database";

export function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-background md:flex md:flex-col">
          <div className="px-6 py-6">
            <p className="text-sm font-semibold tracking-tight">Attendance</p>
            <p className="text-xs text-muted-foreground">
              {profile.role === "super_admin" ? "Owner" : profile.role === "admin" ? "Admin" : "Employee"} workspace
            </p>
          </div>
          <SidebarNav role={profile.role} />
        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <Topbar profile={profile} />
          <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8">
            <div className="mx-auto w-full max-w-5xl">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
