// Pure logic shared by the countdown API, emails, and UI.
import { addDays, daysBetween } from "./email-shell";

export const SUBJECTS = ["Pre-Algebra", "Algebra 1"] as const;
export const GRADES = ["6th Grade", "7th Grade", "8th Grade", "9th Grade"] as const;
export const TEST_TYPES = [
  "Unit or chapter test",
  "Quiz",
  "Quarterly or benchmark test",
  "Midterm or final exam",
  "State test (MCAP / SOL)",
  "End of grading period",
] as const;

export const MAX_DAYS_AHEAD = 120;

export interface Phase {
  key: string;
  title: string;
  start: string; // YYYY-MM-DD
  end: string;
  days: number;
}

export interface PhasePlan extends Phase {
  focus: string;
  tasks: string[];
}

export interface CountdownPlan {
  summary: string;
  phases: PhasePlan[];
  test_day_tips: string[];
}

export interface PackRecommendation {
  name: string;
  price: string;
  href: string;
  reason: string;
}

export interface CountdownResult {
  id: string | null;
  studentName: string;
  subject: string;
  testType: string;
  testDate: string;
  today: string;
  daysLeft: number;
  plan: CountdownPlan;
  pack: PackRecommendation;
}

/** Split the days from today up to the day before the test into study phases. */
export function buildPhases(today: string, testDate: string): Phase[] {
  const studyDays = daysBetween(today, testDate); // today .. testDate-1
  const lastDay = addDays(testDate, -1);
  if (studyDays <= 0) return [];
  if (studyDays === 1) return [{ key: "final", title: "Final review", start: today, end: today, days: 1 }];

  const final: Phase = { key: "final", title: "Final review", start: lastDay, end: lastDay, days: 1 };
  const m = studyDays - 1; // days before the final review
  const templates =
    m >= 3
      ? [
          { key: "gaps", title: "Find and fix the gaps", share: 0.45 },
          { key: "practice", title: "Build speed and accuracy", share: 0.35 },
          { key: "test", title: "Practice test", share: 0.2 },
        ]
      : m === 2
        ? [
            { key: "gaps", title: "Find and fix the gaps", share: 0.5 },
            { key: "practice", title: "Practice under test conditions", share: 0.5 },
          ]
        : [{ key: "gaps", title: "Focused review", share: 1 }];

  let lengths = templates.map((t) => Math.max(1, Math.round(m * t.share)));
  if (templates.length === 3) {
    // A practice-test step longer than 5 days isn't realistic; give the rest to skill-building.
    const testLen = Math.min(5, Math.max(1, Math.round(m * 0.2)));
    const rest = m - testLen;
    const gapsLen = Math.max(1, Math.round(rest * 0.55));
    lengths = [gapsLen, Math.max(1, rest - gapsLen), testLen];
  }
  // make lengths add up to m, adjusting the longest phase
  let diff = m - lengths.reduce((a, b) => a + b, 0);
  while (diff !== 0) {
    const i = lengths.indexOf(Math.max(...lengths));
    lengths[i] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
  }

  const phases: Phase[] = [];
  let cursor = today;
  templates.forEach((t, i) => {
    const end = addDays(cursor, lengths[i] - 1);
    phases.push({ key: t.key, title: t.title, start: cursor, end, days: lengths[i] });
    cursor = addDays(end, 1);
  });
  phases.push(final);
  return phases;
}

export function recommendPack(daysLeft: number): PackRecommendation {
  if (daysLeft <= 4) {
    return {
      name: "60-Minute Review Session",
      price: "$75",
      href: "/book",
      reason: "With only a few days left, one focused 60-minute review session with Ms. Horace is the best use of time.",
    };
  }
  if (daysLeft <= 21) {
    return {
      name: "Grade Rescue Pack",
      price: "$195 for 3 sessions",
      href: "/pricing",
      reason: "Three sessions spaced across the countdown: one to find the gaps, one to fix them, and one practice test review.",
    };
  }
  if (daysLeft <= 60) {
    return {
      name: "First Grading Period Pack",
      price: "$300 for 4 sessions",
      href: "/pricing",
      reason: "About one session a week keeps your student on track all the way to test day.",
    };
  }
  return {
    name: "Weekly Rhythm Monthly Pack",
    price: "$260/month for 4 sessions",
    href: "/pricing",
    reason: "With a longer runway, a steady weekly session builds skills well before the test.",
  };
}
