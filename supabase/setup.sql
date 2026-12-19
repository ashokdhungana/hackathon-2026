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
-- Migration 002: Three-Role Authentication (citizen, problem_solver, admin),
-- Account Approval Statuses, Solver Assignment, and Completion Evidence

-- 1. Extend profiles table with account_status and updated_at
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('citizen', 'problem_solver', 'admin'));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_account_status_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_account_status_check
  CHECK (account_status IN ('pending', 'approved', 'rejected', 'suspended'));

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Extend reports table for solver assignment and completion evidence
ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS assigned_solver_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS completion_note TEXT,
  ADD COLUMN IF NOT EXISTS completion_image_path TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_reports_assigned_solver_id ON public.reports(assigned_solver_id);

-- 3. Update signup trigger:
--    - 'problem_solver' request -> role='problem_solver', account_status='pending'
--    - everything else (including any attempt to pass 'admin') -> role='citizen', account_status='approved'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_requested_role TEXT;
  v_role TEXT := 'citizen';
  v_status TEXT := 'approved';
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Citizen'), '@', 1)
  );

  v_requested_role := COALESCE(NEW.raw_user_meta_data ->> 'requested_role', 'citizen');
  IF v_requested_role = 'problem_solver' THEN
    v_role := 'problem_solver';
    v_status := 'pending';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, role, account_status)
  VALUES (NEW.id, left(v_full_name, 120), COALESCE(NEW.email, ''), v_role, v_status)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 4. Role helpers (require approved status!)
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
      AND account_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_solver()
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
      AND role = 'problem_solver'
      AND account_status = 'approved'
  );
$$;

-- 5. Prevent non-admins from changing role or account_status
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role) OR (NEW.account_status IS DISTINCT FROM OLD.account_status) THEN
    IF auth.uid() IS NOT NULL
       AND current_user NOT IN ('postgres', 'supabase_admin')
       AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Unauthorized: role and account_status cannot be modified by non-administrators';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 6. Admin RPC: approve, reject, or suspend problem solver accounts
CREATE OR REPLACE FUNCTION public.admin_manage_solver(
  p_user_id UUID,
  p_new_status TEXT
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated public.profiles;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required';
  END IF;

  IF p_new_status NOT IN ('approved', 'rejected', 'suspended', 'pending') THEN
    RAISE EXCEPTION 'Invalid account_status: %', p_new_status;
  END IF;

  UPDATE public.profiles
  SET account_status = p_new_status, updated_at = now()
  WHERE id = p_user_id AND role = 'problem_solver'
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Problem solver profile not found';
  END IF;

  RETURN v_updated;
END;
$$;

-- 7. Admin RPC: assign an approved problem solver to a report
CREATE OR REPLACE FUNCTION public.admin_assign_report(
  p_report_id UUID,
  p_solver_id UUID,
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
  v_solver_ok BOOLEAN;
BEGIN
  IF v_actor IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_solver_id AND role = 'problem_solver' AND account_status = 'approved'
  ) INTO v_solver_ok;

  IF NOT v_solver_ok THEN
    RAISE EXCEPTION 'Target user is not an approved problem solver';
  END IF;

  SELECT * INTO v_current FROM public.reports WHERE id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF v_current.status NOT IN ('pending', 'verified', 'assigned') THEN
    RAISE EXCEPTION 'Cannot assign a report in status %', v_current.status;
  END IF;

  UPDATE public.reports
  SET
    assigned_solver_id = p_solver_id,
    status = 'assigned',
    admin_note = COALESCE(NULLIF(trim(p_note), ''), admin_note),
    updated_at = now()
  WHERE id = p_report_id
  RETURNING * INTO v_updated;

  INSERT INTO public.report_status_history (
    report_id, changed_by, previous_status, new_status, note
  ) VALUES (
    p_report_id, v_actor, v_current.status, 'assigned', COALESCE(NULLIF(trim(p_note), ''), 'Assigned to problem solver')
  );

  RETURN v_updated;
END;
$$;

-- 8. Solver RPC: update progress or submit completion evidence on assigned report
CREATE OR REPLACE FUNCTION public.solver_update_report_progress(
  p_report_id UUID,
  p_new_status TEXT,
  p_completion_note TEXT DEFAULT NULL,
  p_completion_image_path TEXT DEFAULT NULL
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
BEGIN
  IF v_actor IS NULL OR NOT public.is_approved_solver() THEN
    RAISE EXCEPTION 'Forbidden: approved problem solver privileges required';
  END IF;

  SELECT * INTO v_current FROM public.reports WHERE id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found';
  END IF;

  IF v_current.assigned_solver_id IS DISTINCT FROM v_actor THEN
    RAISE EXCEPTION 'Forbidden: report is not assigned to you';
  END IF;

  IF v_current.status <> 'assigned' THEN
    RAISE EXCEPTION 'Only assigned reports can be updated by a solver';
  END IF;

  IF p_new_status NOT IN ('assigned', 'resolved') THEN
    RAISE EXCEPTION 'Invalid solver status transition to %', p_new_status;
  END IF;

  UPDATE public.reports
  SET
    status = p_new_status,
    completion_note = COALESCE(NULLIF(trim(p_completion_note), ''), completion_note),
    completion_image_path = COALESCE(NULLIF(trim(p_completion_image_path), ''), completion_image_path),
    completed_at = CASE WHEN p_new_status = 'resolved' THEN now() ELSE completed_at END,
    updated_at = now()
  WHERE id = p_report_id
  RETURNING * INTO v_updated;

  INSERT INTO public.report_status_history (
    report_id, changed_by, previous_status, new_status, note
  ) VALUES (
    p_report_id, v_actor, v_current.status, p_new_status, NULLIF(trim(p_completion_note), '')
  );

  RETURN v_updated;
END;
$$;

-- 9. Update RLS policies for 3 roles
DROP POLICY IF EXISTS "Citizens view own reports and admins view all" ON public.reports;
CREATE POLICY "Role-scoped report read access"
  ON public.reports FOR SELECT
  USING (
    user_id = auth.uid()
    OR (public.is_approved_solver() AND assigned_solver_id = auth.uid())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "Admins update profiles" ON public.profiles;
CREATE POLICY "Admins update profiles"
  ON public.profiles FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "View status history for accessible reports" ON public.report_status_history;
CREATE POLICY "View status history for accessible reports"
  ON public.report_status_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.reports r
      WHERE r.id = report_id
        AND (
          r.user_id = auth.uid()
          OR (public.is_approved_solver() AND r.assigned_solver_id = auth.uid())
        )
    )
  );

-- Allow approved solvers to read assigned report photos and citizens to read completion evidence
DROP POLICY IF EXISTS "Owners and admins read report images" ON storage.objects;
CREATE POLICY "Owners, assigned solvers, and admins read report images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'report-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
      OR (
        public.is_approved_solver()
        AND EXISTS (
          SELECT 1 FROM public.reports r
          WHERE r.assigned_solver_id = auth.uid()
            AND (r.image_path = name OR r.completion_image_path = name)
        )
      )
      OR EXISTS (
        SELECT 1 FROM public.reports r
        WHERE r.user_id = auth.uid()
          AND r.completion_image_path = name
      )
    )
  );
-- Migration 003: Automatic Escalation for Repeated Unresolved Waste Reports

ALTER TABLE public.reports
  ADD COLUMN IF NOT EXISTS escalation_level INTEGER NOT NULL DEFAULT 1 CHECK (escalation_level >= 1),
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'elevated', 'urgent')),
  ADD COLUMN IF NOT EXISTS escalated_from_report_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_reports_priority_created ON public.reports(priority, created_at DESC);

-- Automatically escalate a newly submitted report if the same reporter
-- or the same Pokhara area (~150m) already has an unresolved report.
CREATE OR REPLACE FUNCTION public.auto_escalate_repeated_report()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev public.reports;
  v_next_level INTEGER;
  v_next_priority TEXT;
BEGIN
  SELECT * INTO v_prev
  FROM public.reports
  WHERE status IN ('pending', 'verified', 'assigned')
    AND (
      user_id = NEW.user_id
      OR (
        abs(latitude - NEW.latitude) <= 0.0015
        AND abs(longitude - NEW.longitude) <= 0.0015
      )
    )
  ORDER BY escalation_level DESC, created_at DESC
  LIMIT 1;

  IF FOUND THEN
    v_next_level := GREATEST(v_prev.escalation_level + 1, 2);
    v_next_priority := CASE WHEN v_next_level >= 3 THEN 'urgent' ELSE 'elevated' END;

    NEW.escalation_level := v_next_level;
    NEW.priority := v_next_priority;
    NEW.escalated_from_report_id := v_prev.id;
    NEW.escalated_at := now();

    -- Also raise the priority of the earlier unresolved report so admins/solvers see it at the top
    UPDATE public.reports
    SET
      escalation_level = GREATEST(escalation_level, v_next_level),
      priority = v_next_priority,
      escalated_at = COALESCE(escalated_at, now())
    WHERE id = v_prev.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_escalate_repeated_report ON public.reports;
CREATE TRIGGER trg_auto_escalate_repeated_report
  BEFORE INSERT ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_escalate_repeated_report();
