import { createAdminClient } from "@/lib/supabase/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Upload } from "lucide-react";
import { HOMEWORK_BUCKET } from "@/lib/homework";
import { ReviewButton } from "./ReviewButton";

export const dynamic = "force-dynamic";

export default async function AdminHomeworkPage() {
 const admin = createAdminClient();
 const { data: rows } = await admin
 .from("homework_uploads")
 .select("id, file_url, file_name, topic, note, created_at, reviewed_at, student_name, parent_email, session_id, sessions(subject, session_date)")
 .order("created_at", { ascending: false })
 .limit(100);

 const uploads = await Promise.all(
 (rows ?? []).map(async (r) => {
 const { data } = await admin.storage.from(HOMEWORK_BUCKET).createSignedUrl(r.file_url, 3600);
 return { ...r, view_url: data?.signedUrl ?? null };
 })
 );
 const waiting = uploads.filter((u) => !u.reviewed_at).length;

 return (
 <div className="p-4 md:p-8 max-w-5xl mx-auto">
 <div className="mb-8">
 <h1 className="text-2xl font-bold text-gray-900">Homework</h1>
 <p className="text-gray-500 text-sm mt-1">
 {uploads.length === 0 ? "Homework students upload from their dashboard shows up here." : `${waiting} waiting for review · ${uploads.length} total. You also get an email for each new upload.`}
 </p>
 </div>

 {uploads.length === 0 ? (
 <Card>
 <CardContent className="py-16 text-center">
 <Upload className="w-10 h-10 text-gray-200 mx-auto mb-3" />
 <p className="text-gray-400">No homework uploaded yet.</p>
 </CardContent>
 </Card>
 ) : (
 <div className="space-y-3">
 {uploads.map((u) => {
 const s = Array.isArray(u.sessions) ? u.sessions[0] : u.sessions;
 return (
 <Card key={u.id}>
 <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start gap-4">
 <div className="w-10 h-10 bg-violet-100 rounded-xl flex items-center justify-center flex-shrink-0">
 <FileText className="w-5 h-5 text-violet-600" />
 </div>
 <div className="flex-1 min-w-0">
 <div className="flex flex-wrap items-center gap-2">
 <p className="font-semibold text-gray-900">{u.student_name ?? "Student"}</p>
 <Badge variant={u.reviewed_at ? "success" : "warning"}>{u.reviewed_at ? "Reviewed" : "Needs review"}</Badge>
 </div>
 <p className="text-xs text-gray-400 mt-0.5">
 {u.parent_email ?? ""}{u.parent_email ? " · " : ""}
 {new Date(u.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET
 </p>
 <p className="text-sm text-gray-700 mt-2">
 {u.view_url ? (
 <a href={u.view_url} target="_blank" rel="noopener noreferrer" className="font-medium text-violet-700 hover:underline">{u.file_name}</a>
 ) : (
 <span className="font-medium">{u.file_name}</span>
 )}
 {u.topic ? <span className="text-gray-500"> · {u.topic}</span> : null}
 {s?.session_date ? <span className="text-gray-500"> · for {s.subject} on {s.session_date}</span> : null}
 </p>
 {u.note && <p className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2 mt-2">{u.note}</p>}
 </div>
 <ReviewButton id={u.id} reviewed={!!u.reviewed_at} />
 </CardContent>
 </Card>
 );
 })}
 </div>
 )}
 </div>
 );
}
