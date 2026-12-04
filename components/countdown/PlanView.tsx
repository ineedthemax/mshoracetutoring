import Link from "next/link";
import { ArrowRight, CalendarCheck, Lightbulb, Mail } from "lucide-react";
import type { CountdownResult } from "@/lib/countdown-shared";
import { prettyDate } from "@/lib/email-shell";

export function PlanView({ result, emailedTo, onReset }: { result: CountdownResult; emailedTo?: string; onReset?: () => void }) {
  const first = result.studentName.split(" ")[0];
  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-violet-700 to-violet-500 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="text-center sm:text-left shrink-0">
          <div className="text-5xl font-extrabold leading-none tabular-nums">{result.daysLeft}</div>
          <div className="text-xs uppercase tracking-wider text-violet-100 mt-1">day{result.daysLeft === 1 ? "" : "s"} to go</div>
        </div>
        <div>
          <p className="font-bold text-lg leading-snug">
            {first}&apos;s plan for the {result.subject} {result.testType.toLowerCase()}
          </p>
          <p className="text-violet-100 text-sm">{prettyDate(result.testDate, { weekday: "long", month: "long", day: "numeric" })}</p>
          {result.plan.summary && <p className="text-sm text-white/90 mt-2 leading-relaxed">{result.plan.summary}</p>}
        </div>
      </div>

      {emailedTo && (
        <p className="flex items-center gap-2 text-sm text-gray-600 bg-white border border-gray-100 rounded-xl px-4 py-2.5">
          <Mail className="w-4 h-4 text-violet-500 shrink-0" /> A copy is on its way to <strong className="font-semibold">{emailedTo}</strong>.
        </p>
      )}

      <ol className="space-y-3">
        {result.plan.phases.map((p, i) => (
          <li key={p.key} className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="flex items-start gap-4">
              <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-700 font-bold flex items-center justify-center shrink-0">{i + 1}</div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-violet-600 uppercase tracking-wide">
                  {p.start === p.end ? prettyDate(p.start) : `${prettyDate(p.start)} – ${prettyDate(p.end)}`} · {p.days} day{p.days === 1 ? "" : "s"}
                </p>
                <h3 className="font-bold text-gray-900 mt-0.5">{p.title}</h3>
                {p.focus && <p className="text-sm text-gray-600 mt-1">{p.focus}</p>}
                {p.tasks.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {p.tasks.map((t) => (
                      <li key={t} className="flex gap-2 text-sm text-gray-700">
                        <CalendarCheck className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      {result.plan.test_day_tips.length > 0 && (
        <div className="bg-green-50 border border-green-100 rounded-2xl p-5">
          <p className="flex items-center gap-2 font-semibold text-green-800 mb-2">
            <Lightbulb className="w-4 h-4" /> Test day tips
          </p>
          <ul className="list-disc pl-5 space-y-1 text-sm text-green-900">
            {result.plan.test_day_tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-white border-2 border-violet-200 rounded-2xl p-5">
        <p className="text-xs font-bold text-violet-600 uppercase tracking-wide">Want Ms. Horace&apos;s help?</p>
        <p className="font-bold text-gray-900 text-lg mt-1">
          {result.pack.name} <span className="text-gray-400 font-medium text-base">· {result.pack.price}</span>
        </p>
        <p className="text-sm text-gray-600 mt-1 mb-4">{result.pack.reason} Sessions are live on Zoom, weekday afternoons.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={result.pack.href} className="inline-flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors">
            {result.pack.href === "/book" ? "Book a session" : "See the pack"} <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/groups" className="text-sm text-violet-600 hover:underline">Or join a $25 group class</Link>
        </div>
      </div>

      {onReset && (
        <button onClick={onReset} className="text-sm text-gray-500 hover:text-violet-600 underline underline-offset-2">
          Make a plan for another test
        </button>
      )}
    </div>
  );
}
