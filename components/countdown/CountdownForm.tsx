"use client";
import { useRef, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { GRADES, MAX_DAYS_AHEAD, SUBJECTS, TEST_TYPES, type CountdownResult } from "@/lib/countdown-shared";
import { addDays, todayET } from "@/lib/email-shell";
import { PlanView } from "./PlanView";

interface Props {
  mode: "public" | "parent";
  /** Parent mode: names from the family's sessions, to pre-fill */
  knownStudents?: string[];
  defaultSubject?: string;
  defaultGrade?: string;
  parentEmail?: string;
  onCreated?: () => void;
}

const field = "w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-500";
const label = "block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5";

export function CountdownForm({ mode, knownStudents = [], defaultSubject, defaultGrade, parentEmail, onCreated }: Props) {
  const today = todayET();
  const [form, setForm] = useState({
    parentName: "",
    parentEmail: "",
    studentName: knownStudents[0] ?? "",
    gradeLevel: defaultGrade && (GRADES as readonly string[]).includes(defaultGrade) ? defaultGrade : "",
    subject: defaultSubject && (SUBJECTS as readonly string[]).includes(defaultSubject) ? defaultSubject : "",
    testType: "",
    testDate: "",
    topics: "",
    website: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CountdownResult | null>(null);
  const [emailedTo, setEmailedTo] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  const update = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setError("");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(mode === "public" ? "/api/countdown" : "/api/parent/countdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      setResult(data as CountdownResult);
      setEmailedTo(mode === "public" ? form.parentEmail : parentEmail ?? "");
      onCreated?.();
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div ref={topRef} className="scroll-mt-28">
        <PlanView result={result} emailedTo={emailedTo} onReset={() => { setResult(null); update("testDate", ""); }} />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 space-y-4">
      {/* honeypot */}
      <input type="text" name="website" value={form.website} onChange={(e) => update("website", e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      {mode === "public" && (
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="cd-parent">Your name</label>
            <input id="cd-parent" className={field} required value={form.parentName} onChange={(e) => update("parentName", e.target.value)} autoComplete="name" />
          </div>
          <div>
            <label className={label} htmlFor="cd-email">Email (we&apos;ll send the plan here)</label>
            <input id="cd-email" type="email" className={field} required value={form.parentEmail} onChange={(e) => update("parentEmail", e.target.value)} autoComplete="email" />
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="cd-student">Student&apos;s first name</label>
          <input id="cd-student" className={field} required list={knownStudents.length ? "cd-known-students" : undefined} value={form.studentName} onChange={(e) => update("studentName", e.target.value)} />
          {knownStudents.length > 0 && (
            <datalist id="cd-known-students">
              {knownStudents.map((n) => <option key={n} value={n} />)}
            </datalist>
          )}
        </div>
        <div>
          <label className={label} htmlFor="cd-grade">Grade</label>
          <select id="cd-grade" className={field} required value={form.gradeLevel} onChange={(e) => update("gradeLevel", e.target.value)}>
            <option value="" disabled>Choose grade</option>
            {GRADES.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      </div>

      <div>
        <span className={label}>Subject</span>
        <div className="grid grid-cols-2 gap-2">
          {SUBJECTS.map((s) => (
            <button type="button" key={s} onClick={() => update("subject", s)}
              className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors ${form.subject === s ? "bg-violet-600 text-white border-violet-600" : "bg-white text-gray-600 border-gray-200 hover:border-violet-300"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="cd-type">What kind of test?</label>
          <select id="cd-type" className={field} required value={form.testType} onChange={(e) => update("testType", e.target.value)}>
            <option value="" disabled>Choose one</option>
            {TEST_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="cd-date">Test date</label>
          <input id="cd-date" type="date" className={field} required min={addDays(today, 1)} max={addDays(today, MAX_DAYS_AHEAD)} value={form.testDate} onChange={(e) => update("testDate", e.target.value)} />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="cd-topics">Topics on the test <span className="normal-case font-normal text-gray-400">(optional, but makes the plan sharper)</span></label>
        <textarea id="cd-topics" className={field} rows={2} maxLength={300} placeholder="e.g. two-step equations, inequalities, slope" value={form.topics} onChange={(e) => update("topics", e.target.value)} />
        {mode === "parent" && <p className="text-xs text-gray-400 mt-1">We&apos;ll also use what Ms. Horace noted in recent session reports.</p>}
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</p>}

      <button type="submit" disabled={loading || !form.subject}
        className="w-full inline-flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors">
        {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Building your plan (about 15 seconds)...</> : <><Sparkles className="w-4 h-4" /> Build my countdown plan</>}
      </button>
      {mode === "public" && <p className="text-xs text-gray-400 text-center">Free. We&apos;ll email you the plan, plus an occasional tip from Ms. Horace.</p>}
    </form>
  );
}
