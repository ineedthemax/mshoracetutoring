import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { HOMEWORK_BUCKET, HOMEWORK_TYPES } from "@/lib/homework";
import { esc, FROM_ADDRESS, SITE_URL, TUTOR_EMAIL } from "@/lib/email-shell";

const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const clean = (v: unknown, max: number) => String(v ?? "").replace(/<[^>]*>/g, "").trim().slice(0, max);

async function currentStudent() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  return {
    id: user.id,
    name: (user.user_metadata?.name as string | undefined) ?? user.email ?? "Student",
    parentEmail: ((user.user_metadata?.parent_email as string | undefined) ?? user.email ?? "").toLowerCase(),
  };
}

// The student's own uploads (with short-lived view links) and recent sessions to link to.
export async function GET() {
  const me = await currentStudent();
  if (!me) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const admin = createAdminClient();

  const { data: rows } = await admin
    .from("homework_uploads")
    .select("id, file_url, file_name, file_type, topic, note, created_at, reviewed_at, session_id")
    .eq("uploaded_by", me.id)
    .order("created_at", { ascending: false })
    .limit(30);

  const uploads = await Promise.all(
    (rows ?? []).map(async (r) => {
      const { data } = await admin.storage.from(HOMEWORK_BUCKET).createSignedUrl(r.file_url, 3600);
      return { ...r, view_url: data?.signedUrl ?? null };
    })
  );

  const { data: sessions } = me.parentEmail
    ? await admin
        .from("sessions")
        .select("id, subject, session_date, session_time, status")
        .ilike("parent_email", likeEscape(me.parentEmail))
        .not("status", "in", "(cancelled,no-show)")
        .order("session_date", { ascending: false })
        .limit(8)
    : { data: [] };

  return NextResponse.json({ uploads, sessions: sessions ?? [] });
}

// Record an upload the browser already stored in the student's own folder, then tell Ms. Horace.
export async function POST(req: NextRequest) {
  const me = await currentStudent();
  if (!me) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const path = String(body.path ?? "");
  const fileName = clean(body.fileName, 120) || "homework";
  const fileType = clean(body.fileType, 60);
  const topic = clean(body.topic, 80);
  const note = clean(body.note, 1000);
  const sessionId = /^[0-9a-f-]{36}$/i.test(String(body.sessionId ?? "")) ? String(body.sessionId) : null;

  // The file must be in this student's own folder and actually exist
  const prefix = `${me.id}/`;
  if (!path.startsWith(prefix) || path.includes("..") || path.slice(prefix.length).includes("/")) {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  if (!HOMEWORK_TYPES.includes(fileType)) return NextResponse.json({ error: "Please upload a PDF or a photo." }, { status: 400 });

  const admin = createAdminClient();
  const { data: found } = await admin.storage.from(HOMEWORK_BUCKET).list(me.id, { search: path.slice(prefix.length), limit: 1 });
  if (!found?.length) return NextResponse.json({ error: "We couldn't find the uploaded file. Please try again." }, { status: 400 });

  // Only link to a session that belongs to this family
  let linkedSession: { id: string; subject: string | null; session_date: string | null } | null = null;
  if (sessionId && me.parentEmail) {
    const { data } = await admin.from("sessions").select("id, subject, session_date").eq("id", sessionId).ilike("parent_email", likeEscape(me.parentEmail)).maybeSingle();
    linkedSession = data ?? null;
  }

  const { data: row, error } = await admin
    .from("homework_uploads")
    .insert({
      uploaded_by: me.id,
      parent_email: me.parentEmail || null,
      student_name: me.name,
      file_url: path,
      file_name: fileName,
      file_type: fileType,
      topic: topic || null,
      note: note || null,
      session_id: linkedSession?.id ?? null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("Homework insert failed:", error);
    return NextResponse.json({ error: "We couldn't save your upload. Please try again." }, { status: 500 });
  }

  try {
    const { data: link } = await admin.storage.from(HOMEWORK_BUCKET).createSignedUrl(path, 7 * 24 * 3600);
    await new Resend(process.env.RESEND_API_KEY!).emails.send({
      from: FROM_ADDRESS,
      to: [TUTOR_EMAIL],
      subject: `New homework from ${me.name}${topic ? `: ${topic}` : ""}`,
      html: `<div style="font-family:Arial,sans-serif;padding:20px;color:#374151;font-size:14px;line-height:1.7;max-width:520px;">
        <p><strong>${esc(me.name)}</strong> uploaded homework${me.parentEmail ? ` (family: ${esc(me.parentEmail)})` : ""}.</p>
        <p>File: ${esc(fileName)}${topic ? `<br/>Topic: ${esc(topic)}` : ""}${linkedSession ? `<br/>Session: ${esc(linkedSession.subject ?? "")} on ${esc(linkedSession.session_date ?? "")}` : ""}</p>
        ${note ? `<p style="background:#f5f3ff;border-radius:8px;padding:10px 14px;">${esc(note)}</p>` : ""}
        <p>${link?.signedUrl ? `<a href="${esc(link.signedUrl)}" style="color:#7c3aed;font-weight:600;">Open the file</a> (link works for 7 days) · ` : ""}<a href="${SITE_URL}/admin/homework" style="color:#7c3aed;">All homework</a></p>
      </div>`,
    });
  } catch (e) {
    console.error("Homework notification failed:", e);
  }

  return NextResponse.json({ ok: true, id: row.id });
}
