import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { dateLabel, isSlotOpen } from "@/lib/availability";

function sanitize(str: string, max = 200): string {
 return String(str ?? "").replace(/<[^>]*>/g, "").trim().slice(0, max);
}

export async function POST(request: Request) {
 try {
 const body = await request.json();
 const sessionType = sanitize(body.sessionType);
 const subject = sanitize(body.subject);
 const gradeLevel = sanitize(body.gradeLevel);
 const duration = sanitize(body.duration);
 const date = sanitize(body.date);
 const time = sanitize(body.time);
 const parentName = sanitize(body.parentName);
 const parentEmail = sanitize(body.parentEmail);

 const priceMap: Record<string, number> = {
 "30-min": 4000,

 "60-min": 7500,
 "group": 2500,
 };

 // The slot must still be open right before payment (also guarantees a real calendar date,
 // which the payment webhook needs to save the session)
 if (!(await isSlotOpen(createAdminClient(), date, time))) {
 return NextResponse.json({ error: "Sorry, that time was just taken or is no longer available. Please go back and pick another time." }, { status: 409 });
 }

 const amount = priceMap[duration] ?? 7500;
 const label = `${duration === "group" ? "Group Class" : `${duration} 1-on-1 Session`} - ${subject} - ${dateLabel(date)} at ${time} ET`;
 const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

 const checkoutSession = await stripe.checkout.sessions.create({
 payment_method_types: ["card"],
 mode: "payment",
 customer_email: parentEmail,
 line_items: [
 {
 price_data: {
 currency: "usd",
 unit_amount: amount,
 product_data: {
 name: "MsHorace Tutoring Session",
 description: label,
 },
 },
 quantity: 1,
 },
 ],
 metadata: {
 sessionType,
 subject,
 gradeLevel,
 duration,
 date,
 time,
 parentName,
 parentEmail,
 },
 success_url: `${baseUrl}/book/success?session_id={CHECKOUT_SESSION_ID}&type=${sessionType}`,
 cancel_url: `${baseUrl}/book?cancelled=1`,
 });

 return NextResponse.json({ url: checkoutSession.url });
 } catch (error: any) {
 console.error("Checkout error:", error);
 return NextResponse.json(
 { error: error?.message || "Failed to create checkout session" },
 { status: 500 }
 );
 }
}
