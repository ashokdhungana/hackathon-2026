import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { AppShell } from "@/components/AppShell";

export default async function AboutPage() {
  const { isConfigured, profile } = await getCurrentUserProfile();

  return (
    <AppShell profile={profile} isConfigured={isConfigured}>
      <div className="max-w-3xl space-y-8">
        <header className="border-b border-border pb-4">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Project Scope, Privacy &amp; Limitations
          </h1>
          <p className="mt-2 text-sm text-muted">
            Safa Pokhara — ISTS CATALYST 2026 · Team POKHARA TOPS
          </p>
        </header>

        <section className="space-y-3 rounded border border-border bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            What Safa Pokhara Does
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Safa Pokhara is a community waste reporting and monitoring platform
            built exclusively for Pokhara Metropolitan City, Gandaki Province,
            Nepal. Residents can submit waste reports with photographs,
            descriptions, and verified coordinates, while administrators can
            review reports, update statuses, and monitor recurring reporting
            locations.
          </p>
        </section>

        <section className="space-y-3 rounded border border-border bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Known Limitations
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted">
            <li>
              Safa Pokhara does not physically collect garbage or dispatch
              cleanup crews.
            </li>
            <li>
              Submitting a report does not guarantee municipal or administrative
              action.
            </li>
            <li>
              A status of <code className="font-mono text-ink">Resolved</code>{" "}
              records an administrative update on the platform and does not
              independently prove physical waste collection occurred.
            </li>
            <li>
              Optional AI waste-category suggestions may be inaccurate and
              always allow manual user correction.
            </li>
            <li>
              Safa Pokhara is a student hackathon project and makes no claim of
              official municipal approval or partnership.
            </li>
          </ul>
        </section>

        <section className="space-y-3 rounded border border-border bg-surface p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Photo Privacy &amp; Security Model
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Uploaded waste photographs are stored in a private Supabase Storage
            bucket (<code className="font-mono text-ink">report-images</code>).
            Citizens can read and manage only their own reports and photos,
            while authorized administrators can review all submitted reports
            via Row Level Security and short-lived signed URLs.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
