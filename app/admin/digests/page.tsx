import { createAdminClient } from "@/lib/supabase/admin";
import { DigestBoard, type DigestItem } from "./DigestBoard";

export const dynamic = "force-dynamic";

export default async function DigestsPage() {
  const admin = createAdminClient();
  const { data } = await admin
    .from("parent_digests")
    .select("id, parent_email, parent_name, student_name, week_start, week_end, subject_line, content, stats, status, error, sent_at, created_at")
    .order("week_start", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(120);

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <DigestBoard initial={(data ?? []) as DigestItem[]} />
    </div>
  );
}
