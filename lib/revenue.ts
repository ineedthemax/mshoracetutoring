// Shared rules for turning payment rows into dashboard revenue.

type PaymentRow = {
  amount_cents?: number | null;
  amount_refunded_cents?: number | null;
  status?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
};

const COUNTED = new Set(["succeeded", "partially_refunded", "refunded"]);

// Money actually kept: what was paid minus anything refunded.
export function netCents(p: PaymentRow): number {
  if (!COUNTED.has(p.status ?? "succeeded")) return 0;
  return Math.max(0, (p.amount_cents ?? 0) - (p.amount_refunded_cents ?? 0));
}

export function paidAt(p: PaymentRow): string {
  return p.paid_at ?? p.created_at ?? new Date(0).toISOString();
}

// YYYY-MM-DD in Eastern time, so "today" and "this month" match Ms. Horace's clock.
export function etDateKey(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}
