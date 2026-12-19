import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/report",
  "/reports",
  "/map",
  "/solver",
  "/admin",
  "/pending-approval",
];

function homeForRole(role?: string | null): string {
  if (role === "admin") return "/admin";
  if (role === "problem_solver") return "/solver";
  return "/dashboard";
}

export async function middleware(request: NextRequest) {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  const pathname = request.nextUrl.pathname;

  if (!isConfigured) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options?: CookieOptions }[]
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
  }

  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const needsRoleCheck =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/solver") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/report/") ||
    pathname === "/report" ||
    pathname.startsWith("/pending-approval");

  if (isProtected && user && needsRoleCheck) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, account_status")
      .eq("id", user.id)
      .single();

    const role = profile?.role ?? "citizen";
    const status = profile?.account_status ?? "approved";

    if (status !== "approved") {
      if (!pathname.startsWith("/pending-approval")) {
        return NextResponse.redirect(new URL("/pending-approval", request.url));
      }
      return response;
    }

    if (pathname.startsWith("/pending-approval")) {
      return NextResponse.redirect(new URL(homeForRole(role), request.url));
    }

    if (pathname.startsWith("/admin") && role !== "admin") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }

    if (pathname.startsWith("/solver") && role !== "problem_solver") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }

    if (
      (pathname.startsWith("/dashboard") || pathname.startsWith("/report")) &&
      role === "problem_solver"
    ) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
