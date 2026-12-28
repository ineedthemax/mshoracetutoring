// Stripe objects are typed loosely (as in the webhook route) so API version changes do not break the build.
type StripeObject = any;
type StripeEvent = { type: string; created: number; data: { object: StripeObject } };
import { createAdminClient } from "@/lib/supabase/admin";
type SupabaseClient = ReturnType<typeof createAdminClient>;
import { stripe } from "@/lib/stripe";
import { mockCourses, mockBundle } from "@/lib/mock-courses";

// Every successful Stripe payment lands in public.payments, whatever was bought,
// so the admin dashboard always shows the full picture. Rows are keyed by the
// Stripe payment intent, so the same payment reported by several events (or
// retried by Stripe) is only ever stored once.

export type PaymentKind =
 | "session"
 | "package"
 | "digital"
 | "course"
 | "bundle"
 | "installment"
 | "gift"
 | "reschedule_fee"
 | "other";

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
 session: "Session",
 package: "Package",
 digital: "Digital",
 course: "Course",
 bundle: "Bundle",
 installment: "Payment plan",
 gift: "Gift",
 reschedule_fee: "Late fee",
 other: "Other",
};

const SESSION_LABELS: Record<string, string> = {
 "solo-30": "30-Minute 1-on-1 Session",
 "solo-60": "60-Minute 1-on-1 Session",
 "group": "Group Class Session",
};

const PACKAGE_NAMES: Record<string, string> = {
 "4-session": "First Grading Period Pack (4 sessions)",
 "8-session": "8-Session Pack",
 "grade-rescue": "Grade Rescue Pack (3 sessions)",
 "monthly": "Weekly Rhythm Monthly Pack",
 "family-pack": '"Two Kids" Family Pack',
 "group-pass": "Group Class Semester Pass",
};

const GIFT_NAMES: Record<string, string> = {
 "solo-30": "30-Min Tutoring Session",
 "solo-60": "60-Min Tutoring Session",
 "pack-4": "4-Session Pack",
};

function idOf(value: unknown): string | null {
 if (!value) return null;
 if (typeof value === "string") return value;
 if (typeof value === "object" && "id" in (value as any)) return (value as any).id ?? null;
 return null;
}

function toIso(unixSeconds?: number | null): string {
 return unixSeconds ? new Date(unixSeconds * 1000).toISOString() : new Date().toISOString();
}

/** What kind of purchase a Checkout Session was, from the metadata our checkout routes set. */
export function checkoutKind(session: StripeObject): PaymentKind {
 const meta = (session.metadata ?? {}) as Record<string, string>;
 if (session.mode === "subscription") return "installment";
 if (meta.type === "digital_product") return "digital";
 if (meta.type === "course") return "course";
 if (meta.type === "bundle") return "bundle";
 if (meta.type === "gift") return "gift";
 if (meta.type === "reschedule_fee") return "reschedule_fee";
 if (meta.packageType) return "package";
 if (meta.sessionType) return "session";
 return "other";
}

async function lineItemNames(sessionId: string): Promise<string | null> {
 try {
 const items = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 5 });
 const names = items.data.map(i => i.description).filter(Boolean);
 return names.length ? names.join(", ") : null;
 } catch {
 return null;
 }
}

async function describeCheckout(session: StripeObject, kind: PaymentKind): Promise<string> {
 const meta = (session.metadata ?? {}) as Record<string, string>;
 switch (kind) {
 case "session": {
 const label = SESSION_LABELS[meta.sessionType] ?? "Tutoring Session";
 return [label, meta.subject].filter(Boolean).join(" - ");
 }
 case "package": {
 const name = PACKAGE_NAMES[meta.packageType] ?? meta.packageType;
 return meta.paymentOption === "plan" ? `${name} (installment 1 of 2)` : name;
 }
 case "digital":
 return meta.productName || "Digital Product";
 case "course":
 return mockCourses.find(c => c.id === meta.courseId)?.title ?? "Course";
 case "bundle":
 return mockBundle.title;
 case "gift": {
 const name = GIFT_NAMES[meta.session_type] ?? "Tutoring";
 return meta.recipient_name ? `Gift: ${name} for ${meta.recipient_name}` : `Gift: ${name}`;
 }
 case "reschedule_fee":
 return "Late cancellation fee";
 default:
 return (await lineItemNames(session.id)) ?? "Stripe payment";
 }
}

type PaymentRow = {
 amount_cents: number;
 status: string;
 kind: PaymentKind;
 description: string;
 customer_email: string | null;
 customer_name: string | null;
 stripe_payment_intent_id: string;
 stripe_checkout_session_id?: string | null;
 stripe_invoice_id?: string | null;
 paid_at: string;
};

// Columns that exist before the payments migration runs. If the new columns are
// missing we still save the basics, so no payment is lost in between.
function isMissingSchema(error: { code?: string } | null): boolean {
 // 42703 / PGRST204: unknown column; 42P10: no unique index for the ON CONFLICT target
 return !!error && (error.code === "42703" || error.code === "PGRST204" || error.code === "42P10");
}

async function upsertPayment(admin: SupabaseClient, row: PaymentRow) {
 const { error } = await admin
 .from("payments")
 .upsert(row, { onConflict: "stripe_payment_intent_id" });
 if (!error) return;

 if (isMissingSchema(error) && row.stripe_checkout_session_id) {
 const { error: fallbackError } = await admin.from("payments").upsert({
 amount_cents: row.amount_cents,
 status: row.status,
 stripe_payment_intent_id: row.stripe_payment_intent_id,
 stripe_checkout_session_id: row.stripe_checkout_session_id,
 }, { onConflict: "stripe_checkout_session_id" });
 if (!fallbackError) return;
 throw new Error(fallbackError.message);
 }
 throw new Error(error.message);
}

async function invoicePaymentIntentId(invoice: StripeObject): Promise<string | null> {
 // Newer Stripe API versions list an invoice's payments separately.
 const inline = (invoice as any).payments?.data?.find((p: any) => p?.payment?.payment_intent);
 if (inline) return idOf(inline.payment.payment_intent);
 if ((invoice as any).payment_intent) return idOf((invoice as any).payment_intent);
 try {
 const list = await (stripe as any).invoicePayments.list({ invoice: invoice.id, limit: 5 });
 const paid = list.data.find((p: any) => p?.status === "paid" && p?.payment?.payment_intent)
 ?? list.data.find((p: any) => p?.payment?.payment_intent);
 return paid ? idOf(paid.payment.payment_intent) : null;
 } catch {
 return null;
 }
}

/**
 * Records the payment carried by a Stripe event, if there is one.
 * Returns a short description of what was saved, or null when the event holds no payment.
 * Throws if the database refused the write.
 */
export async function recordPaymentFromEvent(admin: SupabaseClient, event: StripeEvent): Promise<string | null> {
 switch (event.type) {
 // One-time checkouts: sessions, packages, digital products, courses, gifts, late fees, payment links
 case "checkout.session.completed":
 case "checkout.session.async_payment_succeeded": {
 const session = event.data.object as StripeObject;
 // Subscription checkouts (payment plans) are saved from invoice.paid, once per installment.
 if (session.mode !== "payment" || session.payment_status !== "paid") return null;
 const paymentIntentId = idOf(session.payment_intent);
 if (!paymentIntentId || !session.amount_total) return null;

 const meta = (session.metadata ?? {}) as Record<string, string>;
 const kind = checkoutKind(session);
 const description = await describeCheckout(session, kind);
 await upsertPayment(admin, {
 amount_cents: session.amount_total,
 status: "succeeded",
 kind,
 description,
 customer_email: (session.customer_details?.email ?? session.customer_email ?? meta.parentEmail ?? meta.parent_email ?? meta.gifter_email ?? null)?.toLowerCase() ?? null,
 customer_name: session.customer_details?.name ?? meta.parentName ?? meta.parent_name ?? meta.gifter_name ?? null,
 stripe_payment_intent_id: paymentIntentId,
 stripe_checkout_session_id: session.id,
 paid_at: toIso(event.created),
 });
 return description;
 }

 // Payment plans: every installment, the first one included
 case "invoice.paid": {
 const invoice = event.data.object as StripeObject;
 if (!invoice.amount_paid) return null;
 const paymentIntentId = await invoicePaymentIntentId(invoice);
 if (!paymentIntentId) throw new Error(`Paid invoice ${invoice.id} has no payment intent to record`);

 const line = invoice.lines?.data?.[0] as any;
 const product = line?.description ?? "Payment plan";
 const meta = { ...(invoice as any).parent?.subscription_details?.metadata } as Record<string, string>;
 const total = Number(meta.installments_total) || null;
 const description = total ? `${product} (payment plan, ${total} payments)` : product;

 await upsertPayment(admin, {
 amount_cents: invoice.amount_paid,
 status: "succeeded",
 kind: "installment",
 description,
 customer_email: invoice.customer_email?.toLowerCase() ?? null,
 customer_name: invoice.customer_name ?? null,
 stripe_payment_intent_id: paymentIntentId,
 stripe_invoice_id: invoice.id ?? null,
 paid_at: toIso(invoice.status_transitions?.paid_at ?? event.created),
 });
 return description;
 }

 // Catch-all for anything else that takes money in Stripe (a charge made in the Stripe
 // dashboard, a Stripe invoice sent by hand...). Only adds a row if no other event has;
 // the checkout and invoice events above fill in the details.
 case "payment_intent.succeeded": {
 const pi = event.data.object as StripeObject;
 if (!pi.amount_received) return null;
 const { error } = await admin.from("payments").upsert({
 amount_cents: pi.amount_received,
 status: "succeeded",
 kind: "other",
 description: pi.description || "Stripe payment",
 customer_email: pi.receipt_email?.toLowerCase() ?? null,
 customer_name: null,
 stripe_payment_intent_id: pi.id,
 paid_at: toIso(event.created),
 }, { onConflict: "stripe_payment_intent_id", ignoreDuplicates: true });
 if (isMissingSchema(error)) return null; // before the migration, checkout events still save the basics
 if (error) throw new Error(error.message);
 return pi.description || "Stripe payment";
 }

 // Refunds, full or partial
 case "charge.refunded": {
 const charge = event.data.object as StripeObject;
 const paymentIntentId = idOf(charge.payment_intent);
 if (!paymentIntentId) return null;
 const fullyRefunded = charge.refunded || charge.amount_refunded >= charge.amount;
 const refundFields = {
 amount_refunded_cents: charge.amount_refunded,
 status: fullyRefunded ? "refunded" : "partially_refunded",
 };
 const { data: updated, error } = await admin
 .from("payments")
 .update(refundFields)
 .eq("stripe_payment_intent_id", paymentIntentId)
 .select("id");
 if (!error && (updated ?? []).length === 0) {
 // No payments row yet: an older digital sale that only lives in digital_purchases,
 // or a refund that reached us before its payment. Save it from the charge itself,
 // so the refund is never lost (the payment event fills in details later, and
 // amount_refunded_cents is kept because that event does not send it).
 const { data: digital } = await admin
 .from("digital_purchases")
 .select("product_name, buyer_email, stripe_session_id")
 .eq("stripe_payment_intent_id", paymentIntentId)
 .maybeSingle();
 const { error: insertError } = await admin.from("payments").upsert({
 ...refundFields,
 amount_cents: charge.amount,
 kind: digital ? "digital" : "other",
 description: digital?.product_name ?? charge.description ?? "Stripe payment",
 customer_email: (digital?.buyer_email ?? charge.billing_details?.email ?? charge.receipt_email ?? null)?.toLowerCase() ?? null,
 customer_name: charge.billing_details?.name ?? null,
 stripe_payment_intent_id: paymentIntentId,
 stripe_checkout_session_id: digital?.stripe_session_id ?? null,
 paid_at: toIso(charge.created),
 }, { onConflict: "stripe_payment_intent_id" });
 if (insertError) throw new Error(insertError.message);
 }
 if (isMissingSchema(error)) {
 // Before the migration only the old status values exist
 if (fullyRefunded) {
 const { error: e2 } = await admin.from("payments").update({ status: "refunded" }).eq("stripe_payment_intent_id", paymentIntentId);
 if (e2) throw new Error(e2.message);
 }
 } else if (error) {
 throw new Error(error.message);
 }
 // Keep digital product sales in step too
 if (fullyRefunded) {
 await admin.from("digital_purchases").update({ status: "refunded" }).eq("stripe_payment_intent_id", paymentIntentId);
 }
 return `Refund of $${(charge.amount_refunded / 100).toFixed(2)}`;
 }

 default:
 return null;
 }
}
