import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, RotateCcw, BookOpen, Calendar, Package, Gift, CreditCard } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { PAYMENT_KIND_LABELS, type PaymentKind } from "@/lib/payments/record";
import { netCents, paidAt, digitalOnly, digitalNetCents } from "@/lib/payments/summary";

export const dynamic = "force-dynamic";

const KIND_STYLE: Record<string, { icon: typeof Calendar; color: string }> = {
 session: { icon: Calendar, color: "text-violet-600" },
 package: { icon: Package, color: "text-amber-600" },
 digital: { icon: BookOpen, color: "text-blue-600" },
 course: { icon: BookOpen, color: "text-blue-600" },
 bundle: { icon: BookOpen, color: "text-blue-600" },
 installment: { icon: CreditCard, color: "text-teal-600" },
 gift: { icon: Gift, color: "text-pink-600" },
 reschedule_fee: { icon: CreditCard, color: "text-red-600" },
 other: { icon: CreditCard, color: "text-gray-600" },
};

const STATUS_LABEL: Record<string, string> = {
 succeeded: "paid",
 paid: "paid",
 refunded: "refunded",
 partially_refunded: "part refunded",
 pending: "pending",
 failed: "failed",
};

export default async function PaymentsPage() {
 const admin = createAdminClient();

 const [{ data: payments }, { data: digitalPurchases }, { data: sessions }] = await Promise.all([
 // Every Stripe payment, recorded automatically by the payment webhook
 admin.from("payments").select("*").order("created_at", { ascending: false }),
 // Older digital sales saved before every payment was recorded
 admin
 .from("digital_purchases")
 .select("id, buyer_email, product_name, amount_cents, status, stripe_session_id, stripe_payment_intent_id, created_at")
 .order("created_at", { ascending: false }),
 // For older session payments that have no description of their own
 admin.from("sessions").select("id, parent_email, subject, session_type"),
 ]);

 const sessionById: Record<string, any> = {};
 (sessions ?? []).forEach(s => { sessionById[s.id] = s; });

 const allTransactions = [
 ...(payments ?? []).map(p => {
 const session = p.session_id ? sessionById[p.session_id] : null;
 const kind = (p.kind as PaymentKind) ?? (session ? "session" : "other");
 const description: string = p.description
 ?? (session ? `${session.session_type === "group" ? "Group Class" : "1-on-1 Session"} - ${session.subject}` : "Tutoring Session");
 return {
 id: p.id as string,
 kind,
 description,
 email: (p.customer_email ?? session?.parent_email ?? "") as string,
 date: paidAt(p),
 amount: (p.amount_cents ?? 0) / 100,
 refunded: (p.amount_refunded_cents ?? 0) / 100,
 net: netCents(p) / 100,
 status: (p.status ?? "succeeded") as string,
 stripeId: (p.stripe_payment_intent_id ?? p.stripe_checkout_session_id ?? "") as string,
 };
 }),
 ...digitalOnly(digitalPurchases, payments).map(p => ({
 id: p.id as string,
 kind: "digital" as PaymentKind,
 description: (p.product_name ?? "Digital Product") as string,
 email: (p.buyer_email ?? "") as string,
 date: p.created_at as string,
 amount: (p.amount_cents ?? 0) / 100,
 refunded: 0,
 net: digitalNetCents(p) / 100,
 status: (p.status ?? "paid") as string,
 stripeId: (p.stripe_payment_intent_id ?? "") as string,
 })),
 ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

 const totalCollected = allTransactions.reduce((s, t) => s + t.net, 0);
 const totalRefunded = allTransactions.reduce((s, t) => s + t.refunded, 0);

 const nowNY = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
 const monthStart = new Date(nowNY.getFullYear(), nowNY.getMonth(), 1);
 const thisMonth = allTransactions
 .filter(t => new Date(t.date) >= monthStart)
 .reduce((s, t) => s + t.net, 0);

 const money = (n: number) => `$${n.toFixed(2).replace(/\.00$/, "")}`;

 return (
 <div className="p-6 max-w-6xl mx-auto">
 <AutoRefresh seconds={30} />
 <div className="mb-8">
 <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
 <p className="text-gray-500 text-sm mt-1">
 Every payment made through Stripe shows up here on its own: sessions, packages, digital products, courses, payment plans, gifts and late fees.
 </p>
 </div>

 {/* Stats */}
 <div className="grid grid-cols-1 sm:grid-cols-4 gap-5 mb-8">
 {[
 { label: "Total Collected", value: money(totalCollected), icon: DollarSign, color: "text-green-600", bg: "bg-green-50" },
 { label: "This Month", value: money(thisMonth), icon: Calendar, color: "text-violet-600", bg: "bg-violet-50" },
 { label: "Refunded", value: money(totalRefunded), icon: RotateCcw, color: "text-red-600", bg: "bg-red-50" },
 { label: "Total Transactions", value: allTransactions.length, icon: TrendingUp, color: "text-violet-600", bg: "bg-violet-50" },
 ].map((stat) => (
 <Card key={stat.label}>
 <CardContent className="p-6">
 <div className="flex items-center justify-between mb-3">
 <span className="text-sm text-gray-500">{stat.label}</span>
 <div className={`w-9 h-9 ${stat.bg} rounded-xl flex items-center justify-center`}>
 <stat.icon className={`w-5 h-5 ${stat.color}`} />
 </div>
 </div>
 <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
 </CardContent>
 </Card>
 ))}
 </div>

 {/* Transactions table */}
 <Card>
 <CardContent className="p-0">
 {allTransactions.length === 0 ? (
 <div className="text-center py-16 text-gray-400">
 <DollarSign className="w-10 h-10 mx-auto mb-3 opacity-30" />
 <p className="font-medium">No payments yet</p>
 <p className="text-sm mt-1">Payments will appear here after customers complete checkout.</p>
 </div>
 ) : (
 <div className="overflow-x-auto">
 <table className="w-full text-sm">
 <thead>
 <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
 <th className="px-5 py-4 font-medium">Type</th>
 <th className="px-5 py-4 font-medium">Description</th>
 <th className="px-5 py-4 font-medium">Customer</th>
 <th className="px-5 py-4 font-medium">Date</th>
 <th className="px-5 py-4 font-medium">Amount</th>
 <th className="px-5 py-4 font-medium">Status</th>
 <th className="px-5 py-4 font-medium">Stripe ID</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-gray-50">
 {allTransactions.map((t) => {
 const style = KIND_STYLE[t.kind] ?? KIND_STYLE.other;
 const Icon = style.icon;
 const isPaid = t.status === "succeeded" || t.status === "paid";
 return (
 <tr key={t.id} className="hover:bg-gray-50 transition-colors">
 <td className="px-5 py-4">
 <div className={`flex items-center gap-1.5 ${style.color}`}>
 <Icon className="w-3.5 h-3.5" />
 <span className="text-xs font-medium whitespace-nowrap">{PAYMENT_KIND_LABELS[t.kind] ?? "Other"}</span>
 </div>
 </td>
 <td className="px-5 py-4 text-gray-700 max-w-[240px] truncate" title={t.description}>{t.description}</td>
 <td className="px-5 py-4 text-gray-500 text-xs">{t.email || "--"}</td>
 <td className="px-5 py-4 text-gray-500 text-xs whitespace-nowrap">
 {new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" })}
 </td>
 <td className="px-5 py-4 font-semibold text-gray-900 whitespace-nowrap">
 {money(t.amount)}
 {t.refunded > 0 && (
 <span className="block text-xs font-normal text-red-500">-{money(t.refunded)} refunded</span>
 )}
 </td>
 <td className="px-5 py-4">
 <Badge variant={isPaid ? "success" : t.status === "failed" || t.status === "refunded" ? "destructive" : "warning"}>
 {STATUS_LABEL[t.status] ?? t.status}
 </Badge>
 </td>
 <td className="px-5 py-4 text-gray-400 font-mono text-xs truncate max-w-[120px]">
 {t.stripeId ? (
 <a
 href={`https://dashboard.stripe.com/payments/${t.stripeId}`}
 target="_blank"
 rel="noopener noreferrer"
 className="hover:text-violet-600 transition-colors"
 title={t.stripeId}
 >
 {t.stripeId.slice(0, 16)}...
 </a>
 ) : "--"}
 </td>
 </tr>
 );
 })}
 </tbody>
 </table>
 </div>
 )}
 </CardContent>
 </Card>
 </div>
 );
}
