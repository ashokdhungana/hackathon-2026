import { createServerSupabaseClient } from "./server";
import type { Profile } from "../types";

export async function getCurrentUserProfile(): Promise<{
  isConfigured: boolean;
  userId: string | null;
  profile: Profile | null;
}> {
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
    .select("id, full_name, email, role, created_at")
    .eq("id", user.id)
    .single();

  return {
    isConfigured: true,
    userId: user.id,
    profile: (profile as Profile | null) ?? null,
  };
}
