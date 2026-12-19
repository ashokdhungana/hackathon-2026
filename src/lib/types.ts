export type WasteCategory = "plastic" | "organic" | "paper" | "mixed" | "other";

export type ReportStatus =
  | "pending"
  | "verified"
  | "assigned"
  | "resolved"
  | "rejected";

export type CategorySource = "manual" | "ai_accepted" | "ai_corrected";

export type UserRole = "citizen" | "problem_solver" | "admin";

export type AccountStatus = "pending" | "approved" | "rejected" | "suspended";

export type ReportPriority = "normal" | "elevated" | "urgent";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at?: string;
}

export interface WasteReport {
  id: string;
  user_id: string;
  title: string;
  description: string;
  image_path: string;
  signed_image_url?: string | null;
  category: WasteCategory;
  ai_suggested_category: WasteCategory | null;
  ai_confidence: number | null;
  category_source: CategorySource;
  latitude: number;
  longitude: number;
  location_description: string;
  status: ReportStatus;
  admin_note: string | null;
  assigned_solver_id: string | null;
  completion_note: string | null;
  completion_image_path: string | null;
  escalation_level?: number;
  priority?: ReportPriority;
  escalated_from_report_id?: string | null;
  escalated_at?: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  reporter_name?: string;
  reporter_email?: string;
}

export interface ReportStatusHistoryItem {
  id: string;
  report_id: string;
  changed_by: string;
  previous_status: ReportStatus;
  new_status: ReportStatus;
  note: string | null;
  created_at: string;
}

export interface AIClassificationResult {
  available: boolean;
  category?: WasteCategory;
  confidence?: number;
  reason?: string;
}
