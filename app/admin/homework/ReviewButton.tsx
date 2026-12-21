"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Check, Loader2, RotateCcw } from "lucide-react";

export function ReviewButton({ id, reviewed }: { id: string; reviewed: boolean }) {
 const router = useRouter();
 const [busy, setBusy] = useState(false);
 async function toggle() {
 setBusy(true);
 await fetch("/api/admin/homework", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, reviewed: !reviewed }) });
 setBusy(false);
 router.refresh();
 }
 return (
 <Button size="sm" variant={reviewed ? "outline" : "default"} onClick={toggle} disabled={busy} className="flex-shrink-0">
 {busy ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : reviewed ? <RotateCcw className="w-4 h-4 mr-1.5" /> : <Check className="w-4 h-4 mr-1.5" />}
 {reviewed ? "Mark not reviewed" : "Mark reviewed"}
 </Button>
 );
}
