import Link from "next/link";

export default function AccountDisabledPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-center dark:bg-zinc-950">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Access disabled</h1>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Your access has been disabled. Contact your administrator if you believe this is a
          mistake.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium hover:underline">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
