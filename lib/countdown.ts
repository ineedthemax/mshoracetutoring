// Server-only: AI study plan that counts backward from a test date.
import { askJson } from "./ai";
import { emailShell, esc, prettyDate, button, daysBetween, SITE_URL } from "./email-shell";
import { GRADES, MAX_DAYS_AHEAD, SUBJECTS, TEST_TYPES } from "./countdown-shared";
import type { CountdownPlan, CountdownResult, Phase, PhasePlan } from "./countdown-shared";


export interface CountdownInput {
  studentName: string;
  gradeLevel: string;
  subject: string;
  testType: string;
  testDate: string;
  today: string;
  topics: string;
  phases: Phase[];
  /** From session reports (parent dashboard only) */
  knownGaps?: string[];
  recentTopics?: string[];
}

export async function generateCountdownPlan(input: CountdownInput): Promise<CountdownPlan> {
  const first = input.studentName.split(" ")[0] || "your student";

  const prompt = `You are Ms. Stenita Horace, a Pre-Algebra and Algebra 1 tutor for grades 6-9. Write a study countdown plan a parent can follow at home.

Student: ${first} (${input.gradeLevel})
Subject: ${input.subject}
Test: ${input.testType} on ${prettyDate(input.testDate, { weekday: "long", month: "long", day: "numeric" })}
Today: ${prettyDate(input.today, { weekday: "long", month: "long", day: "numeric" })}
Topics on the test (from the parent, may be blank): ${input.topics || "not given"}
${input.knownGaps?.length ? `Skills Ms. Horace has noted need practice (from recent session reports):\n- ${input.knownGaps.join("\n- ")}` : ""}
${input.recentTopics?.length ? `Topics covered in recent sessions: ${input.recentTopics.join(", ")}` : ""}

The plan is already split into these phases (do not change the dates or number of phases):
${input.phases.map((p, i) => `${i + 1}. "${p.title}" — ${p.days} day(s), ${p.start} to ${p.end}`).join("\n")}

Rules:
- Students study after school, so keep it to about 20-30 minutes a day on school days (a little more on weekends is fine).
- Make the tasks concrete and specific to ${input.subject}${input.topics ? " and the listed topics" : ""}${input.knownGaps?.length ? ", prioritizing the noted skills" : ""}. Name the actual skills (e.g. "solve two-step equations with negative numbers"), not generic advice.
- The practice test phase should include taking a timed practice test and correcting mistakes.
- The final review phase is light: review notes and mistakes, get good sleep.
- Do not promise grades or results. No emojis.

Return ONLY a JSON object:
{
  "summary": "2 sentences addressed to the parent explaining the approach",
  "phases": [ { "focus": "one sentence", "tasks": ["2-4 short tasks, each with minutes, e.g. '20 min: ...'"] } ],
  "test_day_tips": ["3 short tips for the night before and morning of the test"]
}
The "phases" array must have exactly ${input.phases.length} items, in the same order.`;

  const { data: raw } = await askJson<{ summary?: string; phases?: { focus?: string; tasks?: string[] }[]; test_day_tips?: string[] }>(prompt, 2000);
  const backup = standardCountdownPlan(input);

  // Fill anything the AI left out from the standard plan so every step has tasks
  const phases: PhasePlan[] = input.phases.map((p, i) => {
    const ai = raw.phases?.[i] ?? {};
    const tasks = Array.isArray(ai.tasks) ? ai.tasks.map(String).filter((t) => t.trim()).slice(0, 5) : [];
    return {
      ...p,
      focus: String(ai.focus ?? "").trim() || backup.phases[i].focus,
      tasks: tasks.length ? tasks : backup.phases[i].tasks,
    };
  });
  const tips = Array.isArray(raw.test_day_tips) ? raw.test_day_tips.map(String).filter((t) => t.trim()).slice(0, 4) : [];

  return {
    summary: String(raw.summary ?? "").trim() || backup.summary,
    phases,
    test_day_tips: tips.length ? tips : backup.test_day_tips,
  };
}

const CORE_TOPICS: Record<string, string> = {
  "Pre-Algebra": "integers, fractions and decimals, ratios, and one- and two-step equations",
  "Algebra 1": "solving equations and inequalities, slope, and graphing lines",
};

/**
 * A solid plan written without AI. Used when the AI can't be reached, so a
 * parent always gets a plan instead of an error.
 */
export function standardCountdownPlan(input: CountdownInput): CountdownPlan {
  const topics = input.topics || input.knownGaps?.[0] || CORE_TOPICS[input.subject] || input.subject;
  const first = input.studentName.split(" ")[0] || "your student";
  const byKey: Record<string, { focus: string; tasks: string[] }> = {
    gaps: {
      focus: `Find what ${first} is unsure about in ${topics} and fix it first.`,
      tasks: [
        `10 min: list the test topics and mark each one "got it", "shaky", or "lost"`,
        `20 min: reread class notes and worked examples for the "shaky" and "lost" topics`,
        `15 min: redo 5 problems ${first} missed on recent homework or quizzes`,
      ],
    },
    practice: {
      focus: `Build speed and accuracy with mixed practice on ${topics}.`,
      tasks: [
        `20 min: a mixed practice set (textbook section review or class worksheet)`,
        `10 min: check every answer and rework anything wrong`,
        `5 min: write down the one mistake to watch for on the test`,
      ],
    },
    test: {
      focus: "Take a timed practice test, then learn from every mistake.",
      tasks: [
        `30-40 min: timed practice test (chapter review or an old quiz), no notes`,
        `15 min: correct each mistake and write why it happened`,
      ],
    },
    final: {
      focus: "Light review only. Confidence and sleep matter most tonight.",
      tasks: [
        `15 min: reread corrected mistakes and the "watch for" list`,
        `5 min: pack pencils, eraser, and calculator for tomorrow`,
      ],
    },
  };

  return {
    summary: `This plan starts by finding and fixing the weak spots in ${topics}, then builds speed with practice and a timed practice test. About 20-30 minutes after school each day is enough.`,
    phases: input.phases.map((p) => ({ ...p, ...(byKey[p.key] ?? byKey.practice) })),
    test_day_tips: [
      "Get a full night of sleep the night before.",
      "Eat breakfast and arrive a few minutes early.",
      "Read each question twice and show every step.",
    ],
  };
}

function range(p: PhasePlan): string {
  return p.start === p.end ? prettyDate(p.start) : `${prettyDate(p.start)} – ${prettyDate(p.end)}`;
}

export function renderCountdownEmail(result: CountdownResult, parentName: string): { subject: string; html: string; text: string } {
  const first = result.studentName.split(" ")[0] || "your student";
  const parentFirst = (parentName || "there").split(" ")[0];
  const testLabel = prettyDate(result.testDate, { weekday: "long", month: "long", day: "numeric" });

  const phasesHtml = result.plan.phases
    .map(
      (p, i) => `<div style="border:1px solid #ede9fe;border-radius:12px;padding:16px 18px;margin:0 0 12px;">
        <p style="margin:0;font-size:11px;font-weight:700;color:#7c3aed;text-transform:uppercase;letter-spacing:0.06em;">Step ${i + 1} · ${esc(range(p))}</p>
        <p style="margin:4px 0 6px;font-size:16px;font-weight:700;color:#111827;">${esc(p.title)}</p>
        ${p.focus ? `<p style="margin:0 0 8px;font-size:14px;color:#4b5563;line-height:1.6;">${esc(p.focus)}</p>` : ""}
        <ul style="margin:0;padding-left:18px;color:#374151;font-size:14px;line-height:1.8;">${p.tasks.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>`
    )
    .join("");

  const body = `
    <p style="margin:0 0 16px;font-size:15px;color:#111827;">Hi ${esc(parentFirst)},</p>
    <p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.7;">Here is ${esc(first)}'s study plan for the ${esc(result.subject)} ${esc(result.testType.toLowerCase())} on <strong>${esc(testLabel)}</strong>.</p>
    <div style="background:#faf5ff;border-radius:12px;padding:16px 18px;margin:0 0 20px;text-align:center;">
      <div style="font-size:32px;font-weight:800;color:#5b21b6;">${result.daysLeft}</div>
      <div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:0.06em;">day${result.daysLeft === 1 ? "" : "s"} until the test</div>
    </div>
    ${result.plan.summary ? `<p style="margin:0 0 20px;font-size:14px;color:#374151;line-height:1.7;">${esc(result.plan.summary)}</p>` : ""}
    ${phasesHtml}
    ${result.plan.test_day_tips.length ? `<div style="background:#f0fdf4;border-left:4px solid #22c55e;border-radius:0 10px 10px 0;padding:14px 18px;margin:8px 0 20px;">
      <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#15803d;">Test day tips</p>
      <ul style="margin:0;padding-left:18px;color:#166534;font-size:14px;line-height:1.8;">${result.plan.test_day_tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    </div>` : ""}
    <div style="border:1px solid #ddd6fe;border-radius:12px;padding:18px;margin:0 0 8px;">
      <p style="margin:0;font-size:11px;font-weight:700;color:#7c3aed;text-transform:uppercase;letter-spacing:0.06em;">Want Ms. Horace's help?</p>
      <p style="margin:6px 0 4px;font-size:16px;font-weight:700;color:#111827;">${esc(result.pack.name)} · ${esc(result.pack.price)}</p>
      <p style="margin:0 0 14px;font-size:14px;color:#4b5563;line-height:1.6;">${esc(result.pack.reason)} Sessions are live on Zoom, weekday afternoons.</p>
      ${button(`${SITE_URL}${result.pack.href}`, result.pack.href === "/book" ? "Book a session" : "See the pack")}
    </div>
    <p style="margin:20px 0 0;font-size:14px;color:#374151;">You've got this,<br/><strong>Ms. Horace</strong></p>`;

  const html = emailShell("Test countdown plan", `${first}'s ${result.daysLeft}-day plan for test day`, body);

  const text = [
    `Hi ${parentFirst},`,
    "",
    `Here is ${first}'s study plan for the ${result.subject} ${result.testType.toLowerCase()} on ${testLabel} (${result.daysLeft} days away).`,
    "",
    result.plan.summary,
    "",
    ...result.plan.phases.flatMap((p, i) => [`Step ${i + 1} (${range(p)}): ${p.title}`, p.focus, ...p.tasks.map((t) => `- ${t}`), ""]),
    result.plan.test_day_tips.length ? `Test day tips:\n${result.plan.test_day_tips.map((t) => `- ${t}`).join("\n")}` : "",
    "",
    `Want help? ${result.pack.name} (${result.pack.price}): ${result.pack.reason} ${SITE_URL}${result.pack.href}`,
    "",
    "You've got this,",
    "Ms. Horace",
  ].join("\n");

  return { subject: `${first}'s ${result.subject} test countdown plan`, html, text };
}


const clean = (v: unknown, max: number) => String(v ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, max);

export type ValidatedCountdown = {
  studentName: string;
  gradeLevel: string;
  subject: string;
  testType: string;
  testDate: string;
  topics: string;
};

/** Validates the shared form fields. Returns an error message or the clean values. */
export function validateCountdownBody(body: Record<string, unknown>, today: string): { error: string } | { value: ValidatedCountdown } {
  const studentName = clean(body.studentName, 60);
  const gradeLevel = clean(body.gradeLevel, 20);
  const subject = clean(body.subject, 20);
  const testType = clean(body.testType, 60);
  const testDate = clean(body.testDate, 10);
  const topics = clean(body.topics, 300);

  if (!studentName) return { error: "Please enter your student's first name." };
  if (!(GRADES as readonly string[]).includes(gradeLevel)) return { error: "Please choose a grade." };
  if (!(SUBJECTS as readonly string[]).includes(subject)) return { error: "Please choose Pre-Algebra or Algebra 1." };
  if (!(TEST_TYPES as readonly string[]).includes(testType)) return { error: "Please choose the type of test." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(testDate)) return { error: "Please choose the test date." };
  const days = daysBetween(today, testDate);
  if (days < 1) return { error: "The test date needs to be tomorrow or later." };
  if (days > MAX_DAYS_AHEAD) return { error: `Please choose a test date within the next ${MAX_DAYS_AHEAD} days.` };

  return { value: { studentName, gradeLevel, subject, testType, testDate, topics } };
}
