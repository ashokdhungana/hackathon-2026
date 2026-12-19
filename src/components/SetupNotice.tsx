import Link from "next/link";

export function SetupNotice() {
  return (
    <div
      role="status"
      className="rounded border border-warning/40 bg-surface p-4 text-sm text-ink"
    >
      <p className="font-medium text-warning">
        Supabase configuration required for live database and authentication
      </p>
      <p className="mt-1 text-muted">
        Add <code className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
        and{" "}
        <code className="font-mono text-xs">
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
        </code>{" "}
        to <code className="font-mono text-xs">.env.local</code>, then run{" "}
        <code className="font-mono text-xs">supabase/setup.sql</code> in the
        Supabase SQL Editor. See{" "}
        <Link href="/about" className="underline hover:text-accent">
          project limits &amp; setup
        </Link>{" "}
        or <code className="font-mono text-xs">docs/SUPABASE_SETUP.md</code>.
      </p>
    </div>
  );
}
