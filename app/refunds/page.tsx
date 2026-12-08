import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { PublicNav } from "@/components/layout/PublicNav";
import { Footer } from "@/components/layout/Footer";
import { CheckCircle, XCircle, AlertCircle, Mail } from "lucide-react";

export const metadata: Metadata = pageMetadata({
  path: "/refunds",
  title: "Cancellation & Refund Policy",
  description:
    "Cancellation, rescheduling, and refund policy for MsHorace Tutoring single sessions, session packs, group classes, monthly plans, and digital courses.",
});

const EMAIL = "MsHoraceTutoring06@gmail.com";

type Tone = "good" | "warn" | "bad";

function Item({ tone, title, children }: { tone: Tone; title: string; children: React.ReactNode }) {
 const Icon = tone === "good" ? CheckCircle : tone === "warn" ? AlertCircle : XCircle;
 const color = tone === "good" ? "text-green-500" : tone === "warn" ? "text-amber-500" : "text-red-400";
 return (
 <div className="flex items-start gap-3">
 <Icon className={`w-5 h-5 ${color} mt-0.5 flex-shrink-0`} />
 <div>
 <p className="font-medium text-gray-800">{title}</p>
 <div className="text-sm text-gray-500 space-y-1">{children}</div>
 </div>
 </div>
 );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
 return (
 <div className="bg-white rounded-2xl p-6 shadow-sm">
 <h2 className="text-lg font-bold text-gray-900 mb-4">{title}</h2>
 <div className="space-y-4">{children}</div>
 </div>
 );
}

export default function RefundsPage() {
 return (
 <div className="min-h-screen bg-gray-50">
 <PublicNav />

 <div className="max-w-3xl mx-auto px-4 py-16">
 <h1 className="text-4xl font-bold text-gray-900 mb-2">Cancellation &amp; Refund Policy</h1>
 <p className="text-sm text-gray-400 mb-6">Last updated: December 4, 2026</p>
 <p className="text-gray-600 mb-10 leading-relaxed">
 Thank you for learning with MsHorace Tutoring. Session times are reserved for your student, so please let us
 know as soon as your plans change. This is the full policy for cancellations, rescheduling, and refunds for
 single sessions, packs, group classes, monthly plans, and digital courses.
 </p>

 <div className="space-y-5">

 {/* How to cancel — first, since it applies to everything below */}
 <div className="bg-violet-50 border border-violet-200 rounded-2xl p-6">
 <div className="flex items-center gap-2 mb-3">
 <Mail className="w-5 h-5 text-violet-600" />
 <h2 className="text-lg font-bold text-gray-900">How to cancel or reschedule</h2>
 </div>
 <p className="text-sm text-gray-700 leading-relaxed mb-3">
 Email{" "}
 <a href={`mailto:${EMAIL}`} className="text-violet-600 hover:underline font-semibold">{EMAIL}</a>.
 Email is the only accepted way to cancel or reschedule. Please include your name, the student&apos;s name,
 the session date and time, and the reason.
 </p>
 <p className="text-sm text-gray-600 leading-relaxed">
 The time we receive your email is the time that counts for the deadlines below. We respond within 24 hours,
 Monday to Friday, 10am to 5pm ET.
 </p>
 </div>

 <Section title="Live Sessions">
 <Item tone="good" title="More than 24 hours before your session">
 <p>Cancelling or rescheduling is free. Single sessions cancelled in this window receive a full refund. Pack sessions are moved to another date at no charge.</p>
 </Item>
 <Item tone="warn" title="Less than 24 hours before your session">
 <p>You can still reschedule for a $15 rescheduling fee. If you cancel and do not reschedule, the session fee is non-refundable.</p>
 </Item>
 <Item tone="bad" title="No-show or late arrival">
 <p>If your student does not join within 15 minutes of the start time and we have not heard from you, it counts as a no-show. The session is forfeited, with no refund or reschedule, and a pack session counts as used.</p>
 <p>If you join late, the session still ends at the scheduled time.</p>
 </Item>
 <Item tone="good" title="First-session guarantee">
 <p>Not satisfied after your first session? Contact us within 48 hours for a full refund.</p>
 </Item>
 </Section>

 <Section title="Session Packs">
 <Item tone="warn" title="Non-refundable after the first session">
 <p>Packs are non-refundable after the first session, but sessions can be rescheduled.</p>
 </Item>
 <Item tone="good" title="Validity windows">
 <ul className="list-disc pl-5 space-y-0.5">
 <li><span className="font-medium text-gray-700">First Grading Period Pack (4 sessions):</span> valid for 60 days from the first session.</li>
 <li><span className="font-medium text-gray-700">8-Session Pack:</span> valid for 90 days from the first session.</li>
 <li><span className="font-medium text-gray-700">Grade Rescue Pack:</span> sessions are to be used within 60 days from the first session.</li>
 </ul>
 </Item>
 <Item tone="warn" title="Rescheduling pack sessions">
 <p>Rescheduling follows the 24-hour rules above, including the $15 fee for changes made less than 24 hours before a session. Unused sessions that expire are non-refundable.</p>
 </Item>
 <Item tone="warn" title="Installment plans">
 <p>Installment plans are binding. If you cancel mid-plan, you are responsible for any sessions already completed at the standard (non-discounted) rate.</p>
 </Item>
 </Section>

 <Section title="Monthly Pack">
 <Item tone="good" title="Cancel anytime">
 <p>Cancellation stops the next monthly billing. The current month is non-refundable, and sessions already booked in that month can still be used.</p>
 </Item>
 </Section>

 <Section title="Group Classes">
 <Item tone="warn" title="Same 24-hour rule applies">
 <p>Group seats are $25 per student and space is limited, so late cancellations and no-shows are non-refundable.</p>
 </Item>
 </Section>

 <Section title="Digital Courses & Study Resources">
 <Item tone="bad" title="All digital sales are final">
 <p>Due to the downloadable nature of our products, we do not offer refunds after purchase. Please review the free preview lessons before buying.</p>
 </Item>
 <Item tone="good" title="Technical issues">
 <p>If you experience a problem accessing your purchase, contact us within 7 days and we will resolve it promptly.</p>
 </Item>
 </Section>

 <Section title="Other Situations">
 <Item tone="good" title="Free consultation">
 <p>Free 15-minute consultations can be cancelled or rescheduled anytime at no charge.</p>
 </Item>
 <Item tone="good" title="If Ms. Horace cancels">
 <p>If MsHorace Tutoring has to cancel a session, you choose a free reschedule or a full refund for that session, with no fee.</p>
 </Item>
 <Item tone="good" title="Illness or emergency">
 <p>Please email us as soon as you can. One courtesy waiver of the $15 rescheduling fee per family per semester is available for illness or a family emergency.</p>
 </Item>
 </Section>

 <p className="text-xs text-gray-400 text-center pt-4">
 MsHorace Tutoring · <a href={`mailto:${EMAIL}`} className="hover:underline">{EMAIL}</a> · Sessions are held online via Zoom, Monday to Friday, 10am to 5pm ET.
 </p>

 </div>
 </div>

 <Footer />
 </div>
 );
}
