import { redirect } from "next/navigation";
import { getCurrentUserProfile, getDashboardPathForProfile } from "@/lib/supabase/auth";
import { AuthForm } from "@/components/AuthForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { isConfigured, profile } = await getCurrentUserProfile();
  const params = await searchParams;
  const redirectTo =
    params.redirect && params.redirect.startsWith("/")
      ? params.redirect
      : undefined;

  if (profile) {
    redirect(getDashboardPathForProfile(profile));
  }

  return (
    <AuthForm
      mode="login"
      isConfigured={isConfigured}
      redirectTo={redirectTo}
    />
  );
}
