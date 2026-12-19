-- Safa Pokhara Initial Database Schema, RLS, Storage, and Triggers
-- Pokhara Metropolitan City bounding box:
--   Latitude:  28.10 to 28.35 N (covers southern valley/lakeside through northern hills of Pokhara)
--   Longitude: 83.85 to 84.15 E (covers western Fewa/Sarangkot through eastern Lekhnath/Begnas)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 120),
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Reports table
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 160),
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 5 AND 2000),
  image_path TEXT NOT NULL CHECK (char_length(trim(image_path)) > 0),
  category TEXT NOT NULL CHECK (category IN ('plastic', 'organic', 'paper', 'mixed', 'other')),
  ai_suggested_category TEXT CHECK (
    ai_suggested_category IS NULL
    OR ai_suggested_category IN ('plastic', 'organic', 'paper', 'mixed', 'other')
  ),
  ai_confidence NUMERIC(4, 3) CHECK (
    ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1)
  ),
  category_source TEXT NOT NULL DEFAULT 'manual' CHECK (
    category_source IN ('manual', 'ai_accepted', 'ai_corrected')
  ),
  -- Pokhara Metropolitan City bounding box constraint
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= 28.10 AND latitude <= 28.35),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= 83.85 AND longitude <= 84.15),
  location_description TEXT NOT NULL CHECK (char_length(trim(location_description)) BETWEEN 3 AND 300),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'verified', 'assigned', 'resolved', 'rejected')
  ),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Report status history table
CREATE TABLE IF NOT EXISTS public.report_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  changed_by UUID NOT NULL REFERENCES public.profiles(id),
  previous_status TEXT NOT NULL CHECK (
    previous_status IN ('pending', 'verified', 'assigned', 'resolved', 'rejected')
  ),
  new_status TEXT NOT NULL CHECK (
    new_status IN ('pending', 'verified', 'assigned', 'resolved', 'rejected')
  ),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Indexes
CREATE INDEX IF NOT EXISTS idx_reports_user_id ON public.reports(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_category ON public.reports(category);
CREATE INDEX IF NOT EXISTS idx_reports_created_at_desc ON public.reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_status_history_report_id ON public.report_status_history(report_id, created_at DESC);

-- 5. Updated-at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reports_updated_at ON public.reports;
CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Automatic citizen profile creation on signup (role is ALWAYS 'citizen')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Citizen'), '@', 1)
  );

  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (NEW.id, left(v_full_name, 120), COALESCE(NEW.email, ''), 'citizen')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 7. Prevent client-side role escalation on profiles
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND current_user NOT IN ('postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be changed by user sessions';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- 8. Admin helper function (reads profiles by auth.uid(), never JWT metadata)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- 9. Atomic admin status transition RPC
CREATE OR REPLACE FUNCTION public.update_report_status(
  p_report_id UUID,
  p_new_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.reports
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_current public.reports;
  v_updated public.reports;
  v_allowed BOOLEAN := FALSE;
BEGIN
  IF v_actor IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required';
  END IF;

  SELECT * INTO v_current
  FROM public.reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  v_allowed := (
    (v_current.status = 'pending'  AND p_new_status IN ('verified', 'rejected')) OR
    (v_current.status = 'verified' AND p_new_status IN ('assigned', 'rejected')) OR
    (v_current.status = 'assigned' AND p_new_status IN ('resolved', 'rejected'))
  );

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Invalid status transition from % to %', v_current.status, p_new_status;
  END IF;

  UPDATE public.reports
  SET
    status = p_new_status,
    admin_note = COALESCE(NULLIF(trim(p_note), ''), admin_note),
    updated_at = now()
  WHERE id = p_report_id
  RETURNING * INTO v_updated;

  INSERT INTO public.report_status_history (
    report_id,
    changed_by,
    previous_status,
    new_status,
    note
  ) VALUES (
    p_report_id,
    v_actor,
    v_current.status,
    p_new_status,
    NULLIF(trim(p_note), '')
  );

  RETURN v_updated;
END;
$$;

-- 10. Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_status_history ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own full_name" ON public.profiles;
CREATE POLICY "Users can update own full_name"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Reports policies
DROP POLICY IF EXISTS "Citizens view own reports and admins view all" ON public.reports;
CREATE POLICY "Citizens view own reports and admins view all"
  ON public.reports FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Citizens insert own pending reports" ON public.reports;
CREATE POLICY "Citizens insert own pending reports"
  ON public.reports FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND admin_note IS NULL
  );

DROP POLICY IF EXISTS "Admins update reports" ON public.reports;
CREATE POLICY "Admins update reports"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Report status history policies
DROP POLICY IF EXISTS "View status history for accessible reports" ON public.report_status_history;
CREATE POLICY "View status history for accessible reports"
  ON public.report_status_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.reports r
      WHERE r.id = report_id AND r.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins insert status history" ON public.report_status_history;
CREATE POLICY "Admins insert status history"
  ON public.report_status_history FOR INSERT
  WITH CHECK (public.is_admin() AND changed_by = auth.uid());

-- 11. Private Storage Bucket for report photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-images',
  'report-images',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Storage object policies
DROP POLICY IF EXISTS "Citizens upload own report images" ON storage.objects;
CREATE POLICY "Citizens upload own report images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owners and admins read report images" ON storage.objects;
CREATE POLICY "Owners and admins read report images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'report-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "Owners delete own report images" ON storage.objects;
CREATE POLICY "Owners delete own report images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
