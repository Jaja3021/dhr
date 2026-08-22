export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-lg font-semibold tracking-tight">Attendance</p>
          <p className="text-sm text-muted-foreground">Employee time tracking</p>
        </div>
        <div className="rounded-xl border bg-background p-6 shadow-sm sm:p-8">{children}</div>
      </div>
    </div>
  );
}
