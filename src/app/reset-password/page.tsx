"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        }
      );
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Supabase is not configured yet."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-page px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-md space-y-6">
        <Link href="/" className="font-serif text-xl font-semibold text-ink">
          Safa Pokhara
        </Link>

        <div className="rounded border border-border bg-surface p-6">
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Reset Password
          </h1>
          <p className="mt-1 text-sm text-muted">
            Enter your account email to receive a password reset link if email
            delivery is enabled in Supabase.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded border border-error/40 bg-error/5 p-3 text-sm text-error"
            >
              {error}
            </div>
          )}

          {sent ? (
            <div
              role="status"
              className="mt-4 rounded border border-success/40 bg-success/5 p-3 text-sm text-success"
            >
              If an account exists for {email.trim()}, a password reset email
              has been sent.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-sm font-medium text-ink"
                >
                  Email address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded border border-border bg-surface px-3 text-sm text-ink"
                  placeholder="name@example.com"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[44px] w-full items-center justify-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {submitting ? "Sending link..." : "Send Reset Link"}
              </button>
            </form>
          )}

          <p className="mt-5 border-t border-border pt-4 text-center text-sm text-muted">
            <Link href="/login" className="font-medium text-accent underline">
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
