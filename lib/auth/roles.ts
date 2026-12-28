import type { User } from "@supabase/supabase-js";

// Roles live in app_metadata, which only the server (service role) can change.
// user_metadata is editable by the signed-in user from the browser, so it must
// never decide who is an admin or which family's data someone can see.

export type Role = "admin" | "parent" | "student";

export function isAdmin(user: User | null | undefined): user is User {
  return user?.app_metadata?.role === "admin";
}

export function getRole(user: User | null | undefined): Role {
  const trusted = user?.app_metadata?.role;
  if (trusted === "admin" || trusted === "parent" || trusted === "student") return trusted;
  // Older accounts without app_metadata: allow only the two non-admin roles.
  return user?.user_metadata?.role === "student" ? "student" : "parent";
}

// The parent email a student account is linked to (set by the server/admin only).
export function linkedParentEmail(user: User | null | undefined): string | undefined {
  const v = user?.app_metadata?.parent_email;
  return typeof v === "string" && v ? v.toLowerCase() : undefined;
}
