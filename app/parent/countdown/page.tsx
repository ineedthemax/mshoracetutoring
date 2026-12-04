import { DashboardSidebar } from "@/components/layout/DashboardSidebar";
import { CountdownForm } from "@/components/countdown/CountdownForm";
import { PlanView } from "@/components/countdown/PlanView";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recommendPack, type CountdownPlan, type CountdownResult } from "@/lib/countdown-shared";
import { daysBetween, prettyDate, todayET } from "@/lib/email-shell";

export const dynamic = "force-dynamic";

export default async function ParentCountdownPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email ?? "";
  const parentName: string = user?.user_metadata?.name ?? "there";
  const today = todayET();

  const [{ data: reports }, { data: sessions }] = await Promise.all([
    supabase.from("session_reports").select("student_name, subject").eq("parent_email", email).order("session_date", { ascending: false }).limit(20),
    supabase.from("sessions").select("subject, grade_level").eq("parent_email", email).order("session_date", { ascending: false }).limit(5),
  ]);

  const knownStudents = [...new Set((reports ?? []).map((r) => r.student_name?.split(" ")[0]).filter((n): n is string => !!n))];
  const defaultSubject = reports?.[0]?.subject ?? sessions?.[0]?.subject ?? undefined;
  const defaultGrade = sessions?.find((s) => s.grade_level)?.grade_level ?? undefined;

  const { data: plans } = email
    ? await createAdminClient()
        .from("countdown_plans")
        .select("id, student_name, subject, test_type, test_date, plan, created_at")
        .eq("parent_email", email.toLowerCase())
        .gte("test_date", today)
        .order("test_date", { ascending: true })
        .limit(6)
    : { data: [] };

  return (
    <div className="flex min-h-screen bg-[#f8f8fb]">
      <DashboardSidebar role="parent" userName={parentName} />
      <main className="md:ml-64 flex-1 p-4 md:p-6 pt-18 md:pt-6 pb-20 md:pb-6 max-w-3xl">
        <h1 className="text-xl font-bold text-gray-900">Test Countdown</h1>
        <p className="text-gray-500 text-sm mt-1 mb-6">
          Enter an upcoming test and get a day-by-day study plan. It uses what Ms. Horace has noted in your student&apos;s session reports, so practice goes where it&apos;s needed most.
        </p>

        {plans && plans.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-gray-700 mb-2">Upcoming tests</h2>
            <div className="space-y-2">
              {plans.map((p) => {
                const daysLeft = daysBetween(today, p.test_date);
                const result: CountdownResult = {
                  id: p.id,
                  studentName: p.student_name ?? "Student",
                  subject: p.subject,
                  testType: p.test_type ?? "Test",
                  testDate: p.test_date,
                  today,
                  daysLeft,
                  plan: p.plan as CountdownPlan,
                  pack: recommendPack(daysLeft),
                };
                return (
                  <details key={p.id} className="bg-white rounded-2xl border border-gray-100 group">
                    <summary className="cursor-pointer list-none px-5 py-3.5 flex items-center justify-between gap-3">
                      <span className="text-sm">
                        <strong className="text-gray-900">{p.student_name}</strong>
                        <span className="text-gray-500"> · {p.subject} {String(p.test_type ?? "test").toLowerCase()} · {prettyDate(p.test_date)}</span>
                      </span>
                      <span className="text-xs font-bold text-violet-700 bg-violet-50 rounded-full px-2.5 py-1 shrink-0">
                        {daysLeft === 0 ? "Today" : `${daysLeft} day${daysLeft === 1 ? "" : "s"}`}
                      </span>
                    </summary>
                    <div className="px-5 pb-5">
                      <PlanView result={result} />
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        )}

        <h2 className="text-sm font-semibold text-gray-700 mb-2">New plan</h2>
        <CountdownForm mode="parent" knownStudents={knownStudents} defaultSubject={defaultSubject} defaultGrade={defaultGrade} parentEmail={email} />
      </main>
    </div>
  );
}
