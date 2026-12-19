"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FilePlus2,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Wrench,
  X,
  Info,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

interface AppShellProps {
  profile: Profile | null;
  isConfigured: boolean;
  children: React.ReactNode;
}

export function AppShell({ profile, isConfigured, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isApproved = profile?.account_status === "approved";

  const navItems = [
    ...(profile?.role === "citizen" && isApproved
      ? [
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { href: "/report", label: "Report Waste", icon: FilePlus2 },
          { href: "/map", label: "Pokhara Map", icon: MapPin },
        ]
      : []),
    ...(profile?.role === "problem_solver" && isApproved
      ? [{ href: "/solver", label: "Solver Dashboard", icon: Wrench }]
      : []),
    ...(profile?.role === "admin" && isApproved
      ? [
          { href: "/admin", label: "Admin Review", icon: ShieldCheck },
          { href: "/map", label: "Pokhara Map", icon: MapPin },
        ]
      : []),
    ...(!profile
      ? [
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { href: "/report", label: "Report Waste", icon: FilePlus2 },
          { href: "/map", label: "Pokhara Map", icon: MapPin },
        ]
      : []),
    { href: "/about", label: "Scope & Limits", icon: Info },
  ];

  async function handleSignOut() {
    if (!isConfigured) {
      router.replace("/login");
      return;
    }
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-page text-ink lg:flex">
      {/* Mobile Header */}
      <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
        <Link href="/" className="font-serif text-lg font-semibold text-ink">
          Safa Pokhara
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-border bg-surface text-ink"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile Navigation"
          className="border-b border-border bg-surface px-4 py-3 lg:hidden"
        >
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-accent text-white"
                        : "text-ink hover:bg-page"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 border-t border-border pt-3">
            {profile ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {profile.full_name}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {profile.role} · {profile.account_status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded border border-border px-3 text-sm text-ink hover:bg-page"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded bg-accent px-4 text-sm font-medium text-white"
              >
                Sign in
              </Link>
            )}
          </div>
        </nav>
      )}

      {/* Desktop Sidebar (~240px) */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-border bg-surface p-5 lg:flex">
        <div>
          <Link href="/" className="block border-b border-border pb-4">
            <span className="font-serif text-xl font-semibold tracking-tight text-ink">
              Safa Pokhara
            </span>
            <span className="mt-1 block text-xs text-muted">
              Pokhara Metropolitan City
            </span>
          </Link>

          <nav aria-label="Main Navigation" className="mt-5">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`flex min-h-[44px] items-center gap-3 rounded px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-accent text-white"
                          : "text-ink hover:bg-page"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="border-t border-border pt-4">
          {profile ? (
            <div className="space-y-3">
              <div>
                <p className="truncate text-sm font-medium text-ink">
                  {profile.full_name}
                </p>
                <p className="truncate text-xs text-muted">{profile.email}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <span className="inline-block rounded border border-border px-1.5 py-0.5 font-mono text-[11px] uppercase text-muted">
                    {profile.role}
                  </span>
                  <span className="inline-block rounded border border-border px-1.5 py-0.5 font-mono text-[11px] uppercase text-muted">
                    {profile.account_status}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-page disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex min-h-[44px] w-full items-center justify-center rounded bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Sign in
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
        <footer className="border-t border-border bg-surface px-4 py-4 text-xs text-muted sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Safa Pokhara — Community waste reporting &amp; monitoring for
              Pokhara Metropolitan City.
            </p>
            <p>
              Does not physically collect waste or guarantee municipal action.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
