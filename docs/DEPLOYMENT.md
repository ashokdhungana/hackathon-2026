# Vercel Deployment Guide (`Safa Pokhara`)

## 1. Prerequisites
- A configured Supabase project with `supabase/setup.sql` applied.
- Repository pushed to GitHub (`ashokdhungana/pokhara-tops-hackathon-2026`).

## 2. Import to Vercel
1. Log in to https://vercel.com and click **Add New Project**.
2. Import `ashokdhungana/pokhara-tops-hackathon-2026` (root directory: `./`, framework preset: **Next.js**).

## 3. Environment Variables in Vercel
Add these environment variables under **Project Settings** → **Environment Variables**:

| Variable | Scope | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase Publishable / Anon key |
| `GEMINI_API_KEY` | Server-only (optional) | Google Gemini API key for `/api/classify` |

Never add `SUPABASE_SERVICE_ROLE_KEY` or `NEXT_PUBLIC_GEMINI_API_KEY`.

## 4. Update Supabase Auth Redirect URLs
After Vercel assigns your production domain (e.g., `https://safa-pokhara.vercel.app`):
1. Open Supabase Dashboard → **Authentication** → **URL Configuration**.
2. Set **Site URL** to `https://<your-vercel-domain>.vercel.app`.
3. Add `https://<your-vercel-domain>.vercel.app/auth/callback` to **Additional Redirect URLs**.

## 5. Post-Deploy Verification
1. Visit the live URL and verify the landing page and Pokhara map load with zero console errors.
2. Register a citizen account, log in, submit a test report with a photo and Pokhara coordinates.
3. Promote the admin account via `docs/ADMIN_SETUP.md` and verify `/admin` status updates persist.
4. Confirm a normal citizen cannot access `/admin` or `/api/admin/reports/[id]/status`.
