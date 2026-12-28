import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { askJson } from "@/lib/ai";
import { isAdmin } from "@/lib/auth/roles";

export const maxDuration = 60;

// Admin-only: open /api/admin/ai-check in the browser to confirm the AI connection works.
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!isAdmin(user)) {
    return NextResponse.json({ error: "Log in as admin first" }, { status: 401 });
  }
  const started = Date.now();
  try {
    const { data, model } = await askJson<{ ok?: boolean }>('Reply with exactly this JSON: {"ok": true}', 50);
    return NextResponse.json({ working: data.ok === true, model, seconds: (Date.now() - started) / 1000 });
  } catch (e) {
    return NextResponse.json({ working: false, reason: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
