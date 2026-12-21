"use client";
import { Fragment, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Slot = { day: string; time: string };

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const times = ["9:00 AM","10:00 AM","11:00 AM","12:00 PM","1:00 PM","2:00 PM","3:00 PM","4:00 PM","5:00 PM","6:00 PM","7:00 PM","8:00 PM"];

export default function AvailabilityPage() {
 const [active, setActive] = useState<Slot[] | null>(null);
 const [saving, setSaving] = useState(false);
 const [dirty, setDirty] = useState(false);
 const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

 useEffect(() => {
 fetch("/api/admin/availability")
 .then((r) => (r.ok ? r.json() : Promise.reject()))
 .then((d) => setActive(d.slots ?? []))
 .catch(() => { setActive([]); setMessage({ ok: false, text: "Couldn't load your saved availability. Refresh to try again." }); });
 }, []);

 function toggle(day: string, time: string) {
 if (!active) return;
 const exists = active.some((s) => s.day === day && s.time === time);
 setActive(exists ? active.filter((s) => !(s.day === day && s.time === time)) : [...active, { day, time }]);
 setDirty(true);
 setMessage(null);
 }

 function isActive(day: string, time: string) {
 return !!active?.some((s) => s.day === day && s.time === time);
 }

 async function save() {
 if (!active) return;
 setSaving(true);
 setMessage(null);
 try {
 const res = await fetch("/api/admin/availability", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slots: active }) });
 const data = await res.json();
 if (!res.ok) throw new Error(data.error || "Save failed");
 setDirty(false);
 setMessage({ ok: true, text: `Saved. Parents now see ${data.count} weekly time slot${data.count === 1 ? "" : "s"} on the booking page.` });
 } catch (e) {
 setMessage({ ok: false, text: e instanceof Error ? e.message : "Save failed" });
 } finally {
 setSaving(false);
 }
 }

 return (
 <div className="p-4 md:p-8 max-w-5xl mx-auto">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
 <div>
 <h1 className="text-2xl font-bold text-gray-900">Availability</h1>
 <p className="text-gray-500 text-sm mt-1">Click time slots to toggle them, then save. Purple = parents can book that hour (Eastern time). Booked times are hidden automatically.</p>
 </div>
 <Button onClick={save} disabled={!active || saving || !dirty}>
 {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
 {dirty ? "Save Changes" : "Saved"}
 </Button>
 </div>

 {message && (
 <p className={cn("mb-4 text-sm rounded-xl px-4 py-2.5", message.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600")}>{message.text}</p>
 )}

 <Card>
 <CardContent className="p-6 overflow-x-auto">
 {active === null ? (
 <p className="text-sm text-gray-400 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading your schedule...</p>
 ) : (
 <div className="grid min-w-[640px]" style={{ gridTemplateColumns: `100px repeat(${days.length}, 1fr)` }}>
 {/* Header row */}
 <div />
 {days.map((day) => (
 <div key={day} className="text-center text-xs font-semibold text-gray-500 pb-3 uppercase tracking-wide">
 {day.slice(0, 3)}
 </div>
 ))}

 {/* Time rows */}
 {times.map((time) => (
 <Fragment key={time}>
 <div className="text-xs text-gray-400 flex items-center pr-3">{time}</div>
 {days.map((day) => (
 <div key={`${day}-${time}`} className="p-1">
 <button
 type="button"
 onClick={() => toggle(day, time)}
 aria-label={`${day} ${time}: ${isActive(day, time) ? "available" : "not available"}`}
 aria-pressed={isActive(day, time)}
 className={cn(
 "w-full h-8 rounded-lg text-xs font-medium transition-all",
 isActive(day, time)
 ? "bg-violet-600 text-white hover:bg-violet-700"
 : "bg-gray-100 text-gray-400 hover:bg-gray-200"
 )}
 >
 {isActive(day, time) ? "✓" : ""}
 </button>
 </div>
 ))}
 </Fragment>
 ))}
 </div>
 )}
 </CardContent>
 </Card>
 </div>
 );
}
