// Shared helpers for AI-assisted emails (weekly digest, countdown plans).
// Everything that came from a person or from the AI must go through esc()
// before it is placed into HTML.

export const SITE_URL = "https://mshoracetutoring.com";
export const TUTOR_EMAIL = "MsHoraceTutoring06@gmail.com";
export const FROM_ADDRESS = "Stenita at MsHorace Tutoring <hello@mshoracetutoring.com>";

export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Plain text with line breaks -> safe HTML paragraphs */
export function paragraphs(text: string, style = "margin:0 0 14px;font-size:14px;color:#374151;line-height:1.7;"): string {
  return String(text ?? "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${style}">${esc(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

export function emailShell(eyebrow: string, title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<div style="max-width:600px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.10);">
  <div style="background:linear-gradient(135deg,#5b21b6,#7c3aed);padding:26px 32px 22px;">
    <p style="margin:0;font-size:12px;font-weight:700;color:#ddd6fe;text-transform:uppercase;letter-spacing:0.08em;">${esc(eyebrow)}</p>
    <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;font-weight:800;color:#fff;">${esc(title)}</h1>
  </div>
  <div style="padding:28px 32px;">
    ${bodyHtml}
  </div>
  <div style="background:#f5f3ff;padding:20px 32px;text-align:center;">
    <img src="${SITE_URL}/Logo.png" alt="MsHorace Tutoring" width="90" style="display:block;margin:0 auto 10px;" />
    <p style="margin:0 0 4px;color:#6b7280;font-size:12px;">Questions? Just reply to this email or write to <a href="mailto:${TUTOR_EMAIL}" style="color:#7c3aed;">${TUTOR_EMAIL}</a></p>
    <p style="margin:0;color:#9ca3af;font-size:12px;">MsHorace Tutoring · Pre-Algebra &amp; Algebra 1 · <a href="${SITE_URL}" style="color:#7c3aed;">mshoracetutoring.com</a></p>
  </div>
</div>
</body>
</html>`;
}

export function button(href: string, label: string, color = "#7c3aed"): string {
  return `<a href="${esc(href)}" style="display:inline-block;background:${color};color:#fff;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;text-decoration:none;">${esc(label)}</a>`;
}

/** Pull the first JSON object out of a model reply */
export function extractJson<T>(text: string): T {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI reply did not contain JSON");
  return JSON.parse(match[0]) as T;
}

/** Today's calendar date in Eastern Time as YYYY-MM-DD */
export function todayET(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T12:00:00Z`) - Date.parse(`${fromIso}T12:00:00Z`)) / 86_400_000);
}

export function prettyDate(isoDate: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
}
