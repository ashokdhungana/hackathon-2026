import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const VALID_ACCOUNT_STATUSES = ["pending", "approved", "rejected", "suspended"];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, account_status")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    profile.role !== "admin" ||
    profile.account_status !== "approved"
  ) {
    return NextResponse.json(
      { error: "Forbidden: administrator privileges required." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    accountStatus?: string;
  };

  if (
    !body.accountStatus ||
    !VALID_ACCOUNT_STATUSES.includes(body.accountStatus)
  ) {
    return NextResponse.json(
      { error: "Invalid account status." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc("admin_manage_solver", {
    p_user_id: id,
    p_new_status: body.accountStatus,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ profile: data });
}
