import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { AuthForm } from "@/components/AuthForm";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { AdminSolverTable } from "@/components/AdminSolverTable";
import { getDashboardPathForProfile } from "@/lib/supabase/auth";
import type { Profile, WasteReport } from "@/lib/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/components/DynamicMap", () => ({
  DynamicMap: () => <div data-testid="mock-map">Map</div>,
}));

describe("StatusBadge", () => {
  it("renders readable labels for statuses", () => {
    render(<StatusBadge status="pending" />);
    expect(screen.getByText("Pending")).toBeInTheDocument();
  });
});

describe("AuthForm", () => {
  it("toggles password visibility and validates empty submission", () => {
    render(<AuthForm mode="login" isConfigured={false} />);

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    const toggleBtn = screen.getByRole("button", { name: "Show password" });
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute("type", "text");

    const submitBtn = screen.getByRole("button", { name: "Sign In" });
    fireEvent.click(submitBtn);
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters.")).toBeInTheDocument();
  });
});

describe("AdminDashboardClient", () => {
  it("shows empty state when no reports exist", () => {
    render(<AdminDashboardClient reports={[]} />);
    expect(screen.getByText("No reports submitted yet.")).toBeInTheDocument();
    expect(screen.getByText("No reports match the current filters.")).toBeInTheDocument();
  });

  it("filters reports by search and status", () => {
    const sampleReports: WasteReport[] = [
      {
        id: "11111111-1111-1111-1111-111111111111",
        user_id: "u1",
        title: "Lakeside plastic bottles",
        description: "Bottles near shore",
        image_path: "u1/a.jpg",
        category: "plastic",
        ai_suggested_category: null,
        ai_confidence: null,
        category_source: "manual",
        latitude: 28.209,
        longitude: 83.959,
        location_description: "Lakeside Ward 6",
        status: "pending",
        admin_note: null,
        assigned_solver_id: null,
        completion_note: null,
        completion_image_path: null,
        created_at: "2026-12-19T06:00:00Z",
        updated_at: "2026-12-19T06:00:00Z",
        completed_at: null,
      },
      {
        id: "22222222-2222-2222-2222-222222222222",
        user_id: "u2",
        title: "Chipledhunga organic pile",
        description: "Market waste",
        image_path: "u2/b.jpg",
        category: "organic",
        ai_suggested_category: null,
        ai_confidence: null,
        category_source: "manual",
        latitude: 28.221,
        longitude: 83.988,
        location_description: "Chipledhunga",
        status: "verified",
        admin_note: null,
        assigned_solver_id: null,
        completion_note: null,
        completion_image_path: null,
        created_at: "2026-12-19T06:10:00Z",
        updated_at: "2026-12-19T06:10:00Z",
        completed_at: null,
      },
    ];

    render(<AdminDashboardClient reports={sampleReports} />);
    expect(screen.getByText("Lakeside plastic bottles")).toBeInTheDocument();
    expect(screen.getByText("Chipledhunga organic pile")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "verified" },
    });
    expect(screen.queryByText("Lakeside plastic bottles")).not.toBeInTheDocument();
    expect(screen.getByText("Chipledhunga organic pile")).toBeInTheDocument();
  });
});

describe("Three-role signup, redirects, and solver management", () => {
  it("allows only Citizen and Problem Solver in signup and never Admin", () => {
    render(<AuthForm mode="register" isConfigured={false} />);
    expect(screen.getByLabelText("Citizen")).toBeInTheDocument();
    expect(screen.getByLabelText("Problem Solver")).toBeInTheDocument();
    expect(screen.queryByLabelText("Admin")).not.toBeInTheDocument();
  });

  it("computes role-based dashboard paths accurately", () => {
    expect(getDashboardPathForProfile({ role: "citizen", account_status: "approved" })).toBe("/dashboard");
    expect(getDashboardPathForProfile({ role: "problem_solver", account_status: "approved" })).toBe("/solver");
    expect(getDashboardPathForProfile({ role: "admin", account_status: "approved" })).toBe("/admin");
    expect(getDashboardPathForProfile({ role: "problem_solver", account_status: "pending" })).toBe("/pending-approval");
    expect(getDashboardPathForProfile({ role: "problem_solver", account_status: "suspended" })).toBe("/pending-approval");
  });

  it("renders AdminSolverTable actions based on solver account_status", () => {
    const solvers: Profile[] = [
      {
        id: "s1",
        full_name: "Pending Solver",
        email: "pending@example.com",
        role: "problem_solver",
        account_status: "pending",
        created_at: "2026-12-19T06:00:00Z",
      },
      {
        id: "s2",
        full_name: "Approved Solver",
        email: "approved@example.com",
        role: "problem_solver",
        account_status: "approved",
        created_at: "2026-12-19T06:00:00Z",
      },
    ];
    render(<AdminSolverTable solvers={solvers} />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Suspend" })).toBeInTheDocument();
  });

  it("renders PriorityBadge for normal, elevated, and urgent escalations", () => {
    const { rerender } = render(<PriorityBadge priority="normal" escalationLevel={1} />);
    expect(screen.getByText("Normal")).toBeInTheDocument();

    rerender(<PriorityBadge priority="elevated" escalationLevel={2} />);
    expect(screen.getByText("Escalated (2x)")).toBeInTheDocument();

    rerender(<PriorityBadge priority="urgent" escalationLevel={3} />);
    expect(screen.getByText("Urgent (3x)")).toBeInTheDocument();
  });
});
