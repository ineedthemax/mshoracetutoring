import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/roles";

export async function GET() {
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!isAdmin(user)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
 const admin = createAdminClient();
 const { data, error } = await admin
 .from("tutor_profile")
 .select("*")
 .single();

 if (error || !data) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

 return NextResponse.json({
 id: data.id,
 name: data.name ?? "Stenita Horace",
 title: data.title ?? "Math Tutor | Pre-Algebra & Algebra 1 Specialist",
 experience: data.experience ?? "6+ years",
 hourlyRate: data.hourly_rate ?? 75,
 bio: data.bio ?? "",
 teachingStyle: data.teaching_style ?? "",
 photoUrl: data.profile_photo_url ?? "",
 });
}
