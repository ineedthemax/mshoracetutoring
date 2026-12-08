import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { PublicNav } from "@/components/layout/PublicNav";
import { Footer } from "@/components/layout/Footer";
import { CountdownForm } from "@/components/countdown/CountdownForm";
import { CalendarClock, ListChecks, Mail } from "lucide-react";

export const metadata: Metadata = pageMetadata({
  path: "/test-countdown",
  title: "Free Math Test Countdown Plan",
  description:
    "Enter your student's Pre-Algebra or Algebra 1 test date and get a free day-by-day study plan built backward from test day, from math tutor Stenita Horace.",
});

const STEPS = [
  { icon: CalendarClock, title: "Tell us the test date", desc: "Pick the subject, the kind of test, and the topics if you know them." },
  { icon: ListChecks, title: "Get a day-by-day plan", desc: "Short after-school study steps, counting down to test day." },
  { icon: Mail, title: "It lands in your inbox", desc: "Keep it on the fridge or forward it to your student." },
];

export default function TestCountdownPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <PublicNav />

      <section className="bg-white px-4 pt-14 pb-10 border-b border-gray-100">
        <div className="max-w-2xl mx-auto text-center">
          <span className="inline-block bg-green-100 text-green-700 text-xs font-bold px-3 py-1.5 rounded-full mb-5 uppercase tracking-wide">
            Free for Pre-Algebra &amp; Algebra 1
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4 text-balance">Test coming up? Get a countdown study plan.</h1>
          <p className="text-lg text-gray-500 leading-relaxed">
            Tell us when the test is and we&apos;ll build a day-by-day plan backward from test day, so studying starts now instead of the night before.
          </p>
        </div>
        <div className="max-w-3xl mx-auto grid sm:grid-cols-3 gap-4 mt-10">
          {STEPS.map((s) => (
            <div key={s.title} className="flex sm:flex-col items-start gap-3 text-left">
              <div className="w-9 h-9 bg-violet-100 rounded-xl flex items-center justify-center shrink-0">
                <s.icon className="w-4 h-4 text-violet-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-sm">{s.title}</p>
                <p className="text-sm text-gray-500">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-2xl mx-auto px-4 py-10">
        <CountdownForm mode="public" />
      </section>

      <Footer />
    </div>
  );
}
