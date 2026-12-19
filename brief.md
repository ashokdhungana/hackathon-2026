# Safa Pokhara — ISTS CATALYST Hackathon Brief

> **Tagline:** Report Waste. Track Action. Keep Pokhara Clean.

---

## 1. Project Information

- **Project Name:** Safa Pokhara
- **Tagline:** Report Waste. Track Action. Keep Pokhara Clean.
- **Project Category:** Software
- **Geographical Scope:** Pokhara Metropolitan City, Gandaki Province, Nepal, exclusively.
- **Project Description:**  
  Safa Pokhara is an AI-assisted community waste reporting and monitoring platform designed to help residents report unmanaged waste in Pokhara and help administrators review, monitor and track reported waste locations.
- **Main Idea:**  
  Connect citizens, waste reports and an administrative monitoring dashboard through one platform.

---

## 2. Team Information

- **Team Name:** POKHARA TOPS
- **Catalyst Team Code:** `8PS4P8`
- **Catalyst Teams Registration Number:** `CAT-9KX8`
- **Team Size:** 3
- **Team Members:**
  1. Ashok Dhungana (Team Lead)
  2. Kushal Adhikari
  3. Saurab KC
- **School:** PRATIVA SECONDARY SCHOOL
- **Grade:** 9
- **Team Lead Contact:** `[CONFIRM WITH TEAM BEFORE FINAL SUBMISSION]`

---

## 3. Problem Statement

Pokhara faces challenges related to unmanaged waste in public spaces, roadsides and other community areas. Residents may notice waste but lack a simple, centralized way to report its location and monitor what happens after reporting.

Without organized reporting and monitoring, it can be difficult to identify recurring problems, track report progress and understand where attention may be needed.

Safa Pokhara aims to improve community-level reporting and monitoring through a digital platform.

> **Evidence / Field Observations:** `[TO BE CONFIRMED BY TEAM: Add local observations or interviews if gathered. No official municipal statistics are claimed.]`

---

## 4. Proposed Solution

Safa Pokhara is a web-based platform where:

- Citizens can submit waste reports with photographs and descriptions.
- Reports include GPS coordinates or manually selected locations within Pokhara.
- An optional AI service suggests a waste category, and citizens can accept or manually correct it.
- Reports are displayed on an interactive OpenStreetMap view of Pokhara.
- Citizens can track the status of their submitted reports (`Pending`, `Verified`, `Assigned`, `Resolved`, `Rejected`).
- Administrators can review reports, inspect private photographs via signed URLs, update statuses atomically, and monitor reporting statistics and recurring areas.

**Important Scope Clarification:**  
Safa Pokhara supports community waste reporting and monitoring only. It does **not** physically collect waste, does **not** guarantee municipal action, and makes no claim of official municipal approval.

---

## 5. Actual Implementation & Technologies Used

### Technologies Implemented
- **Frontend & Full-Stack Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Styling & Typography:** Tailwind CSS v4, `Source Serif 4` and `DM Sans` (`next/font/google`)
- **Database, Auth & Storage:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`) with three-role authentication (`citizen`, `problem_solver`, `admin`), account approval statuses (`pending`, `approved`, `rejected`, `suspended`), PostgreSQL Row Level Security (`supabase/migrations/001_initial_schema.sql`, `002_three_role_auth.sql`), and private `report-images` Storage bucket
- **Mapping:** Leaflet (`leaflet`) + OpenStreetMap tiles
- **Icons:** `lucide-react`
- **Testing:** Vitest + React Testing Library (`jsdom`)

### Optional External APIs
- **Google Gemini Vision API (`gemini-2.0-flash`)** via server-side `/api/classify` (active only when `GEMINI_API_KEY` is set in `.env.local`; gracefully falls back to manual selection otherwise).

---

## 6. Individual Team Contributions

- **Ashok Dhungana:** `[TO BE CONFIRMED BY TEAM]`
- **Kushal Adhikari:** `[TO BE CONFIRMED BY TEAM]`
- **Saurab KC:** `[TO BE CONFIRMED BY TEAM]`

---

## 7. AI Disclosure

### A. AI Tools Used During Development (Preserved & Updated from `README.md`)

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

### B. Distinction Between Development AI and In-App AI
- **Development-time AI:** Used for planning, code generation, test writing, browser verification, and documentation.
- **Runtime In-App AI:** Optional image classification in `src/app/api/classify/route.ts`. Never blocks report submission and never fabricates predictions when unconfigured.

---

## 8. External Resources and Third-Party Components

- **Next.js / React / TypeScript / Tailwind CSS:** Web application framework and UI styling (`package.json`).
- **Supabase (`@supabase/ssr`, `@supabase/supabase-js`):** Authentication, PostgreSQL database, Row Level Security, and private Storage.
- **Leaflet & OpenStreetMap:** Interactive Pokhara map rendering and tile data (`© OpenStreetMap contributors`).
- **Lucide React:** Static UI icons.
- **Vitest & React Testing Library:** Automated unit and component testing.

---

## 9. Current Functionality, Verification & Limitations

### Features Working & Verified
- **Live Vercel Deployment:** https://pokhara-tops-hackathon-2026.vercel.app (verified with 0 console errors on `/`, `/login`, and `/about`, connected to Supabase + Gemini API).
- **Three-Role Authentication & Security:** Citizen signup/login, Problem Solver application & admin approval workflow, Admin console, and logout with `Cache-Control: no-store` and PostgreSQL RLS (`001_initial_schema.sql`, `002_three_role_auth.sql`).
- **Auto-Escalation & Fast Navigation:** Repeated unresolved reports automatically escalate (`003_auto_escalation.sql`) and surface at the top of Admin and Solver queues; `loading.tsx` skeletons and parallelized queries keep navigation responsive.
- **Automated Checks:** `npm run typecheck`, `npm run lint`, `npm test` (`17/17` tests), and `npm run build` all pass.

### Known Limitations
- Safa Pokhara does not physically collect waste or guarantee municipal action.
- `Resolved` represents a platform status, not independent proof of physical waste collection.
- AI suggestions may be inaccurate and require human review.

---

## 10. Official ISTS CATALYST Submission Requirements Checklist

Official final submission deadline: **22:00 on Saturday, 19 December 2026**.

- [x] One submission per team.
- [x] All development completed within the official 12-hour sprint.
- [x] GitHub repository is PRIVATE (verified `PRIVATE` via `gh repo view`).
- [x] GitHub user `gtpropy` is added as a collaborator (invitation sent with `write` permission; awaiting acceptance if not yet accepted).
- [x] `README.md` exists and is updated.
- [x] `brief.md` exists and is updated.
- [x] `documentation.pdf` is committed to the repository root.
- [x] `presentation.pdf` is committed to the repository root.
- [x] `LICENSE` exists (MIT).
- [x] `.gitignore` exists.
- [x] Complete source code is in `src/`.
- [x] `docs/` contains setup, admin, deployment, and progress documentation.
- [x] `assets/` contains real application screenshots (`assets/screenshots/`).
- [x] `package.json` exists.
- [x] Live Demo & Screenshots: https://pokhara-tops-hackathon-2026.vercel.app, `assets/safa-pokhara-demo.mp4`, `assets/screenshots/`, `docs/screenshots/` | **Demo Drive Link:** https://drive.google.com/drive/folders/1XWmxnR1aBP1pFV_iPD4Q9Z6AA_0EfFQ0?usp=sharing
- [x] Commit history provides evidence of development.
- [x] All AI tools, external resources and third-party components are disclosed.
- [ ] No modifications are made after the official deadline (keep frozen after 22:00).
