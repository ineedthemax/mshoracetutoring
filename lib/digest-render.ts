// Pure rendering for the weekly parent digest. Safe to import in client
// components (used for the live preview on /admin/digests).
import { emailShell, esc, paragraphs, prettyDate, button, SITE_URL } from "./email-shell";

export interface DigestContent {
  intro: string;
  highlights: string[];
  focus: string;
  at_home: string;
  next_up: string;
}

export interface DigestStats {
  sessionsThisWeek: number;
  totalSessions: number;
  confidenceLatest: number | null;
  confidenceFirst: number | null;
  upcoming: { date: string; time: string | null }[];
}

export interface DigestRenderInput {
  parentName: string | null;
  studentName: string | null;
  weekStart: string;
  weekEnd: string;
  content: DigestContent;
  stats: DigestStats | null;
}

function statTile(label: string, value: string, sub?: string): string {
  return `<td style="width:33%;padding:12px 10px;text-align:center;background:#faf5ff;border-radius:10px;">
    <div style="font-size:22px;font-weight:800;color:#5b21b6;">${esc(value)}</div>
    <div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em;margin-top:2px;">${esc(label)}</div>
    ${sub ? `<div style="font-size:11px;color:#059669;margin-top:2px;">${esc(sub)}</div>` : ""}
  </td>`;
}

export function renderDigestEmail(input: DigestRenderInput): { html: string; text: string } {
  const { content, stats } = input;
  const firstName = (input.parentName || "there").split(" ")[0];
  const student = input.studentName
    ? input.studentName.split(" & ").map((n) => n.trim().split(" ")[0]).join(" & ")
    : "your student";
  const range = `${prettyDate(input.weekStart, { month: "short", day: "numeric" })} – ${prettyDate(input.weekEnd, { month: "short", day: "numeric" })}`;
  const highlights = (content.highlights ?? []).map((h) => h.trim()).filter(Boolean);

  let statsHtml = "";
  if (stats) {
    let confSub: string | undefined;
    if (stats.confidenceLatest != null && stats.confidenceFirst != null && stats.totalSessions > 1) {
      const diff = stats.confidenceLatest - stats.confidenceFirst;
      if (diff > 0) confSub = `up ${diff} since first session`;
    }
    statsHtml = `<table role="presentation" style="width:100%;border-collapse:separate;border-spacing:6px;margin:0 0 20px;"><tr>
      ${statTile("This week", String(stats.sessionsThisWeek), stats.sessionsThisWeek === 1 ? "session" : "sessions")}
      ${statTile("Confidence", stats.confidenceLatest != null ? `${stats.confidenceLatest}/100` : "—", confSub)}
      ${statTile("Total sessions", String(stats.totalSessions))}
    </tr></table>`;
  }

  const upcoming = stats?.upcoming ?? [];
  const upcomingHtml = upcoming.length
    ? `<ul style="margin:8px 0 0;padding-left:18px;color:#374151;font-size:14px;line-height:1.8;">${upcoming
        .map((u) => `<li>${esc(prettyDate(u.date))}${u.time ? ` at ${esc(u.time)} ET` : ""}</li>`)
        .join("")}</ul>`
    : `<p style="margin:8px 0 0;font-size:14px;color:#374151;">No sessions on the calendar yet.</p>
       <div style="margin-top:12px;">${button(`${SITE_URL}/book`, "Book the next session")}</div>`;

  const body = `
    <p style="margin:0 0 16px;font-size:15px;color:#111827;">Hi ${esc(firstName)},</p>
    ${paragraphs(content.intro)}
    ${statsHtml}
    ${highlights.length ? `<h2 style="margin:0 0 8px;font-size:15px;color:#111827;">This week's highlights</h2>
      <ul style="margin:0 0 20px;padding-left:18px;color:#374151;font-size:14px;line-height:1.8;">${highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
    ${content.focus ? `<h2 style="margin:0 0 8px;font-size:15px;color:#111827;">What we're working on next</h2>${paragraphs(content.focus)}` : ""}
    ${content.at_home ? `<div style="background:#f0fdf4;border-left:4px solid #22c55e;border-radius:0 10px 10px 0;padding:14px 18px;margin:4px 0 20px;">
      <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#15803d;">Try this at home (10 minutes)</p>
      ${paragraphs(content.at_home, "margin:0;font-size:14px;color:#166534;line-height:1.7;")}
    </div>` : ""}
    <h2 style="margin:0 0 4px;font-size:15px;color:#111827;">Coming up</h2>
    ${content.next_up ? paragraphs(content.next_up, "margin:0;font-size:14px;color:#374151;line-height:1.7;") : ""}
    ${upcomingHtml}
    <p style="margin:24px 0 0;font-size:14px;color:#374151;">See you soon,<br/><strong>Ms. Horace</strong></p>`;

  const html = emailShell(`Weekly update · ${range}`, `${student}'s week in math`, body);

  const text = [
    `Hi ${firstName},`,
    "",
    content.intro,
    "",
    stats ? `This week: ${stats.sessionsThisWeek} session(s). Confidence: ${stats.confidenceLatest ?? "—"}/100. Total sessions: ${stats.totalSessions}.` : "",
    "",
    highlights.length ? `This week's highlights:\n${highlights.map((h) => `- ${h}`).join("\n")}` : "",
    "",
    content.focus ? `What we're working on next:\n${content.focus}` : "",
    "",
    content.at_home ? `Try this at home (10 minutes):\n${content.at_home}` : "",
    "",
    `Coming up:\n${content.next_up ?? ""}`,
    upcoming.length ? upcoming.map((u) => `- ${prettyDate(u.date)}${u.time ? ` at ${u.time} ET` : ""}`).join("\n") : `Book the next session: ${SITE_URL}/book`,
    "",
    "See you soon,",
    "Ms. Horace",
  ]
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n");

  return { html, text };
}
