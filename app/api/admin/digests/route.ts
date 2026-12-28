import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateWeeklyDigests, sendDigest } from "@/lib/digest";
import { todayET } from "@/lib/email-shell";
import { isAdmin } from "@/lib/auth/roles";

export const maxDuration = 300;

type Body =
  | { action: "generate"; weekEnd?: string }
  | { action: "save"; id: string; subject_line: string; content: unknown }
  | { action: "send"; ids: string[] }
  | { action: "skip" | "restore"; id: string };

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!isAdmin(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as Body;
  const admin = createAdminClient();

  switch (body.action) {
    case "generate": {
      const weekEnd = body.weekEnd && /^\d{4}-\d{2}-\d{2}$/.test(body.weekEnd) ? body.weekEnd : todayET();
      const result = await generateWeeklyDigests(admin, weekEnd);
      return NextResponse.json(result);
    }

    case "save": {
      const c = body.content as Record<string, unknown>;
      const content = {
        intro: String(c?.intro ?? "").slice(0, 2000),
        highlights: Array.isArray(c?.highlights) ? (c.highlights as unknown[]).map(String).filter((h) => h.trim()).slice(0, 8) : [],
        focus: String(c?.focus ?? "").slice(0, 2000),
        at_home: String(c?.at_home ?? "").slice(0, 2000),
        next_up: String(c?.next_up ?? "").slice(0, 2000),
      };
      const { error } = await admin
        .from("parent_digests")
        .update({ subject_line: String(body.subject_line ?? "").slice(0, 120), content })
        .eq("id", body.id)
        .eq("status", "draft");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    case "send": {
      const results: Record<string, { ok: boolean; error?: string }> = {};
      for (const id of (body.ids ?? []).slice(0, 100)) {
        results[id] = await sendDigest(admin, id);
      }
      return NextResponse.json({ results });
    }

    case "skip":
    case "restore": {
      const { error } = await admin
        .from("parent_digests")
        .update({ status: body.action === "skip" ? "skipped" : "draft" })
        .eq("id", body.id)
        .neq("status", "sent");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
}
