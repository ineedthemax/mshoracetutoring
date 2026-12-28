import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/roles";

// Creates parent and student accounts. Used by the public sign-up page and by
// the admin "Add user" button. Admin accounts can never be created here.
export async function POST(request: Request) {
 const body = await request.json().catch(() => null);
 const name = typeof body?.name === "string" ? body.name.trim() : "";
 const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
 const password = typeof body?.password === "string" ? body.password : "";
 const requested = body?.role;

 if (!email || !password) {
 return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
 }
 if (requested !== undefined && requested !== "parent" && requested !== "student") {
 return NextResponse.json({ error: "Invalid account type." }, { status: 400 });
 }
 const role: "parent" | "student" = requested === "student" ? "student" : "parent";

 // Only an admin may link a student to a parent's email (that link decides
 // which family's sessions the student can see).
 let parentEmail: string | undefined;
 if (role === "student" && typeof body?.parent_email === "string" && body.parent_email.trim()) {
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!isAdmin(user)) {
 return NextResponse.json({ error: "Only an admin can link a student to a parent." }, { status: 403 });
 }
 parentEmail = body.parent_email.toLowerCase().trim();
 }

 const userMeta: Record<string, string> = { name, role };
 const appMeta: Record<string, string> = { role };
 if (parentEmail) {
 userMeta.parent_email = parentEmail;
 appMeta.parent_email = parentEmail;
 }

 const admin = createAdminClient();
 const { data, error } = await admin.auth.admin.createUser({
 email,
 password,
 email_confirm: true,
 user_metadata: userMeta,
 app_metadata: appMeta,
 });

 if (error) return NextResponse.json({ error: error.message }, { status: 400 });

 return NextResponse.json({ userId: data.user.id });
}
