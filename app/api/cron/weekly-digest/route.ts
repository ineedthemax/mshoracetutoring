import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateWeeklyDigests } from "@/lib/digest";
import { FROM_ADDRESS, SITE_URL, TUTOR_EMAIL, esc, todayET } from "@/lib/email-shell";

export const maxDuration = 300;

// Runs Friday morning (see vercel.json). Drafts digests only — nothing is
// sent to parents until Ms. Horace reviews them on /admin/digests.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const result = await generateWeeklyDigests(admin, todayET());

  if (result.created > 0 || result.failed.length > 0) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY!);
      await resend.emails.send({
        from: FROM_ADDRESS,
        to: [TUTOR_EMAIL],
        subject: `${result.created} weekly parent update${result.created === 1 ? "" : "s"} ready to review`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;padding:24px;color:#374151;">
          <p style="font-size:15px;">Good morning! This week's parent updates are drafted and waiting for you.</p>
          <p style="font-size:14px;"><strong>${result.created}</strong> draft${result.created === 1 ? "" : "s"} ready${result.failed.length ? ` · <strong style="color:#dc2626;">${result.failed.length}</strong> could not be drafted (${result.failed.map((f) => esc(f.email)).join(", ")})` : ""}.</p>
          <p style="font-size:14px;">Nothing has been sent to parents yet. Review, edit if needed, and send:</p>
          <p><a href="${SITE_URL}/admin/digests" style="display:inline-block;background:#7c3aed;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700;">Review this week's updates</a></p>
        </div>`,
      });
    } catch (e) {
      console.error("Digest notification failed:", e);
    }
  }

  return NextResponse.json(result);
}
