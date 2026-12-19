# Safa Pokhara

**Report Waste. Track Action. Keep Pokhara Clean.**

- **Live Deployment:** https://pokhara-tops-hackathon-2026.vercel.app
- **Demo Video & Photos (Google Drive):** https://drive.google.com/drive/folders/1XWmxnR1aBP1pFV_iPD4Q9Z6AA_0EfFQ0?usp=sharing (also included in [assets/safa-pokhara-demo.mp4](assets/safa-pokhara-demo.mp4), `assets/screenshots/`, and `docs/screenshots/`)

Safa Pokhara is an AI-assisted community waste reporting and monitoring platform built for **Pokhara Metropolitan City, Gandaki Province, Nepal** by Team **POKHARA TOPS** (Prativa Secondary School, Grade 9) for **ISTS CATALYST 2026**.

---

## Problem Statement

Pokhara faces challenges related to unmanaged waste in public spaces, roadsides, and community areas. Residents may notice unmanaged waste but lack a simple, centralized way to report its exact location and monitor what happens after reporting. Without organized reporting and tracking, it is difficult to identify recurring reporting areas or follow report progress.

## Proposed Solution

Safa Pokhara connects citizens, waste reports, and an administrative monitoring dashboard in one web platform:
- Citizens submit waste reports with photographs, descriptions, and Pokhara-bounded GPS or manual map coordinates.
- An optional server-side AI vision route suggests a waste category (`Plastic`, `Organic`, `Paper`, `Mixed waste`, `Other`), which citizens can always accept or manually correct.
- Citizens track their own reports through `Pending`, `Verified`, `Assigned`, `Resolved`, and `Rejected` statuses.
- Administrators review all reports, inspect private photographs via signed URLs, update statuses atomically, and monitor reporting statistics and recurring areas on an interactive Pokhara map.

---

## Features Implemented in Code

- **Landing Page (`/`) & Scope Page (`/about`)**: Project overview, reporting steps, Pokhara Leaflet map preview, and explicit platform limitations.
- **Three-Role Authentication & Account Management (`/register`, `/login`, `/reset-password`, `/pending-approval`, `/unauthorized`, `/auth/callback`)**:
  - **Citizen:** Registers directly with immediate `approved` status; accesses `/dashboard`, `/report`, `/reports/[id]`, and `/map`.
  - **Problem Solver:** Applies during signup (`requested_role = problem_solver`), starts in `pending` account status (blocked at `/pending-approval`), and accesses `/solver` and `/solver/reports/[id]` only after an Administrator approves the account.
  - **Administrator:** Never available via public signup; promoted via documented SQL (`docs/ADMIN_SETUP.md`) and accesses `/admin` and `/admin/reports/[id]`.
  - **Logout & Session Security:** Real Supabase session termination, `Cache-Control: no-store` on protected routes, password visibility toggle, confirm-password validation, and password reset flow.
- **Problem Solver Workspace (`/solver`, `/solver/reports/[id]`, `/api/solver/reports/[id]/progress`)**: Approved solvers view assigned waste reports, update progress, and submit completion evidence (optional photo + note) to mark reports `Resolved`.
- **Protected Admin System (`/admin`, `/admin/reports/[id]`, `/api/admin/solvers/[id]`, `/api/admin/reports/[id]/assign`, `/api/admin/reports/[id]/status`)**: Three-layer protection (middleware, server-side role/status lookup, PostgreSQL RLS), solver application approval/rejection/suspension, solver assignment, search & filters, real-data statistics, and atomic status transitions.
- **Automatic Escalation for Repeated Unresolved Reports (`003_auto_escalation.sql`)**: Database trigger (`auto_escalate_repeated_report`) automatically raises priority (`Escalated 2x`, `Urgent 3x+`) when a new report matches an unresolved report by the same user or within ~150m in Pokhara, sorting urgent items to the top of Admin and Solver queues.

---

## Technology Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4 (Swiss Utility civic-editorial theme, `Source Serif 4` & `DM Sans` via `next/font`)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Private Storage, Row Level Security) via `@supabase/ssr` and `@supabase/supabase-js`
- **Mapping:** Leaflet (`leaflet`) + OpenStreetMap tiles
- **Icons:** `lucide-react`
- **Testing:** Vitest + React Testing Library (`jsdom`)
- **Optional Runtime AI:** Google Gemini Vision API (`gemini-3.8-flash`) via server-side `/api/classify`

---

## System Architecture

```mermaid
flowchart LR
  Browser["Browser (Citizen / Solver / Admin)<br/>Next.js React UI + Leaflet OSM"] --> Middleware["Next.js Middleware<br/>Role & Account Status Guard"]
  Middleware --> AppRoutes["Next.js App Router & API Routes<br/>/dashboard, /report, /solver, /admin"]
  AppRoutes -->|"Supabase SSR + RLS"| SupabaseDB["Supabase PostgreSQL<br/>profiles, reports, report_status_history<br/>+ Auto-Escalation Trigger"]
  AppRoutes -->|"Private Bucket + Signed URLs"| SupabaseStorage["Supabase Storage<br/>report-images (private)"]
  AppRoutes -->|"Server-side only (GEMINI_API_KEY)"| Gemini["Google Gemini Vision API<br/>(gemini-3.8-flash)"]
```

- **Frontend → Backend:** Browser interacts with Next.js App Router pages and server-side API routes (`/api/classify`, `/api/admin/**`, `/api/solver/**`).
- **Auth & Security:** `src/middleware.ts` validates Supabase sessions and redirects unapproved/unauthorized roles; PostgreSQL triggers (`handle_new_user`, `prevent_profile_role_escalation`, `auto_escalate_repeated_report`) and Row Level Security enforce access rules in the database.
- **Storage & AI:** Uploaded photos go to the private `report-images` bucket and are read via short-lived signed URLs; `GEMINI_API_KEY` never leaves the server.

---

## Local Development & Installation

```bash
git clone https://github.com/ashokdhungana/pokhara-tops-hackathon-2026.git
cd pokhara-tops-hackathon-2026
npm install
cp .env.example .env.local
```

### Environment Variables (`.env.local`)

| Variable | Scope | Required | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (browser + server) | Yes (for live DB/Auth) | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public (browser + server) | Yes (for live DB/Auth) | Supabase Publishable / Anon key |
| `GEMINI_API_KEY` | Server-only (`api/classify`) | No (optional) | Google Gemini API key for image classification |

Never commit `.env.local` or put `service_role` keys in client-side code.

Run the development server:

```bash
npm run dev
```

Run checks and tests:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Supabase, Database & Admin Setup

- **Database & RLS Setup:** See [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) and run `supabase/setup.sql` (or `supabase/migrations/001_initial_schema.sql`) in the Supabase SQL Editor.
- **Photo Privacy Model:** Report photos are stored in a private `report-images` bucket (`public = false`) under `{user_id}/{uuid}.{ext}`. Citizens can read only their own photos; admins can read all photos via `public.is_admin()`. Photos are displayed via short-lived signed URLs.
- **First Admin Bootstrap:** See [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md). Ordinary signup always creates a `citizen` role. Promote the first admin via SQL Editor only.
- **Deployment:** See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel environment variables and Supabase Auth redirect URL configuration.

---

## Known Limitations

- Safa Pokhara does **not** physically collect garbage and does **not** guarantee municipal action.
- A report status of `Resolved` represents an administrative record on the platform and does **not** independently prove physical waste collection occurred.
- Safa Pokhara makes no claim of official municipal approval or partnership.
- AI waste-category suggestions (when `GEMINI_API_KEY` is configured) may be inaccurate and always allow manual correction.
- Live Supabase database/auth round-trips and Vercel deployment require `.env.local` credentials and external account setup (not yet run in this environment).

---

## Team Information

- **Team Name:** POKHARA TOPS (`8PS4P8` / `CAT-9KX8`)
- **School:** Prativa Secondary School (Grade 9), Pokhara, Nepal
- **Members:** Ashok Dhungana (Team Lead), Kushal Adhikari, Saurab KC

---

## AI Usage Disclosure

We used the following AI tools during preparation and project development. Their contributions will be disclosed honestly according to their actual use.

### 1. ChatGPT (OpenAI)
- Understanding hackathon rules and requirements.
- General learning and preparation guidance.
- GitHub repository setup guidance.
- Documentation guidance.

### 2. Claude (Anthropic)
- AI assistance for learning, problem-solving, and development-related tasks where used.
- Specific contributions will be documented accurately.

### 3. Perplexity AI
- Research assistance and information gathering where used.
- Reviewing external information and sources.
- Relevant sources will be credited in the project documentation.

### 4. Google Gemini
- AI assistance for learning, research, and project-related tasks where used.
- Specific contributions will be documented accurately.
- **Runtime Application Feature (Optional):** Google Gemini Vision API (`gemini-2.0-flash`) is integrated server-side in `src/app/api/classify/route.ts` to suggest waste categories when `GEMINI_API_KEY` is configured.

### 5. Google Antigravity
- Used as an AI-assisted development environment (powered by Gemini models).
- Assisted with scaffolding the Next.js App Router application, TypeScript/Tailwind UI components, Supabase SQL schema and RLS policies, Vitest unit/component tests, browser QA verification, and documentation (`README.md`, `brief.md`, `documentation.pdf`, `presentation.pdf`).

## Open-Source Resources

- Next.js, React, TypeScript, Tailwind CSS
- Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- Leaflet & OpenStreetMap contributors
- Lucide Icons (`lucide-react`)
- Vitest & React Testing Library

## Transparency

We are committed to honestly disclosing all AI tools, external resources, and contributions used in this project.

AI assistance does not replace the team's responsibility. Team members are responsible for understanding the implementation, testing the project, and presenting their work accurately.

All disclosures will reflect the actual contributions made by each tool and will follow the organisers' rules.
