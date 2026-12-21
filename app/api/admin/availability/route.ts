import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fromLabel, getWeeklyAvailability, TUTOR_PROFILE_ID, WEEKDAYS } from "@/lib/availability";

async function isAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.user_metadata?.role === "admin";
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ slots: await getWeeklyAvailability(createAdminClient()) });
}

// Replace the weekly schedule with the slots sent.
export async function PUT(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { slots?: { day?: string; time?: string }[] };

  const seen = new Set<string>();
  const rows: { tutor_id: string; day_of_week: string; start_time: string; end_time: string; is_active: boolean }[] = [];
  for (const s of body.slots ?? []) {
    const start = fromLabel(String(s.time ?? ""));
    const day = String(s.day ?? "");
    if (!start || !(WEEKDAYS as readonly string[]).includes(day) || seen.has(`${day}|${start}`)) continue;
    seen.add(`${day}|${start}`);
    const h = Number(start.slice(0, 2));
    rows.push({ tutor_id: TUTOR_PROFILE_ID, day_of_week: day, start_time: start, end_time: `${String(Math.min(h + 1, 23)).padStart(2, "0")}${start.slice(2)}`, is_active: true });
  }
  if (rows.length > 7 * 24) return NextResponse.json({ error: "Too many slots" }, { status: 400 });

  // Insert the new schedule first, then remove the old rows, so a failure never leaves it empty.
  const admin = createAdminClient();
  const { data: old, error: readError } = await admin.from("availability").select("id").eq("tutor_id", TUTOR_PROFILE_ID);
  if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
  if (rows.length) {
    const { error } = await admin.from("availability").insert(rows);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const oldIds = (old ?? []).map((r) => r.id);
  if (oldIds.length) {
    const { error: delError } = await admin.from("availability").delete().in("id", oldIds);
    if (delError) return NextResponse.json({ error: delError.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, count: rows.length });
}
