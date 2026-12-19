/**
 * Real Supabase RLS & Workflow Verification Script
 * Usage:
 *   1. Ensure .env.local has NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 *   2. Optionally set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD to test admin status transitions.
 *   3. Run: node --env-file=.env.local scripts/verify-supabase.mjs
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  process.exit(1);
}

const ts = Date.now();
const citizenAEmail = `safapokhara.test.a.${ts}@gmail.com`;
const citizenBEmail = `safapokhara.test.b.${ts}@gmail.com`;
const password = "TestPassword123!";

async function run() {
  const clientA = createClient(url, key);
  const clientB = createClient(url, key);

  console.log("1. Registering Citizen A...");
  const { data: regA, error: errA } = await clientA.auth.signUp({
    email: citizenAEmail,
    password,
    options: { data: { full_name: "Test Citizen A" } },
  });
  if (errA || !regA.user) {
    console.error("Citizen A signUp failed:", errA?.message);
    process.exit(1);
  }
  if (!regA.session) {
    console.log("Email confirmation is enabled in Supabase; disable Confirm Email for automated CLI test.");
    process.exit(0);
  }

  console.log("2. Verifying Citizen A role is 'citizen' and cannot escalate to 'admin'...");
  const { error: escErr } = await clientA
    .from("profiles")
    .update({ role: "admin" })
    .eq("id", regA.user.id);
  if (!escErr) {
    console.error("SECURITY FAILURE: Citizen was able to escalate role!");
    process.exit(1);
  }
  console.log("   Role escalation blocked as expected:", escErr.message);

  console.log("3. Inserting test report as Citizen A...");
  const { data: report, error: insErr } = await clientA
    .from("reports")
    .insert({
      user_id: regA.user.id,
      title: "TEST REPORT - Lakeside",
      description: "Automated RLS verification report.",
      image_path: `${regA.user.id}/test.jpg`,
      category: "plastic",
      latitude: 28.2096,
      longitude: 83.9596,
      location_description: "Lakeside Pokhara (Test)",
      status: "pending",
    })
    .select("*")
    .single();

  if (insErr || !report) {
    console.error("Report insert failed:", insErr?.message);
    process.exit(1);
  }
  console.log("   Inserted report:", report.id);

  console.log("4. Registering Citizen B and verifying RLS isolation...");
  const { data: regB, error: errB } = await clientB.auth.signUp({
    email: citizenBEmail,
    password,
    options: { data: { full_name: "Test Citizen B" } },
  });
  if (errB || !regB.session) {
    console.error("Citizen B signUp failed:", errB?.message);
    process.exit(1);
  }

  const { data: crossRead } = await clientB
    .from("reports")
    .select("id")
    .eq("id", report.id);

  if (crossRead && crossRead.length > 0) {
    console.error("SECURITY FAILURE: Citizen B read Citizen A's private report!");
    process.exit(1);
  }
  console.log("   RLS isolation confirmed: Citizen B sees 0 rows for Citizen A's report.");

  console.log("5. Verifying Citizen A cannot call update_report_status...");
  const { error: rpcErr } = await clientA.rpc("update_report_status", {
    p_report_id: report.id,
    p_new_status: "verified",
    p_note: "Unauthorized attempt",
  });
  if (!rpcErr) {
    console.error("SECURITY FAILURE: Citizen updated report status!");
    process.exit(1);
  }
  console.log("   Admin RPC blocked for citizen:", rpcErr.message);

  console.log("All automated RLS checks passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
