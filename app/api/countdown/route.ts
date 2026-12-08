import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateCountdownPlan, renderCountdownEmail, standardCountdownPlan, validateCountdownBody } from "@/lib/countdown";
import { buildPhases, recommendPack, type CountdownResult } from "@/lib/countdown-shared";
import { daysBetween, esc, FROM_ADDRESS, prettyDate, TUTOR_EMAIL, todayET } from "@/lib/email-shell";

export const maxDuration = 60;

// Public test countdown plan (lead magnet). Saves the parent as a lead so the
// existing follow-up emails pick them up.
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (body.website) return NextResponse.json({ error: "Invalid request" }, { status: 400 }); // honeypot

  const parentName = String(body.parentName ?? "").replace(/<[^>]*>/g, "").trim().slice(0, 80);
  const parentEmail = String(body.parentEmail ?? "").trim().toLowerCase().slice(0, 200);
  if (!parentName) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });

  const today = todayET();
  const checked = validateCountdownBody(body, today);
  if ("error" in checked) return NextResponse.json({ error: checked.error }, { status: 400 });
  const input = checked.value;

  const admin = createAdminClient();

  // Rate limits: 3 per IP per hour, 3 per email per day
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [{ count: ipCount }, { count: emailCount }] = await Promise.all([
    admin.from("countdown_plans").select("id", { count: "exact", head: true }).eq("ip_address", ip).gte("created_at", hourAgo),
    admin.from("countdown_plans").select("id", { count: "exact", head: true }).eq("parent_email", parentEmail).gte("created_at", dayAgo),
  ]);
  if ((ipCount ?? 0) >= 3 || (emailCount ?? 0) >= 3) {
    return NextResponse.json({ error: "You've made a few plans already today. Check your email for them, or try again tomorrow." }, { status: 429 });
  }

  const phases = buildPhases(today, input.testDate);
  const daysLeft = daysBetween(today, input.testDate);

  let plan;
  let aiError: string | null = null;
  try {
    plan = await generateCountdownPlan({ ...input, today, phases });
  } catch (e) {
    // Never show the parent an error: send the standard plan and tell Ms. Horace why.
    aiError = e instanceof Error ? e.message : String(e);
    console.error("Countdown AI failed, using standard plan:", aiError);
    plan = standardCountdownPlan({ ...input, today, phases });
  }

  const pack = recommendPack(daysLeft);

  const { data: saved } = await admin
    .from("countdown_plans")
    .insert({
      source: "public",
      parent_email: parentEmail,
      parent_name: parentName,
      student_name: input.studentName,
      grade_level: input.gradeLevel,
      subject: input.subject,
      test_date: input.testDate,
      test_type: input.testType,
      topics: input.topics || null,
      plan,
      recommended_pack: pack.name,
      ip_address: ip,
    })
    .select("id")
    .single();

  const result: CountdownResult = {
    id: saved?.id ?? null,
    studentName: input.studentName,
    subject: input.subject,
    testType: input.testType,
    testDate: input.testDate,
    today,
    daysLeft,
    plan,
    pack,
  };

  // Save as a lead (once per email) so the day-3 follow-up runs
  try {
    const { data: existingLead } = await admin.from("leads").select("id").eq("email", parentEmail).limit(1).maybeSingle();
    if (!existingLead) {
      await admin.from("leads").insert({
        name: parentName,
        email: parentEmail,
        grade: input.gradeLevel,
        subject: input.subject,
        source: "test-countdown",
        status: "new",
        notes: `${input.testType} on ${input.testDate}${input.topics ? ` · Topics: ${input.topics}` : ""} · Suggested: ${pack.name}`,
        follow_up_1_sent_at: new Date().toISOString(),
      });
    }
  } catch (e) {
    console.error("Countdown lead save failed:", e);
  }

  // Email the plan to the parent and let Ms. Horace know
  try {
    const resend = new Resend(process.env.RESEND_API_KEY!);
    const email = renderCountdownEmail(result, parentName);
    await resend.emails.send({ from: FROM_ADDRESS, to: [parentEmail], replyTo: TUTOR_EMAIL, subject: email.subject, html: email.html, text: email.text });
    await resend.emails.send({
      from: FROM_ADDRESS,
      to: [TUTOR_EMAIL],
      subject: `New test countdown lead: ${parentName} (${input.subject}, ${daysLeft} days)`,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;color:#374151;font-size:14px;line-height:1.7;">
        <p><strong>${esc(parentName)}</strong> (${esc(parentEmail)}) made a test countdown plan.</p>
        <p>Student: ${esc(input.studentName)}, ${esc(input.gradeLevel)}<br/>${esc(input.subject)} · ${esc(input.testType)} on ${esc(prettyDate(input.testDate))} (${daysLeft} days)<br/>${input.topics ? `Topics: ${esc(input.topics)}<br/>` : ""}Suggested: ${esc(pack.name)}</p>
        <p>They're in your Leads list and will get the day-3 follow-up automatically.</p>
        ${aiError ? `<p style="color:#b91c1c;font-size:12px;">Note: the AI couldn't write this plan, so they received the standard plan instead. Reason: ${esc(aiError).slice(0, 600)}</p>` : ""}
      </div>`,
    });
  } catch (e) {
    console.error("Countdown email failed:", e);
  }

  return NextResponse.json(result);
}
