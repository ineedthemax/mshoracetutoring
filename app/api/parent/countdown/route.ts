import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateCountdownPlan, renderCountdownEmail, standardCountdownPlan, validateCountdownBody } from "@/lib/countdown";
import { buildPhases, recommendPack, type CountdownResult } from "@/lib/countdown-shared";
import { daysBetween, esc, FROM_ADDRESS, TUTOR_EMAIL, todayET } from "@/lib/email-shell";

export const maxDuration = 60;

// Parent dashboard version: same plan, but informed by the student's own
// session reports (skills Ms. Horace noted need practice).
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const parentEmail = user.email.toLowerCase();
  const parentName: string = user.user_metadata?.name ?? "";

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const today = todayET();
  const checked = validateCountdownBody(body, today);
  if ("error" in checked) return NextResponse.json({ error: checked.error }, { status: 400 });
  const input = checked.value;

  const admin = createAdminClient();

  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await admin.from("countdown_plans").select("id", { count: "exact", head: true }).eq("parent_email", parentEmail).gte("created_at", dayAgo);
  if ((count ?? 0) >= 10) return NextResponse.json({ error: "You've made 10 plans today. Please try again tomorrow." }, { status: 429 });

  // Pull context from recent session reports for this family
  const { data: reports } = await admin
    .from("session_reports")
    .select("student_name, subject, topics_covered, areas_to_improve, skill_gaps, session_date")
    .ilike("parent_email", parentEmail.replace(/[\\%_]/g, (c) => `\\${c}`))
    .order("session_date", { ascending: false })
    .limit(12);

  const first = input.studentName.split(" ")[0].toLowerCase();
  const relevant = (reports ?? []).filter((r) => {
    const sameStudent = !r.student_name || r.student_name.toLowerCase().startsWith(first);
    return sameStudent && (!r.subject || r.subject === input.subject);
  }).slice(0, 6);

  const knownGaps = [...new Set(relevant.map((r) => (r.areas_to_improve || r.skill_gaps || "").trim()).filter(Boolean))].slice(0, 5);
  const recentTopics = [...new Set(relevant.flatMap((r) => r.topics_covered ?? []).filter(Boolean))].slice(0, 8);

  const phases = buildPhases(today, input.testDate);
  const daysLeft = daysBetween(today, input.testDate);

  let plan;
  let aiError: string | null = null;
  try {
    plan = await generateCountdownPlan({ ...input, today, phases, knownGaps, recentTopics });
  } catch (e) {
    aiError = e instanceof Error ? e.message : String(e);
    console.error("Parent countdown AI failed, using standard plan:", aiError);
    plan = standardCountdownPlan({ ...input, today, phases, knownGaps, recentTopics });
    try {
      await new Resend(process.env.RESEND_API_KEY!).emails.send({
        from: FROM_ADDRESS,
        to: [TUTOR_EMAIL],
        subject: "Test countdown: AI unavailable, standard plan sent",
        html: `<div style="font-family:Arial,sans-serif;padding:20px;font-size:14px;color:#374151;"><p>${esc(parentEmail)} made a countdown plan from their dashboard. The AI couldn't write it, so they got the standard plan.</p><p style="font-size:12px;color:#b91c1c;">Reason: ${esc(aiError).slice(0, 600)}</p></div>`,
      });
    } catch {}
  }

  const pack = recommendPack(daysLeft);
  const { data: saved } = await admin
    .from("countdown_plans")
    .insert({
      source: "parent",
      parent_email: parentEmail,
      parent_name: parentName || null,
      student_name: input.studentName,
      grade_level: input.gradeLevel,
      subject: input.subject,
      test_date: input.testDate,
      test_type: input.testType,
      topics: input.topics || null,
      plan,
      recommended_pack: pack.name,
    })
    .select("id")
    .single();

  const result: CountdownResult = { id: saved?.id ?? null, studentName: input.studentName, subject: input.subject, testType: input.testType, testDate: input.testDate, today, daysLeft, plan, pack };

  if (body.emailCopy !== false) {
    try {
      const email = renderCountdownEmail(result, parentName);
      await new Resend(process.env.RESEND_API_KEY!).emails.send({ from: FROM_ADDRESS, to: [parentEmail], replyTo: TUTOR_EMAIL, subject: email.subject, html: email.html, text: email.text });
    } catch (e) {
      console.error("Parent countdown email failed:", e);
    }
  }

  return NextResponse.json({ ...result, usedReports: relevant.length });
}
