# Supabase Setup Guide (`Safa Pokhara`)

## 1. Create a Supabase Project
1. Go to https://supabase.com and sign in.
2. Create a new project (e.g., `safa-pokhara`).
3. Wait for the database to finish provisioning.

## 2. Configure Local Environment Variables
1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. In Supabase Dashboard → **Project Settings** → **API**, copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (or `anon` public key) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Never commit `.env.local` or put `service_role` keys in client-side variables.

## 3. Apply Database Schema, RLS, and Storage Bucket
1. Open Supabase Dashboard → **SQL Editor**.
2. Paste the contents of `supabase/migrations/001_initial_schema.sql` (or `supabase/setup.sql`) and click **Run**.
3. Verify in **Table Editor** that `profiles`, `reports`, and `report_status_history` exist, and in **Storage** that the private `report-images` bucket exists.

## 4. Configure Authentication Redirect URLs
In Supabase Dashboard → **Authentication** → **URL Configuration**:
- **Site URL**: `http://localhost:3000` (update to your Vercel production URL when deployed)
- **Additional Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `https://<your-vercel-domain>.vercel.app/auth/callback`
- For hackathon testing without SMTP delays, you may optionally disable **Confirm email** under **Authentication** → **Providers** → **Email**, or confirm users via the Supabase Auth dashboard.

## 5. Photo Privacy Model
- `report-images` is a **private** bucket (`public = false`).
- Citizens upload photos into `{user_id}/{uuid}.{ext}` and can read only their own objects.
- Administrators can read all report photos via `public.is_admin()`.
- Photos are rendered using short-lived signed URLs.
