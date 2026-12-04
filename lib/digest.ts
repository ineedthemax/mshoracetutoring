// Server-only: drafts weekly parent digests from the week's session reports.
// Drafts are saved with status "draft" and only go out after Ms. Horace
// reviews them on /admin/digests.
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { addDays, extractJson, FROM_ADDRESS, TUTOR_EMAIL } from "./email-shell";
import { renderDigestEmail, type DigestContent, type DigestStats } from "./digest-render";

const AI_MODEL = "claude-haiku-4-5";

type Report = {
  parent_email: string | null;
  student_name: string | null;
  subject: string | null;
  session_date: string | null;
  created_at: string;
  topics_covered: string[] | null;
  wins: string | null;
  skill_gaps: string | null;
  areas_to_improve: string | null;
  homework_assigned: string | null;
  recommended_next_step: string | null;
  confidence_score: number | null;
  student_confidence: number | null;
  attendance: string | null;
};

const reportDate = (r: Report) => r.session_date ?? r.created_at.slice(0, 10);
const confidence = (r: Report) => r.confidence_score ?? r.student_confidence ?? null;
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

function describeReport(r: Report): string {
  return [
    `Date: ${reportDate(r)} | Student: ${r.student_name ?? "unknown"} | Subject: ${r.subject ?? ""} | Attendance: ${r.attendance ?? "present"}`,
    r.topics_covered?.length ? `Topics: ${r.topics_covered.join(", ")}` : "",
    r.wins ? `Wins: ${r.wins}` : "",
    r.areas_to_improve || r.skill_gaps ? `Needs more practice: ${r.areas_to_improve || r.skill_gaps}` : "",
    r.homework_assigned ? `Homework: ${r.homework_assigned}` : "",
    r.recommended_next_step ? `Next step: ${r.recommended_next_step}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function writeDigest(parentFirst: string, students: string[], reports: Report[], hasUpcoming: boolean): Promise<{ subject_line: string; content: DigestContent }> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  const prompt = `You are drafting a short weekly update email from Ms. Stenita Horace, a Pre-Algebra and Algebra 1 tutor, to a parent named ${parentFirst}. Ms. Horace will review and edit it before it is sent.

Student(s): ${students.join(", ")}

This week's session reports, written by Ms. Horace:
${reports.map(describeReport).join("\n\n")}

${hasUpcoming ? "The student has sessions already booked (the dates are listed in the email separately)." : "The student has no upcoming sessions booked yet."}

Rules:
- Write in first person as Ms. Horace. Warm, specific, professional, plain language a busy parent can read in one minute.
- Use only facts from the reports. Do not invent scores, grades, test results, or topics.
- Do not mention confidence numbers; they are shown separately.
- If there are several students, mention each by first name.
- Frame anything that needs practice positively and specifically.
- No emojis. No exclamation-mark overload.

Return ONLY a JSON object:
{
  "subject_line": "under 60 characters, includes the student's first name",
  "intro": "2-3 sentences summarizing the week",
  "highlights": ["2-4 items, one sentence each, concrete wins from the reports"],
  "focus": "1-2 sentences on what needs more practice and what we will work on next",
  "at_home": "one concrete 10-minute activity a parent can do at home tied to this week's topic, 1-3 sentences",
  "next_up": "1-2 sentences about what's next${hasUpcoming ? "" : ", gently encouraging them to book the next session"}"
}`;

  const message = await client.messages.create({
    model: AI_MODEL,
    max_tokens: 900,
    messages: [{ role: "user", content: prompt }],
  });
  const text = message.content[0]?.type === "text" ? message.content[0].text : "";
  const raw = extractJson<Partial<DigestContent> & { subject_line?: string }>(text);

  return {
    subject_line: String(raw.subject_line ?? `${students[0]?.split(" ")[0] ?? "Your student"}'s week in math`).slice(0, 120),
    content: {
      intro: String(raw.intro ?? ""),
      highlights: Array.isArray(raw.highlights) ? raw.highlights.map(String).slice(0, 5) : [],
      focus: String(raw.focus ?? ""),
      at_home: String(raw.at_home ?? ""),
      next_up: String(raw.next_up ?? ""),
    },
  };
}

export interface DigestRunResult {
  weekStart: string;
  weekEnd: string;
  created: number;
  alreadyDrafted: number;
  failed: { email: string; error: string }[];
}

/**
 * Draft one digest per family that had at least one session report in the
 * 7 days ending on `weekEnd` (YYYY-MM-DD, Eastern). Existing drafts for the
 * same week are left alone so Ms. Horace's edits are never overwritten.
 */
export async function generateWeeklyDigests(admin: SupabaseClient, weekEnd: string): Promise<DigestRunResult> {
  const weekStart = addDays(weekEnd, -6);
  const result: DigestRunResult = { weekStart, weekEnd, created: 0, alreadyDrafted: 0, failed: [] };

  const { data: weekReports, error } = await admin
    .from("session_reports")
    .select("*")
    .not("parent_email", "is", null)
    .gte("session_date", weekStart)
    .lte("session_date", weekEnd);
  if (error) throw new Error(`Could not load reports: ${error.message}`);

  const byFamily = new Map<string, Report[]>();
  for (const r of (weekReports ?? []) as Report[]) {
    const key = r.parent_email!.trim().toLowerCase();
    if (!byFamily.has(key)) byFamily.set(key, []);
    byFamily.get(key)!.push(r);
  }

  for (const [email, reports] of byFamily) {
    try {
      const { data: existing } = await admin
        .from("parent_digests")
        .select("id")
        .eq("parent_email", email)
        .eq("week_start", weekStart)
        .maybeSingle();
      if (existing) {
        result.alreadyDrafted++;
        continue;
      }

      reports.sort((a, b) => reportDate(a).localeCompare(reportDate(b)));

      const { data: history } = await admin
        .from("session_reports")
        .select("session_date, created_at, confidence_score, student_confidence")
        .ilike("parent_email", likeEscape(email))
        .order("created_at", { ascending: true });
      const hist = (history ?? []) as Report[];
      const firstConf = hist.map(confidence).find((c) => c != null) ?? null;
      const latestConf = [...reports].reverse().map(confidence).find((c) => c != null) ?? null;

      const { data: upcomingRows } = await admin
        .from("sessions")
        .select("session_date, session_time, parent_name")
        .ilike("parent_email", likeEscape(email))
        .in("status", ["upcoming", "confirmed"])
        .gt("session_date", weekEnd)
        .order("session_date", { ascending: true })
        .limit(5);

      const { data: anySession } = await admin
        .from("sessions")
        .select("parent_name")
        .ilike("parent_email", likeEscape(email))
        .not("parent_name", "is", null)
        .limit(1)
        .maybeSingle();

      const parentName: string | null = anySession?.parent_name ?? null;
      const students = [...new Set(reports.map((r) => r.student_name).filter((n): n is string => !!n))];

      const stats: DigestStats = {
        sessionsThisWeek: reports.filter((r) => r.attendance !== "absent").length,
        totalSessions: hist.length,
        confidenceLatest: latestConf,
        confidenceFirst: firstConf,
        upcoming: (upcomingRows ?? []).map((u) => ({ date: u.session_date as string, time: (u.session_time as string) ?? null })),
      };

      const draft = await writeDigest((parentName ?? "there").split(" ")[0], students.length ? students : ["your student"], reports, stats.upcoming.length > 0);

      const { error: insertError } = await admin.from("parent_digests").insert({
        parent_email: email,
        parent_name: parentName,
        student_name: students.join(" & ") || null,
        week_start: weekStart,
        week_end: weekEnd,
        subject_line: draft.subject_line,
        content: draft.content,
        stats,
        status: "draft",
      });
      if (insertError) throw new Error(insertError.message);
      result.created++;
    } catch (e: unknown) {
      result.failed.push({ email, error: e instanceof Error ? e.message : String(e) });
    }
  }

  return result;
}

type DigestRow = {
  id: string;
  parent_email: string;
  parent_name: string | null;
  student_name: string | null;
  week_start: string;
  week_end: string;
  subject_line: string;
  content: DigestContent;
  stats: DigestStats | null;
  status: string;
};

/** Send one reviewed draft. Marks it sent or failed. */
export async function sendDigest(admin: SupabaseClient, id: string): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await admin.from("parent_digests").select("*").eq("id", id).single();
  if (error || !data) return { ok: false, error: error?.message ?? "Not found" };
  const row = data as DigestRow;
  if (row.status === "sent") return { ok: false, error: "Already sent" };

  const { html, text } = renderDigestEmail({
    parentName: row.parent_name,
    studentName: row.student_name,
    weekStart: row.week_start,
    weekEnd: row.week_end,
    content: row.content,
    stats: row.stats,
  });

  const resend = new Resend(process.env.RESEND_API_KEY!);
  const { error: sendError } = await resend.emails.send({
    from: FROM_ADDRESS,
    to: [row.parent_email],
    replyTo: TUTOR_EMAIL,
    subject: row.subject_line,
    html,
    text,
  });

  if (sendError) {
    await admin.from("parent_digests").update({ status: "failed", error: sendError.message }).eq("id", id);
    return { ok: false, error: sendError.message };
  }
  await admin.from("parent_digests").update({ status: "sent", sent_at: new Date().toISOString(), error: null }).eq("id", id);
  return { ok: true };
}
