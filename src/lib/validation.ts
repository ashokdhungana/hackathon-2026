import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_STATUS_TRANSITIONS,
  MAX_IMAGE_SIZE_BYTES,
  POKHARA_BOUNDS,
  WASTE_CATEGORIES,
} from "./constants";
import type { ReportStatus, WasteCategory } from "./types";

export function isValidCategory(value: string): value is WasteCategory {
  return WASTE_CATEGORIES.some((c) => c.value === value);
}

export function isValidPokharaCoordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= POKHARA_BOUNDS.minLat &&
    lat <= POKHARA_BOUNDS.maxLat &&
    lng >= POKHARA_BOUNDS.minLng &&
    lng <= POKHARA_BOUNDS.maxLng
  );
}

export function canTransitionStatus(from: ReportStatus, to: ReportStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return "Please upload a JPEG, PNG, or WebP photograph.";
  }
  if (file.size <= 0) {
    return "The selected image file is empty.";
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Image size must be 5 MB or smaller.";
  }
  return null;
}

export interface ReportValidationInput {
  title: string;
  description: string;
  category: string;
  latitude: number | null;
  longitude: number | null;
  locationDescription: string;
  hasImage: boolean;
}

export function validateReportInput(
  input: ReportValidationInput
): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const description = input.description.trim();
  const locDesc = input.locationDescription.trim();

  if (title.length < 3 || title.length > 160) {
    errors.title = "Title must be between 3 and 160 characters.";
  }
  if (description.length < 5 || description.length > 2000) {
    errors.description = "Description must be between 5 and 2000 characters.";
  }
  if (!isValidCategory(input.category)) {
    errors.category = "Select a valid waste category.";
  }
  if (!input.hasImage) {
    errors.image = "A photograph of the waste site is required.";
  }
  if (input.latitude === null || input.longitude === null) {
    errors.location = "Capture GPS coordinates or place a pin on the Pokhara map.";
  } else if (!isValidPokharaCoordinate(input.latitude, input.longitude)) {
    errors.location =
      "Location must be inside Pokhara Metropolitan City (28.10–28.35°N, 83.85–84.15°E).";
  }
  if (locDesc.length < 3 || locDesc.length > 300) {
    errors.locationDescription =
      "Location description must be between 3 and 300 characters.";
  }

  return errors;
}

export function validateAuthForm(input: {
  mode: "login" | "register";
  fullName?: string;
  email: string;
  password: string;
  confirmPassword?: string;
  accountType?: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.mode === "register") {
    const name = (input.fullName ?? "").trim();
    if (name.length < 2 || name.length > 120) {
      errors.fullName = "Full name must be between 2 and 120 characters.";
    }
    if (
      input.accountType &&
      input.accountType !== "citizen" &&
      input.accountType !== "problem_solver"
    ) {
      errors.accountType =
        "Invalid account type. Only Citizen and Problem Solver registrations are permitted.";
    }
  }
  const email = input.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }
  if (input.mode === "register" && input.confirmPassword !== undefined) {
    if (input.confirmPassword !== input.password) {
      errors.confirmPassword = "Passwords do not match.";
    }
  }
  return errors;
}
