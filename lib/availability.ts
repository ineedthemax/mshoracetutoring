// Weekly availability (set by Ms. Horace in Admin) -> bookable calendar slots.
// Times are Eastern wall-clock, stored the same way existing sessions are.
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, todayET } from "./email-shell";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const BOOKING_WINDOW_DAYS = 21; // how far ahead parents can book
export const TUTOR_PROFILE_ID = "759a8f70-8da7-4b06-a14a-5edb55b98c77";

// Sessions with these statuses free up their slot
const FREE_STATUSES = ["cancelled", "no-show"];

/** "16:00:00" -> "4:00 PM" */
export function toLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "4:00 PM" -> "16:00:00" (null if not a time) */
export function fromLabel(label: string): string | null {
  const m = String(label).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}:00`;
}

function weekdayOf(isoDate: string): string {
  return WEEKDAYS[new Date(`${isoDate}T12:00:00Z`).getUTCDay()];
}

export function dateLabel(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export type WeeklySlot = { day: string; time: string }; // time as "4:00 PM"

export async function getWeeklyAvailability(client: SupabaseClient): Promise<WeeklySlot[]> {
  const { data, error } = await client
    .from("availability")
    .select("day_of_week, start_time")
    .eq("is_active", true)
    .order("start_time", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({ day: r.day_of_week as string, time: toLabel(r.start_time as string) }));
}

export type OpenDay = { date: string; label: string; slots: string[] };

/** Bookable slots from tomorrow through the booking window, minus times already booked. */
export async function getOpenSlots(admin: SupabaseClient, days = BOOKING_WINDOW_DAYS): Promise<OpenDay[]> {
  const weekly = await getWeeklyAvailability(admin);
  const byDay = new Map<string, string[]>();
  for (const s of weekly) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s.time]);

  const start = addDays(todayET(), 1);
  const end = addDays(start, days - 1);
  const { data: booked } = await admin
    .from("sessions")
    .select("session_date, session_time, status")
    .gte("session_date", start)
    .lte("session_date", end);
  const taken = new Set(
    (booked ?? [])
      .filter((b) => !FREE_STATUSES.includes(String(b.status)))
      .map((b) => `${b.session_date}|${fromLabel(String(b.session_time ?? "")) ?? ""}`)
  );

  const out: OpenDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const slots = (byDay.get(weekdayOf(date)) ?? []).filter((t) => !taken.has(`${date}|${fromLabel(t)}`));
    if (slots.length) out.push({ date, label: dateLabel(date), slots });
  }
  return out;
}

/** Server-side check right before payment, so two parents can't take the same slot. */
export async function isSlotOpen(admin: SupabaseClient, date: string, time: string): Promise<boolean> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !fromLabel(time)) return false;
  const open = await getOpenSlots(admin);
  return open.some((d) => d.date === date && d.slots.includes(time));
}
