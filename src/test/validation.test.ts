import { describe, expect, it } from "vitest";
import {
  canTransitionStatus,
  isValidPokharaCoordinate,
  validateAuthForm,
  validateImageFile,
  validateReportInput,
} from "@/lib/validation";

describe("Pokhara coordinate validation", () => {
  it("accepts coordinates inside Pokhara Metropolitan City", () => {
    expect(isValidPokharaCoordinate(28.2096, 83.9856)).toBe(true);
    expect(isValidPokharaCoordinate(28.1, 83.85)).toBe(true);
    expect(isValidPokharaCoordinate(28.35, 84.15)).toBe(true);
  });

  it("rejects coordinates outside Pokhara", () => {
    expect(isValidPokharaCoordinate(27.7172, 85.324)).toBe(false); // Kathmandu
    expect(isValidPokharaCoordinate(28.09, 83.98)).toBe(false);
    expect(isValidPokharaCoordinate(Number.NaN, 83.98)).toBe(false);
  });
});

describe("Image file validation", () => {
  it("accepts JPEG, PNG, and WebP within 5 MB", () => {
    expect(validateImageFile({ type: "image/jpeg", size: 1024 })).toBeNull();
    expect(validateImageFile({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull();
    expect(validateImageFile({ type: "image/webp", size: 2048 })).toBeNull();
  });

  it("rejects unsupported types, empty files, and oversized files", () => {
    expect(validateImageFile({ type: "image/gif", size: 1024 })).toMatch(/JPEG, PNG, or WebP/);
    expect(validateImageFile({ type: "image/jpeg", size: 0 })).toMatch(/empty/);
    expect(validateImageFile({ type: "image/jpeg", size: 6 * 1024 * 1024 })).toMatch(/5 MB/);
  });
});

describe("Report status transitions", () => {
  it("allows valid administrative transitions", () => {
    expect(canTransitionStatus("pending", "verified")).toBe(true);
    expect(canTransitionStatus("pending", "rejected")).toBe(true);
    expect(canTransitionStatus("verified", "assigned")).toBe(true);
    expect(canTransitionStatus("assigned", "resolved")).toBe(true);
  });

  it("rejects invalid or terminal transitions", () => {
    expect(canTransitionStatus("pending", "resolved")).toBe(false);
    expect(canTransitionStatus("resolved", "pending")).toBe(false);
    expect(canTransitionStatus("rejected", "verified")).toBe(false);
  });
});

describe("Report form validation", () => {
  it("returns errors for missing or out-of-bounds inputs", () => {
    const errors = validateReportInput({
      title: "Hi",
      description: "No",
      category: "invalid",
      latitude: 27.7,
      longitude: 85.3,
      locationDescription: "a",
      hasImage: false,
    });
    expect(errors.title).toBeDefined();
    expect(errors.description).toBeDefined();
    expect(errors.category).toBeDefined();
    expect(errors.image).toBeDefined();
    expect(errors.location).toBeDefined();
    expect(errors.locationDescription).toBeDefined();
  });

  it("passes for valid Pokhara report input", () => {
    const errors = validateReportInput({
      title: "Plastic waste near Lakeside",
      description: "Accumulated plastic bottles beside the drainage canal.",
      category: "plastic",
      latitude: 28.2096,
      longitude: 83.9596,
      locationDescription: "Ward 6, Lakeside Road",
      hasImage: true,
    });
    expect(Object.keys(errors)).toHaveLength(0);
  });
});

describe("Auth form validation", () => {
  it("validates registration fields including confirmPassword and accountType", () => {
    const invalid = validateAuthForm({
      mode: "register",
      fullName: "A",
      email: "bad-email",
      password: "123",
      confirmPassword: "456",
      accountType: "admin",
    });
    expect(invalid.fullName).toBeDefined();
    expect(invalid.email).toBeDefined();
    expect(invalid.password).toBeDefined();
    expect(invalid.confirmPassword).toBeDefined();
    expect(invalid.accountType).toBeDefined();

    const valid = validateAuthForm({
      mode: "register",
      fullName: "Ashok Dhungana",
      email: "ashok@example.com",
      password: "password123",
      confirmPassword: "password123",
      accountType: "problem_solver",
    });
    expect(Object.keys(valid)).toHaveLength(0);
  });
});
