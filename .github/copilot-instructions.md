# Copilot Instructions

## Project shape
- Safa Pokhara is a Next.js 15 App Router app for citizen waste reports and admin review. Routes live under `src/app/`; reusable UI is in `src/components/`; domain types, constants, formatting, validation, and Supabase helpers are in `src/lib/`.
- Pages are Server Components by default: they load the current user/profile and data, then pass serializable props into client components for interactions. Add `"use client"` only where browser APIs, React state, or event handlers are needed.
- Supabase is the service boundary for Auth, PostgreSQL, private Storage, and access control. `src/lib/supabase/server.ts` creates cookie-aware server clients; `client.ts` creates browser clients; `auth.ts` centralizes current profile lookup. Unconfigured Supabase is an intentional local/demo state, and pages generally show `SetupNotice` rather than failing.

## Data and security flows
- Reports use the shared `WasteReport`, `ReportStatus`, and `WasteCategory` types in `src/lib/types.ts`. Keep category/status vocabularies and transitions aligned across `src/lib/constants.ts`, `src/lib/validation.ts`, and SQL checks/policies.
- Report submission in `src/components/ReportForm.tsx` validates first, uploads a photo to private `report-images` at `{userId}/{uuid}.{ext}`, then inserts a pending report. If the database insert fails, it removes the uploaded object. Coordinates must stay within `POKHARA_BOUNDS`.
- Report images are never public: pages request short-lived signed URLs after RLS-authorized reads. Preserve the owner/admin storage policies and avoid exposing service-role credentials.
- Admin access is intentionally layered: `src/middleware.ts`, server-side profile-role checks in admin pages/API routes, and PostgreSQL RLS. Ordinary signup always creates citizens; admin promotion is a manual SQL bootstrap (see `docs/ADMIN_SETUP.md`).
- Status changes must go through `POST /api/admin/reports/[id]/status` and the `update_report_status` Postgres RPC. The RPC locks the report row and writes status history atomically; do not replace this with separate client-side updates. Allowed transitions are defined in `src/lib/constants.ts` and enforced in SQL.
- Schema and security changes belong in `supabase/migrations/001_initial_schema.sql` and `supabase/setup.sql` (keep both aligned); setup details are in `docs/SUPABASE_SETUP.md`.

## UI, maps, and optional AI
- Leaflet accesses browser globals, so render it through `src/components/DynamicMap.tsx` with `ssr: false`; the actual map is `LeafletMap.tsx`. OpenStreetMap tiles are an external runtime dependency.
- Waste classification is optional and server-side at `/api/classify`, using `GEMINI_API_KEY`. The report form must remain usable when Gemini is unavailable; AI only suggests a category and the reporter can correct it.
- Use Tailwind CSS v4 utility classes and the existing civic/editorial design tokens in `src/app/globals.css`. Prefer shared helpers/components such as `StatusBadge`, `format.ts`, and `AppShell` over duplicating presentation logic.

## Developer workflow
- Install dependencies with `npm install`; run locally with `npm run dev`. Configure `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the supported anon-key fallback); `GEMINI_API_KEY` is optional. Never commit secrets.
- Validate changes with `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Tests use Vitest + React Testing Library in `jsdom`; configuration and setup are `vitest.config.ts` and `src/test/setup.ts`.
- The live Supabase/RLS workflow check is separate from unit tests: `node --env-file=.env.local scripts/verify-supabase.mjs`. It creates test accounts/reports in the configured project; use a disposable Supabase project and check its data afterward.
- Browser, Supabase, Gemini, and map-tile behavior depends on external credentials/services; distinguish those integration checks from local type/lint/unit/build checks.
