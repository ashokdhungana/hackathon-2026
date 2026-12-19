import type { ReportStatus, WasteCategory } from "./types";

export const WASTE_CATEGORIES: { value: WasteCategory; label: string }[] = [
  { value: "plastic", label: "Plastic" },
  { value: "organic", label: "Organic" },
  { value: "paper", label: "Paper" },
  { value: "mixed", label: "Mixed waste" },
  { value: "other", label: "Other" },
];

export const REPORT_STATUSES: { value: ReportStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "assigned", label: "Assigned" },
  { value: "resolved", label: "Resolved" },
  { value: "rejected", label: "Rejected" },
];

export const ALLOWED_STATUS_TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  pending: ["verified", "rejected"],
  verified: ["assigned", "rejected"],
  assigned: ["resolved", "rejected"],
  resolved: [],
  rejected: [],
};

export const POKHARA_BOUNDS = {
  minLat: 28.10,
  maxLat: 28.35,
  minLng: 83.85,
  maxLng: 84.15,
  centerLat: 28.2096,
  centerLng: 83.9856,
  defaultZoom: 13,
} as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
