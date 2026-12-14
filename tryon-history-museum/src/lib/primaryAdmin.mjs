import {createHash} from "node:crypto";

// For succession set THM_PRIMARY_ADMIN_ID to the incoming administrator's
// Supabase Auth UUID. This overrides the original verified login entirely.
const originalLogin = "801116811067f34f9dcbcd47afbcc772a6033f2c4421c6c666d160703193048d";
export function isPrimaryAdmin(user, primaryId=process.env.THM_PRIMARY_ADMIN_ID) {
  if (!user?.id || user.app_metadata?.role !== "admin" || !user.email_confirmed_at) return false;
  if (primaryId?.trim()) return user.id === primaryId.trim();
  return createHash("sha256").update((user.email || "").trim().toLowerCase()).digest("hex") === originalLogin;
}
