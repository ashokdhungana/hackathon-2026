"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { validateAuthForm } from "@/lib/validation";
import { SetupNotice } from "./SetupNotice";

interface AuthFormProps {
  mode: "login" | "register";
  isConfigured: boolean;
  redirectTo?: string;
  verified?: boolean;
  callbackError?: boolean;
}

export function AuthForm({
  mode,
  isConfigured,
  redirectTo,
  verified = false,
  callbackError = false,
}: AuthFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [accountType, setAccountType] = useState<"citizen" | "problem_solver">(
    "citizen"
  );
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    setInfoMessage(null);

    const errors = validateAuthForm({
      mode,
      fullName,
      email,
      password,
      confirmPassword: mode === "register" ? confirmPassword : undefined,
      accountType: mode === "register" ? accountType : undefined,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    if (!isConfigured) {
      setServerError(
        "Supabase is not configured yet. Add credentials to .env.local first."
      );
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();

      if (mode === "register") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              requested_role: accountType,
            },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          if (error.message.toLowerCase().includes("rate limit")) {
            setServerError(
              "Signup email rate limit reached on Supabase free tier. Wait a few minutes, disable Confirm email in Supabase Auth, or sign in with an existing account."
            );
          } else {
            setServerError(error.message);
          }
          return;
        }

        if (data.session && data.user) {
          const target =
            accountType === "problem_solver" ? "/pending-approval" : "/dashboard";
          window.location.assign(target);
          return;
        }

        setInfoMessage(
          accountType === "problem_solver"
            ? "Problem Solver application created. Check your email to confirm your address; an administrator must also approve your account before solver access is enabled."
            : "Citizen account created. Please check your email to confirm your address before signing in."
        );
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          if (error.message.toLowerCase().includes("email not confirmed")) {
            setServerError(
              "Your email is not confirmed yet. Confirm it via email or auto-confirm the user in Supabase Dashboard -> Authentication -> Users."
            );
          } else {
            setServerError(error.message);
          }
          return;
        }

        const user = data.user;
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role, account_status")
            .eq("id", user.id)
            .single();

          if (profile && profile.account_status !== "approved") {
            window.location.assign("/pending-approval");
            return;
          }

          if (profile?.role === "admin") {
            window.location.assign("/admin");
            return;
          }

          if (profile?.role === "problem_solver") {
            window.location.assign("/solver");
            return;
          }
        }

        window.location.assign(redirectTo || "/dashboard");
      }
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Authentication request failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-page px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-md space-y-6">
        <div>
          <Link href="/" className="font-serif text-xl font-semibold text-ink">
            Safa Pokhara
          </Link>
          <p className="mt-1 text-xs text-muted">
            Pokhara Metropolitan City Waste Reporting
          </p>
        </div>

        {!isConfigured && <SetupNotice />}

        <div className="rounded border border-border bg-surface p-6">
          <h1 className="font-serif text-2xl font-semibold text-ink">
            {mode === "register" ? "Create Account" : "Sign In"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {mode === "register"
              ? "Register as a Citizen or apply as a Problem Solver in Pokhara."
              : "Sign in with your Citizen, Problem Solver, or Administrator account."}
          </p>

          {verified && !serverError && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 rounded border border-success/40 bg-success/5 p-3 text-sm text-success"
            >
              Email verification successful! You can now sign in to your account.
            </div>
          )}

          {callbackError && !serverError && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-4 rounded border border-error/40 bg-error/5 p-3 text-sm text-error"
            >
              Verification link is invalid or expired. Please try signing in or registering again.
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-4 rounded border border-error/40 bg-error/5 p-3 text-sm text-error"
            >
              {serverError}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 rounded border border-success/40 bg-success/5 p-3 text-sm text-success"
            >
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <span className="block text-sm font-medium text-ink">
                    Account type
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <label
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded border px-3 text-sm ${
                        accountType === "citizen"
                          ? "border-accent bg-accent/10 font-medium text-ink"
                          : "border-border bg-surface text-ink hover:bg-page"
                      }`}
                    >
                      <input
                        type="radio"
                        name="accountType"
                        value="citizen"
                        checked={accountType === "citizen"}
                        onChange={() => setAccountType("citizen")}
                        className="accent-[#426B4B]"
                      />
                      <span>Citizen</span>
                    </label>
                    <label
                      className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded border px-3 text-sm ${
                        accountType === "problem_solver"
                          ? "border-accent bg-accent/10 font-medium text-ink"
                          : "border-border bg-surface text-ink hover:bg-page"
                      }`}
                    >
                      <input
                        type="radio"
                        name="accountType"
                        value="problem_solver"
                        checked={accountType === "problem_solver"}
                        onChange={() => setAccountType("problem_solver")}
                        className="accent-[#426B4B]"
                      />
                      <span>Problem Solver</span>
                    </label>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {accountType === "problem_solver"
                      ? "Problem Solver accounts start in pending status until approved by an administrator."
                      : "Citizen accounts can submit and track waste reports immediately."}
                  </p>
                  {fieldErrors.accountType && (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors.accountType}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="fullName"
                    className="block text-sm font-medium text-ink"
                  >
                    Full name
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
                    placeholder="e.g., Ashok Dhungana"
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-ink"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
                placeholder="name@example.com"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-error">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-ink"
                >
                  Password
                </label>
                {mode === "login" && (
                  <Link
                    href="/reset-password"
                    className="text-xs text-accent underline hover:text-accent-hover"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative mt-1.5 flex items-center">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block min-h-[44px] w-full rounded border border-border bg-surface pl-3 pr-11 text-sm text-ink"
                  placeholder="Minimum 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-muted hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-error">{fieldErrors.password}</p>
              )}
            </div>

            {mode === "register" && (
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-ink"
                >
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
                  placeholder="Re-enter password"
                />
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-error">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] w-full items-center justify-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting
                ? mode === "register"
                  ? "Creating account..."
                  : "Signing in..."
                : mode === "register"
                ? accountType === "problem_solver"
                  ? "Apply as Problem Solver"
                  : "Create Citizen Account"
                : "Sign In"}
            </button>
          </form>

          <p className="mt-5 border-t border-border pt-4 text-center text-sm text-muted">
            {mode === "register" ? (
              <>
                Already registered?{" "}
                <Link href="/login" className="font-medium text-accent underline">
                  Sign in
                </Link>
              </>
            ) : (
              <>
                Need an account?{" "}
                <Link
                  href="/register"
                  className="font-medium text-accent underline"
                >
                  Register
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
