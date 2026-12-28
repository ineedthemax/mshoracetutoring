import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { Resend } from "resend";
import { isAdmin } from "@/lib/auth/roles";
import { RESCHEDULE_FEE_CENTS, RESCHEDULE_FEE_LABEL } from "@/lib/fees";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: NextRequest) {
  // Admin-only
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!isAdmin(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId, parentEmail, parentName, sessionDate, sessionTime, note } = await req.json();

  if (!parentEmail) {
    return NextResponse.json({ error: "Parent email required" }, { status: 400 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://mshoracetutoring.com";
  const firstName = (parentName || parentEmail).split(" ")[0];

  try {
    // Create a Stripe Checkout Session for the rescheduling fee
    const checkoutSession = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: parentEmail,
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: RESCHEDULE_FEE_CENTS,
            product_data: {
              name: "Late Cancellation / Rescheduling Fee",
              description: `MsHorace Tutoring — session cancelled within 24 hours${sessionDate ? ` (${sessionDate}${sessionTime ? ` at ${sessionTime}` : ""})` : ""}. Per our cancellation policy, a ${RESCHEDULE_FEE_LABEL} rescheduling fee applies.`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        type: "reschedule_fee",
        session_id: sessionId ?? "",
        parent_email: parentEmail,
        parent_name: parentName ?? "",
      },
      success_url: `${baseUrl}/book?fee_paid=1`,
      cancel_url: `${baseUrl}/book`,
    });

    // Record in cancellation_fees table
    const admin = createAdminClient();
    const { data: feeRecord, error: dbError } = await admin
      .from("cancellation_fees")
      .insert({
        session_id: sessionId ?? null,
        parent_email: parentEmail,
        parent_name: parentName ?? null,
        amount_cents: RESCHEDULE_FEE_CENTS,
        stripe_checkout_id: checkoutSession.id,
        status: "pending",
        charged_by: user.id,
        note: note ?? null,
      })
      .select()
      .single();

    if (dbError) {
      console.error("DB insert error:", dbError);
      // Don't block — Stripe session was created, still send the email
    }

    // Send payment email to parent
    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.08);">

    <div style="background:linear-gradient(135deg,#dc2626,#b91c1c);padding:24px 32px;">
      <p style="margin:0;font-size:12px;font-weight:700;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:0.08em;">MsHorace Tutoring</p>
      <h1 style="margin:8px 0 0;font-size:20px;font-weight:800;color:#fff;">Late Cancellation Fee — ${RESCHEDULE_FEE_LABEL}</h1>
    </div>

    <div style="padding:28px 32px;">
      <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">Hi ${firstName},</p>
      <p style="font-size:15px;color:#374151;line-height:1.6;margin:0 0 16px;">
        Per our cancellation policy, sessions cancelled within 24 hours of the scheduled time are subject to a <strong>${RESCHEDULE_FEE_LABEL} rescheduling fee</strong>.
      </p>
      ${sessionDate ? `<p style="font-size:14px;color:#6b7280;margin:0 0 20px;">Session: <strong>${sessionDate}${sessionTime ? ` at ${sessionTime}` : ""}</strong></p>` : ""}

      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:20px;margin:20px 0;text-align:center;">
        <p style="font-size:28px;font-weight:800;color:#1f2937;margin:0 0 4px;">${RESCHEDULE_FEE_LABEL}.00</p>
        <p style="font-size:13px;color:#6b7280;margin:0 0 16px;">Late cancellation / rescheduling fee</p>
        <a href="${checkoutSession.url}" style="display:inline-block;background:#dc2626;color:#fff;font-weight:700;font-size:15px;padding:13px 28px;border-radius:10px;text-decoration:none;">
          Pay ${RESCHEDULE_FEE_LABEL} Now
        </a>
      </div>

      <p style="font-size:13px;color:#6b7280;line-height:1.6;margin:16px 0 0;">
        If you have any questions, please reply to this email or visit our <a href="${baseUrl}/contact" style="color:#7c3aed;">contact page</a>.
      </p>
      <p style="font-size:14px;color:#374151;margin:20px 0 0;font-weight:600;">— Ms. Horace</p>
    </div>

    <div style="background:#f9fafb;padding:14px 32px;border-top:1px solid #f3f4f6;">
      <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">MsHorace Tutoring · Pre-Algebra &amp; Algebra 1 Tutoring</p>
    </div>
  </div>
</body>
</html>`;

    await resend.emails.send({
      from: "Ms. Horace <noreply@mshoracetutoring.com>",
      to: [parentEmail],
      subject: `Late Cancellation Fee — ${RESCHEDULE_FEE_LABEL} Due | MsHorace Tutoring`,
      html,
      text: `Hi ${firstName}, per our cancellation policy a ${RESCHEDULE_FEE_LABEL} rescheduling fee applies for sessions cancelled within 24 hours. Please pay here: ${checkoutSession.url} — Ms. Horace`,
    });

    return NextResponse.json({
      success: true,
      checkoutUrl: checkoutSession.url,
      checkoutId: checkoutSession.id,
      feeId: feeRecord?.id ?? null,
    });

  } catch (err: any) {
    console.error("Charge reschedule fee error:", err);
    return NextResponse.json({ error: err.message || "Failed to create fee charge" }, { status: 500 });
  }
}
