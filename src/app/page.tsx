import Link from "next/link";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { DynamicMap } from "@/components/DynamicMap";
import { SetupNotice } from "@/components/SetupNotice";

export default async function HomePage() {
  const { isConfigured, profile } = await getCurrentUserProfile();

  return (
    <div className="min-h-screen bg-page text-ink">
      {/* Top Navigation */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <Link href="/" className="font-serif text-xl font-semibold text-ink">
              Safa Pokhara
            </Link>
            <p className="text-xs text-muted">
              Pokhara Metropolitan City, Nepal
            </p>
          </div>
          <nav aria-label="Primary" className="flex items-center gap-3">
            <Link
              href="/about"
              className="hidden min-h-[44px] items-center px-3 text-sm font-medium text-ink hover:text-accent sm:inline-flex"
            >
              Scope &amp; Limits
            </Link>
            {profile ? (
              <Link
                href={profile.role === "admin" ? "/admin" : "/dashboard"}
                className="inline-flex min-h-[44px] items-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex min-h-[44px] items-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-12 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {!isConfigured && <SetupNotice />}

        {/* Hero */}
        <section className="grid gap-8 border-b border-border pb-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-wider text-muted">
              Community Waste Reporting &amp; Monitoring · Pokhara
            </p>
            <h1 className="font-serif text-3xl font-semibold leading-tight text-ink sm:text-4xl lg:text-5xl">
              Report Waste. Track Action. Keep Pokhara Clean.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted">
              Safa Pokhara connects residents of Pokhara Metropolitan City with a
              structured reporting workflow and an administrative monitoring
              dashboard. Submit photographs, pin exact locations, and follow
              report status updates in one place.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={profile ? "/report" : "/register"}
                className="inline-flex min-h-[44px] items-center rounded bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover"
              >
                Report Waste
              </Link>
              <Link
                href={profile ? "/map" : "/login"}
                className="inline-flex min-h-[44px] items-center rounded border border-border bg-surface px-5 text-sm font-medium text-ink hover:bg-page"
              >
                {profile ? "View Pokhara Map" : "Citizen Sign In"}
              </Link>
            </div>
          </div>

          <div className="rounded border border-border bg-surface p-6 lg:col-span-5">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Platform Scope &amp; Honest Limits
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              <li className="border-l-2 border-accent pl-3">
                Designed exclusively for Pokhara Metropolitan City, Gandaki
                Province, Nepal.
              </li>
              <li className="border-l-2 border-border pl-3">
                Supports digital reporting and monitoring only — Safa Pokhara
                does not physically collect garbage.
              </li>
              <li className="border-l-2 border-border pl-3">
                Does not guarantee municipal action and makes no claim of
                official municipal approval.
              </li>
              <li className="border-l-2 border-border pl-3">
                A <span className="font-mono text-xs text-ink">Resolved</span>{" "}
                status reflects the administrative record on the platform, not
                independent proof of physical collection.
              </li>
            </ul>
          </div>
        </section>

        {/* How Reporting Works */}
        <section aria-labelledby="how-it-works">
          <h2 id="how-it-works" className="font-serif text-2xl font-semibold text-ink">
            How Reporting Works
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Upload Photo & Details",
                body: "Describe the unmanaged waste and attach a clear JPEG, PNG, or WebP photograph.",
              },
              {
                step: "02",
                title: "Confirm Pokhara Location",
                body: "Use device GPS or place a manual pin directly on the Pokhara OpenStreetMap view.",
              },
              {
                step: "03",
                title: "Select Waste Category",
                body: "Choose Plastic, Organic, Paper, Mixed waste, or Other — with optional AI suggestion when configured.",
              },
              {
                step: "04",
                title: "Track Review Status",
                body: "Follow your report from Pending through Verified, Assigned, Resolved, or Rejected.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded border border-border bg-surface p-5"
              >
                <span className="font-mono text-xs font-medium text-accent">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 font-serif text-lg font-semibold text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Map Overview */}
        <section aria-labelledby="map-overview" className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="map-overview" className="font-serif text-2xl font-semibold text-ink">
                Pokhara Reporting Map
              </h2>
              <p className="mt-1 text-sm text-muted">
                Geographic coverage is constrained to Pokhara Metropolitan City.
                Sign in to view your submitted report markers or submit a new
                report.
              </p>
            </div>
            <Link
              href={profile ? "/map" : "/login"}
              className="text-sm font-medium text-accent underline hover:text-accent-hover"
            >
              {profile ? "Open full map" : "Sign in to view your reports"}
            </Link>
          </div>
          <div className="rounded border border-border bg-surface p-4">
            <DynamicMap mode="view" reports={[]} heightClassName="h-[340px]" />
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface px-4 py-6 text-xs text-muted sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Safa Pokhara · Team POKHARA TOPS (Prativa Secondary School, Grade 9) ·
            ISTS CATALYST 2026
          </p>
          <p>
            Community waste reporting &amp; monitoring platform. No official
            municipal endorsement claimed.
          </p>
        </div>
      </footer>
    </div>
  );
}
