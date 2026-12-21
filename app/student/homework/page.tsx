"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardSidebar } from "@/components/layout/DashboardSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, Clock, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { HOMEWORK_BUCKET, HOMEWORK_MAX_BYTES, HOMEWORK_TOPICS, HOMEWORK_TYPES, safeFileName } from "@/lib/homework";

type UploadRow = {
 id: string;
 file_name: string | null;
 topic: string | null;
 note: string | null;
 created_at: string;
 reviewed_at: string | null;
 view_url: string | null;
};
type SessionRow = { id: string; subject: string | null; session_date: string | null; session_time: string | null };

const fieldClass = "w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white";

function shortDate(iso: string | null) {
 if (!iso) return "";
 const d = iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
 return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: iso.length === 10 ? "UTC" : undefined });
}

export default function HomeworkPage() {
 const [submitted, setSubmitted] = useState(false);
 const [topic, setTopic] = useState("");
 const [sessionRef, setSessionRef] = useState("");
 const [notes, setNotes] = useState("");
 const [studentName, setStudentName] = useState("Student");
 const [userId, setUserId] = useState<string | null>(null);
 const [file, setFile] = useState<File | null>(null);
 const [dragging, setDragging] = useState(false);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState("");
 const [uploads, setUploads] = useState<UploadRow[] | null>(null);
 const [sessions, setSessions] = useState<SessionRow[]>([]);
 const inputRef = useRef<HTMLInputElement>(null);

 const loadUploads = useCallback(async () => {
 const res = await fetch("/api/student/homework");
 if (!res.ok) { setUploads([]); return; }
 const data = await res.json();
 setUploads(data.uploads ?? []);
 setSessions(data.sessions ?? []);
 }, []);

 useEffect(() => {
 const fetchUser = async () => {
 const supabase = createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (user) setUserId(user.id);
 if (user?.user_metadata?.name) setStudentName(user.user_metadata.name);
 };
 fetchUser();
 fetch("/api/student/homework")
 .then((r) => (r.ok ? r.json() : { uploads: [], sessions: [] }))
 .then((d) => { setUploads(d.uploads ?? []); setSessions(d.sessions ?? []); })
 .catch(() => setUploads([]));
 }, []);

 function pick(f: File | undefined | null) {
 setError("");
 if (!f) return;
 if (!HOMEWORK_TYPES.includes(f.type)) { setError("Please choose a PDF or a photo (JPG, PNG, HEIC)."); return; }
 if (f.size > HOMEWORK_MAX_BYTES) { setError("That file is over 10 MB. Try a smaller photo or a PDF."); return; }
 setFile(f);
 }

 async function submit() {
 if (!file || !userId) return;
 setBusy(true);
 setError("");
 const supabase = createClient();
 const path = `${userId}/${Date.now()}-${safeFileName(file.name)}`;
 try {
 const { error: upErr } = await supabase.storage.from(HOMEWORK_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
 if (upErr) throw new Error("The upload didn't go through. Please try again.");
 const res = await fetch("/api/student/homework", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ path, fileName: file.name, fileType: file.type, topic, note: notes, sessionId: sessionRef || null }),
 });
 if (!res.ok) {
 await supabase.storage.from(HOMEWORK_BUCKET).remove([path]);
 const data = await res.json().catch(() => ({}));
 throw new Error(data.error || "We couldn't save your upload. Please try again.");
 }
 setSubmitted(true);
 setFile(null); setTopic(""); setSessionRef(""); setNotes("");
 loadUploads();
 } catch (e) {
 setError(e instanceof Error ? e.message : "Something went wrong.");
 } finally {
 setBusy(false);
 }
 }

 return (
 <div className="flex min-h-screen bg-gray-50">
 <DashboardSidebar role="student" userName={studentName} />
 <main className="md:ml-64 flex-1 p-4 md:p-8 pt-18 md:pt-8 pb-20 md:pb-8">
 <div className="mb-8">
 <h1 className="text-2xl font-bold text-gray-900">Upload Homework</h1>
 <p className="text-gray-500 text-sm mt-1">Send your work to Ms. Horace for review before or after your session.</p>
 </div>

 <div className="grid lg:grid-cols-2 gap-6">
 {/* Upload form */}
 <Card>
 <CardHeader>
 <CardTitle>New Upload</CardTitle>
 </CardHeader>
 <CardContent>
 {submitted ? (
 <div className="text-center py-8">
 <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
 <span className="text-xl">✓</span>
 </div>
 <h3 className="font-semibold text-gray-900 mb-1">Uploaded!</h3>
 <p className="text-sm text-gray-500 mb-4">Ms. Horace will review it before your next session.</p>
 <Button variant="outline" onClick={() => setSubmitted(false)}>Upload Another</Button>
 </div>
 ) : (
 <div className="space-y-4">
 {/* Drop zone */}
 <input
 ref={inputRef}
 type="file"
 accept={HOMEWORK_TYPES.join(",")}
 className="hidden"
 aria-label="Choose homework file"
 onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }}
 />
 {file ? (
 <div className="flex items-center gap-3 p-4 border-2 border-violet-200 bg-violet-50 rounded-xl">
 <FileText className="w-6 h-6 text-violet-600 flex-shrink-0" />
 <div className="flex-1 min-w-0">
 <p className="text-sm font-medium text-gray-800 truncate">{file.name}</p>
 <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
 </div>
 <button type="button" onClick={() => setFile(null)} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-white" aria-label="Remove file">
 <X className="w-4 h-4" />
 </button>
 </div>
 ) : (
 <div
 role="button"
 tabIndex={0}
 onClick={() => inputRef.current?.click()}
 onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
 onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
 onDragLeave={() => setDragging(false)}
 onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
 className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${dragging ? "border-violet-400 bg-violet-50" : "border-gray-200 bg-gray-50 hover:border-violet-300"}`}
 >
 <Upload className="w-10 h-10 text-gray-300 mx-auto mb-3" />
 <p className="text-sm font-medium text-gray-600">Click to browse or drag &amp; drop</p>
 <p className="text-xs text-gray-400 mt-1">PDF, JPG, PNG or a phone photo, max 10MB</p>
 <span className="inline-block mt-3 text-xs text-violet-600 hover:underline">Choose File</span>
 </div>
 )}

 <div>
 <label htmlFor="hw-topic" className="block text-sm font-medium text-gray-700 mb-1">Topic</label>
 <select id="hw-topic" value={topic} onChange={(e) => setTopic(e.target.value)} className={fieldClass}>
 <option value="">Select topic...</option>
 {Object.entries(HOMEWORK_TOPICS).map(([subject, topics]) => (
 <optgroup key={subject} label={subject}>
 {topics.map((t) => <option key={t} value={`${subject}: ${t}`}>{t}</option>)}
 </optgroup>
 ))}
 <option value="Other">Other</option>
 </select>
 </div>

 <div>
 <label htmlFor="hw-session" className="block text-sm font-medium text-gray-700 mb-1">Related Session</label>
 <select id="hw-session" value={sessionRef} onChange={(e) => setSessionRef(e.target.value)} className={fieldClass}>
 <option value="">Link to a session (optional)...</option>
 {sessions.map((s) => (
 <option key={s.id} value={s.id}>{shortDate(s.session_date)} {s.subject ?? ""}</option>
 ))}
 </select>
 </div>

 <div>
 <label htmlFor="hw-notes" className="block text-sm font-medium text-gray-700 mb-1">Notes for Ms. Horace</label>
 <textarea
 id="hw-notes"
 rows={3}
 value={notes}
 onChange={(e) => setNotes(e.target.value)}
 maxLength={1000}
 placeholder="Describe what you're stuck on or what feedback you need..."
 className={`${fieldClass} resize-none`}
 />
 </div>

 {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-2">{error}</p>}

 <Button className="w-full" onClick={submit} disabled={!file || busy || !userId}>
 {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading...</> : <><Upload className="w-4 h-4 mr-2" /> Upload Homework</>}
 </Button>
 </div>
 )}
 </CardContent>
 </Card>

 {/* Previous uploads */}
 <Card>
 <CardHeader>
 <CardTitle>Previous Uploads</CardTitle>
 </CardHeader>
 <CardContent>
 {uploads === null ? (
 <p className="text-sm text-gray-400 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading...</p>
 ) : uploads.length === 0 ? (
 <p className="text-sm text-gray-400">No uploads yet. Your homework will show up here after you send it.</p>
 ) : (
 <div className="space-y-3">
 {uploads.map((file) => (
 <div key={file.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
 <div className="w-9 h-9 bg-violet-100 rounded-lg flex items-center justify-center flex-shrink-0">
 <FileText className="w-4 h-4 text-violet-600" />
 </div>
 <div className="flex-1 min-w-0">
 {file.view_url ? (
 <a href={file.view_url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gray-800 hover:text-violet-700 hover:underline truncate block">{file.file_name}</a>
 ) : (
 <p className="text-sm font-medium text-gray-800 truncate">{file.file_name}</p>
 )}
 {file.topic && <p className="text-xs text-gray-400">{file.topic}</p>}
 <div className="flex items-center gap-2 mt-1">
 <Clock className="w-3 h-3 text-gray-300" />
 <span className="text-xs text-gray-400">{shortDate(file.created_at)}</span>
 </div>
 </div>
 <Badge variant={file.reviewed_at ? "success" : "outline"} className="text-xs flex-shrink-0">
 {file.reviewed_at ? "reviewed" : "sent"}
 </Badge>
 </div>
 ))}
 </div>
 )}
 </CardContent>
 </Card>
 </div>
 </main>
 </div>
 );
}
