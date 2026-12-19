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
