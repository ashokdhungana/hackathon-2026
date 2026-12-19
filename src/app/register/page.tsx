import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/supabase/auth";
import { AuthForm } from "@/components/AuthForm";

export default async function RegisterPage() {
  const { isConfigured, profile } = await getCurrentUserProfile();

  if (profile) {
    redirect(profile.role === "admin" ? "/admin" : "/dashboard");
  }

  return <AuthForm mode="register" isConfigured={isConfigured} />;
}
