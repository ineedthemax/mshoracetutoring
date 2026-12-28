// Shared helpers for showing money on the admin pages.
// The payments table is the record of every Stripe payment (see lib/payments/record.ts).
// Digital purchases made before every payment was recorded only live in digital_purchases,
// so those are added in, skipping any that also have a payments row.

type Row = Record<string, any>;

/** What a payment brought in after refunds, in cents. Failed or pending payments count as 0. */
export function netCents(p: Row): number {
 if (p.status === "failed" || p.status === "pending" || p.status === "refunded") return 0;
 return Math.max(0, (p.amount_cents ?? 0) - (p.amount_refunded_cents ?? 0));
}

/** When the money came in. */
export function paidAt(p: Row): string {
 return p.paid_at ?? p.created_at;
}

/** Digital purchases that are not already in the payments table. */
export function digitalOnly(digitalPurchases: Row[] | null | undefined, payments: Row[] | null | undefined): Row[] {
 const recorded = new Set(
 (payments ?? []).flatMap(p => [p.stripe_checkout_session_id, p.stripe_payment_intent_id]).filter(Boolean)
 );
 return (digitalPurchases ?? []).filter(
 d => !recorded.has(d.stripe_session_id) && !recorded.has(d.stripe_payment_intent_id)
 );
}

/** Digital purchase rows use "paid"; count them like payments. */
export function digitalNetCents(d: Row): number {
 return d.status === "paid" || d.status === "succeeded" ? d.amount_cents ?? 0 : 0;
}
