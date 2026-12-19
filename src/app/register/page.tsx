import { redirect } from "next/navigation";
import { getCurrentUserProfile, getDashboardPathForProfile } from "@/lib/supabase/auth";
import { AuthForm } from "@/components/AuthForm";

export default async function RegisterPage() {
  const { isConfigured, profile } = await getCurrentUserProfile();

  if (profile) {
    redirect(getDashboardPathForProfile(profile));
  }

  return <AuthForm mode="register" isConfigured={isConfigured} />;
}
