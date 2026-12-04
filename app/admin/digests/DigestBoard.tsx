"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, Mail, Eye, EyeOff, Send, SkipForward, RotateCcw, Sparkles, CheckCircle } from "lucide-react";
import { renderDigestEmail, type DigestContent, type DigestStats } from "@/lib/digest-render";
import { prettyDate } from "@/lib/email-shell";

export interface DigestItem {
  id: string;
  parent_email: string;
  parent_name: string | null;
  student_name: string | null;
  week_start: string;
  week_end: string;
  subject_line: string;
  content: DigestContent;
  stats: DigestStats | null;
  status: "draft" | "sent" | "skipped" | "failed";
  error: string | null;
  sent_at: string | null;
}

type Tab = "draft" | "sent" | "skipped";

async function call(body: unknown) {
  const res = await fetch("/api/admin/digests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export function DigestBoard({ initial }: { initial: DigestItem[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("draft");
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");
  const [sendingAll, setSendingAll] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);

  const drafts = initial.filter((d) => d.status === "draft" || d.status === "failed");
  const visible = useMemo(
    () => initial.filter((d) => (tab === "draft" ? d.status === "draft" || d.status === "failed" : d.status === tab)),
    [initial, tab]
  );

  async function generate() {
    setGenerating(true);
    setNotice("");
    try {
      const r = await call({ action: "generate" });
      setNotice(
        r.created > 0
          ? `Drafted ${r.created} update${r.created === 1 ? "" : "s"} for ${prettyDate(r.weekStart)} – ${prettyDate(r.weekEnd)}.`
          : r.alreadyDrafted > 0
            ? "This week's updates are already drafted."
            : "No session reports this week, so there's nothing to draft yet."
      );
      if (r.failed?.length) setNotice((n) => `${n} ${r.failed.length} could not be drafted.`);
      router.refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setGenerating(false);
    }
  }

  async function sendAll() {
    if (!confirmAll) {
      setConfirmAll(true);
      return;
    }
    setSendingAll(true);
    setConfirmAll(false);
    try {
      const r = await call({ action: "send", ids: drafts.map((d) => d.id) });
      const results = Object.values(r.results as Record<string, { ok: boolean }>);
      const ok = results.filter((x) => x.ok).length;
      setNotice(`Sent ${ok} of ${results.length} updates.`);
      router.refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSendingAll(false);
    }
  }

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Weekly Parent Updates</h1>
          <p className="text-gray-500 text-sm mt-1 max-w-xl">
            Every Friday morning, AI drafts an update for each family that had a session that week, using your session reports.
            Nothing goes to parents until you send it.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={generate} disabled={generating}>
            {generating ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
            Draft this week now
          </Button>
          {drafts.length > 0 && (
            <Button size="sm" onClick={sendAll} disabled={sendingAll} className={confirmAll ? "bg-green-600 hover:bg-green-700" : ""}>
              {sendingAll ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Send className="w-4 h-4 mr-1.5" />}
              {confirmAll ? `Confirm: send ${drafts.length} to parents` : `Send all ${drafts.length} drafts`}
            </Button>
          )}
        </div>
      </div>

      {notice && <p className="mb-4 text-sm bg-violet-50 text-violet-800 border border-violet-100 rounded-xl px-4 py-2.5">{notice}</p>}

      <div className="flex gap-1 mb-5 bg-gray-100 rounded-xl p-1 w-fit">
        {(["draft", "sent", "skipped"] as Tab[]).map((t) => {
          const count = initial.filter((d) => (t === "draft" ? d.status === "draft" || d.status === "failed" : d.status === t)).length;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${tab === t ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              {t === "draft" ? "To review" : t} {count > 0 && <span className="text-gray-400">({count})</span>}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 py-16 text-center">
          <Mail className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">
            {tab === "draft" ? "No updates waiting for review. New drafts appear Friday mornings." : `No ${tab} updates yet.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((d) => (
            <DigestCard key={d.id} item={d} onChanged={() => router.refresh()} />
          ))}
        </div>
      )}
    </div>
  );
}

function DigestCard({ item, onChanged }: { item: DigestItem; onChanged: () => void }) {
  const editable = item.status === "draft" || item.status === "failed";
  const [subject, setSubject] = useState(item.subject_line);
  const [content, setContent] = useState<DigestContent>(item.content);
  const [highlightsText, setHighlightsText] = useState((item.content.highlights ?? []).join("\n"));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"" | "save" | "send" | "skip">("");
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState(item.status === "failed" ? `Last send failed: ${item.error ?? "unknown error"}` : "");
  const [open, setOpen] = useState(editable);

  const current: DigestContent = { ...content, highlights: highlightsText.split("\n").map((h) => h.trim()).filter(Boolean) };
  const html = preview
    ? renderDigestEmail({ parentName: item.parent_name, studentName: item.student_name, weekStart: item.week_start, weekEnd: item.week_end, content: current, stats: item.stats }).html
    : "";

  function set<K extends keyof DigestContent>(key: K, value: DigestContent[K]) {
    setContent((c) => ({ ...c, [key]: value }));
    setDirty(true);
  }

  async function save() {
    await call({ action: "save", id: item.id, subject_line: subject, content: current });
    setDirty(false);
  }

  async function run(kind: "save" | "send" | "skip" | "restore") {
    setBusy(kind === "restore" ? "skip" : kind);
    setMessage("");
    try {
      if (kind === "save") {
        await save();
        setMessage("Saved.");
      } else if (kind === "send") {
        if (dirty) await save();
        const r = await call({ action: "send", ids: [item.id] });
        const res = r.results[item.id];
        if (!res?.ok) throw new Error(res?.error || "Send failed");
        onChanged();
      } else {
        await call({ action: kind, id: item.id });
        onChanged();
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy("");
    }
  }

  const s = item.stats;
  const field = "w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:bg-gray-50";
  const label = "block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5";

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <button onClick={() => setOpen((o) => !o)} className="w-full text-left px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">
            {item.student_name ?? "Student"} <span className="text-gray-400 font-normal">· {item.parent_name ?? item.parent_email}</span>
          </p>
          <p className="text-xs text-gray-400 mt-0.5">
            {item.parent_email} · Week of {prettyDate(item.week_start)} – {prettyDate(item.week_end)}
            {s ? ` · ${s.sessionsThisWeek} session${s.sessionsThisWeek === 1 ? "" : "s"}` : ""}
            {s?.confidenceLatest != null ? ` · confidence ${s.confidenceLatest}` : ""}
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full w-fit capitalize ${
            item.status === "sent" ? "bg-green-50 text-green-700" : item.status === "failed" ? "bg-red-50 text-red-600" : item.status === "skipped" ? "bg-gray-100 text-gray-500" : "bg-violet-50 text-violet-700"
          }`}
        >
          {item.status === "sent" && item.sent_at ? `Sent ${new Date(item.sent_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : item.status === "draft" ? "Needs review" : item.status}
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 border-t border-gray-50 pt-4">
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <div>
                <label className={label}>Email subject</label>
                <input className={field} value={subject} disabled={!editable} onChange={(e) => { setSubject(e.target.value); setDirty(true); }} />
              </div>
              <div>
                <label className={label}>Opening</label>
                <textarea className={field} rows={3} value={content.intro} disabled={!editable} onChange={(e) => set("intro", e.target.value)} />
              </div>
              <div>
                <label className={label}>Highlights (one per line)</label>
                <textarea className={field} rows={4} value={highlightsText} disabled={!editable} onChange={(e) => { setHighlightsText(e.target.value); setDirty(true); }} />
              </div>
              <div>
                <label className={label}>What we&apos;re working on next</label>
                <textarea className={field} rows={2} value={content.focus} disabled={!editable} onChange={(e) => set("focus", e.target.value)} />
              </div>
              <div>
                <label className={label}>Try this at home</label>
                <textarea className={field} rows={2} value={content.at_home} disabled={!editable} onChange={(e) => set("at_home", e.target.value)} />
              </div>
              <div>
                <label className={label}>Coming up</label>
                <textarea className={field} rows={2} value={content.next_up} disabled={!editable} onChange={(e) => set("next_up", e.target.value)} />
                <p className="text-xs text-gray-400 mt-1">
                  {s?.upcoming?.length ? `Booked dates are added automatically: ${s.upcoming.map((u) => prettyDate(u.date)).join(", ")}.` : "No sessions booked, so the email adds a Book button."}
                </p>
              </div>
            </div>

            <div>
              <button onClick={() => setPreview((p) => !p)} className="flex items-center gap-1.5 text-sm text-violet-600 font-medium mb-2 hover:underline">
                {preview ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {preview ? "Hide preview" : "Preview email"}
              </button>
              {preview ? (
                <iframe title="Email preview" srcDoc={html} sandbox="" className="w-full h-[640px] rounded-xl border border-gray-100 bg-gray-50" />
              ) : (
                <div className="rounded-xl border border-dashed border-gray-200 h-40 flex items-center justify-center text-sm text-gray-400">
                  See exactly what the parent will receive
                </div>
              )}
            </div>
          </div>

          {message && <p className={`mt-4 text-sm ${message === "Saved." ? "text-green-600" : "text-red-600"}`}>{message}</p>}

          <div className="flex flex-wrap gap-2 mt-4">
            {editable && (
              <>
                <Button size="sm" onClick={() => run("send")} disabled={!!busy}>
                  {busy === "send" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Send className="w-4 h-4 mr-1.5" />}
                  Send to {item.parent_name?.split(" ")[0] ?? "parent"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => run("save")} disabled={!!busy || !dirty}>
                  {busy === "save" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-1.5" />}
                  Save edits
                </Button>
                <Button size="sm" variant="outline" onClick={() => run("skip")} disabled={!!busy}>
                  <SkipForward className="w-4 h-4 mr-1.5" /> Skip this week
                </Button>
              </>
            )}
            {item.status === "skipped" && (
              <Button size="sm" variant="outline" onClick={() => run("restore")} disabled={!!busy}>
                <RotateCcw className="w-4 h-4 mr-1.5" /> Move back to review
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
