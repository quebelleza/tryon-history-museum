import { randomBytes } from "node:crypto";
import { Resend } from "resend";
import { hashToken } from "./newsletter.mjs";
import { buildConfirmationEmail, previewInvite } from "./newsletter-email.mjs";
import { createAdminClient } from "./supabase/admin";

const origin = "https://www.tryonhistorymuseum.org";

export async function sendTest(email) {
  const message = previewInvite(email);
  const { data, error } = await new Resend(
    process.env.RESEND_API_KEY,
  ).emails.send({ ...message, subject: "[TEST] " + message.subject });
  return !error && Boolean(data?.id);
}

export async function inviteNewsletterSubscriber(email) {
  const db = createAdminClient();
  const confirmation = randomBytes(32).toString("hex");
  const unsubscribe = randomBytes(32).toString("hex");
  const hash = hashToken(confirmation);
  const { data: claimed, error } = await db.rpc("newsletter_invite", {
    p_email: email,
    p_confirmation_hash: hash,
    p_unsubscribe_hash: hashToken(unsubscribe),
  });
  if (error) throw Error("Invitation database unavailable");
  if (!claimed) return "skipped";
  const response = await new Resend(process.env.RESEND_API_KEY).emails.send(
    buildConfirmationEmail(
      email,
      origin + "/newsletter/confirm#" + confirmation,
      origin + "/newsletter/unsubscribe#" + unsubscribe,
      true,
    ),
  );
  if (response.data?.id) return "sent";
  // Only roll back our own untouched reservation on a definitive rejection.
  // An ambiguous transport failure stays pending to avoid duplicate delivery.
  if (response.error?.statusCode >= 400 && response.error.statusCode < 500) {
    await db
      .from("newsletter_subscribers")
      .delete()
      .eq("confirmation_hash", hash)
      .eq("status", "pending")
      .eq("consent_version", "invitation-v2");
  }
  throw Error("Invitation delivery interrupted");
}
