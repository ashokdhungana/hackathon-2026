"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { validateAuthForm } from "@/lib/validation";
import { SetupNotice } from "./SetupNotice";

interface AuthFormProps {
  mode: "login" | "register";
  isConfigured: boolean;
  redirectTo?: string;
}

export function AuthForm({
  mode,
  isConfigured,
  redirectTo = "/dashboard",
}: AuthFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    setInfoMessage(null);

    const errors = validateAuthForm({ mode, fullName, email, password });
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
            },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          setServerError(error.message);
          return;
        }

        if (data.session) {
          router.push(redirectTo);
          router.refresh();
          return;
        }

        setInfoMessage(
          "Account created. Please check your email to confirm your address before signing in."
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setServerError(error.message);
          return;
        }

        router.push(redirectTo);
        router.refresh();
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
            {mode === "register" ? "Create Citizen Account" : "Citizen Sign In"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {mode === "register"
              ? "Register to submit and track waste reports in Pokhara."
              : "Sign in to access your waste reports and dashboard."}
          </p>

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
              <label
                htmlFor="password"
                className="block text-sm font-medium text-ink"
              >
                Password
              </label>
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
                ? "Create Account"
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
