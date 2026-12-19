import { cache } from "react";
import { createServerSupabaseClient } from "./server";
import type { Profile } from "../types";

export const getCurrentUserProfile = cache(async (): Promise<{
  isConfigured: boolean;
  userId: string | null;
  profile: Profile | null;
}> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { isConfigured: false, userId: null, profile: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isConfigured: true, userId: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, account_status, created_at, updated_at")
    .eq("id", user.id)
    .single();

  return {
    isConfigured: true,
    userId: user.id,
    profile: (profile as Profile | null) ?? null,
  };
});

export function getDashboardPathForProfile(
  profile: Pick<Profile, "role" | "account_status"> | null
): string {
  if (!profile) return "/login";
  if (profile.account_status !== "approved") return "/pending-approval";
  if (profile.role === "admin") return "/admin";
  if (profile.role === "problem_solver") return "/solver";
  return "/dashboard";
}
