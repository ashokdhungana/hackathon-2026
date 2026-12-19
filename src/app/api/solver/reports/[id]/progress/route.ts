import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
    profile.role !== "problem_solver" ||
    profile.account_status !== "approved"
  ) {
    return NextResponse.json(
      { error: "Forbidden: approved problem solver privileges required." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    newStatus?: string;
    completionNote?: string;
    completionImagePath?: string | null;
  };

  if (body.newStatus !== "assigned" && body.newStatus !== "resolved") {
    return NextResponse.json(
      { error: "Status must be 'assigned' or 'resolved'." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc("solver_update_report_progress", {
    p_report_id: id,
    p_new_status: body.newStatus,
    p_completion_note: body.completionNote?.trim() || null,
    p_completion_image_path: body.completionImagePath || null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ report: data });
}
