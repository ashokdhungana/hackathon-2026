export function PageSkeleton({ title = "Loading..." }: { title?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label={title}
      className="min-h-screen bg-page px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-[1440px] space-y-6">
        <div className="h-9 w-64 animate-pulse rounded bg-border/60" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-24 animate-pulse rounded border border-border bg-surface" />
          <div className="h-24 animate-pulse rounded border border-border bg-surface" />
          <div className="h-24 animate-pulse rounded border border-border bg-surface" />
        </div>
        <div className="h-72 animate-pulse rounded border border-border bg-surface" />
      </div>
    </div>
  );
}
