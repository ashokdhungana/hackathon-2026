import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ReportStatus } from "@/lib/types";

const VALID_STATUSES: ReportStatus[] = [
  "pending",
  "verified",
  "assigned",
  "resolved",
  "rejected",
];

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
    newStatus?: string;
    note?: string;
  };

  if (
    !body.newStatus ||
    !VALID_STATUSES.includes(body.newStatus as ReportStatus)
  ) {
    return NextResponse.json(
      { error: "Invalid target status." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc("update_report_status", {
    p_report_id: id,
    p_new_status: body.newStatus,
    p_note: body.note?.trim() || null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ report: data });
}
