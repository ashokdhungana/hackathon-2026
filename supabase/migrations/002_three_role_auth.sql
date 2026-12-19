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
