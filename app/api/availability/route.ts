import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOpenSlots } from "@/lib/availability";

export const dynamic = "force-dynamic";

// Public: open booking slots (dates and times only; no session details).
export async function GET() {
  try {
    const days = await getOpenSlots(createAdminClient());
    return NextResponse.json({ days }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Availability load failed:", e);
    return NextResponse.json({ error: "Couldn't load available times." }, { status: 500 });
  }
}
