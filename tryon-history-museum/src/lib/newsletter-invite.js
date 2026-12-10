import { randomBytes } from "node:crypto";
import { Resend } from "resend";
import { hashToken } from "./newsletter.mjs";
import { buildConfirmationEmail } from "./newsletter-email.mjs";
import { createAdminClient } from "./supabase/admin";

const origin = "https://www.tryonhistorymuseum.org";

// Admin-initiated signup (e.g. transcribing an event sign-in sheet). Runs the
// same double opt-in as the public form: a confirmation email is sent and the
// address stays "pending" until the recipient clicks. Returns one of:
// 'sent' | 'existing' | 'error'.
export async function inviteNewsletterSubscriber(email) {
  const confirmation = randomBytes(32).toString("hex");
  const unsubscribe = randomBytes(32).toString("hex");
  const { data: claimed, error } = await createAdminClient().rpc("newsletter_request", {
    p_email: email,
    p_confirmation_hash: hashToken(confirmation),
    p_unsubscribe_hash: hashToken(unsubscribe),
  });
  if (error) return "error";
  if (!claimed) return "existing";

  const { error: sendErr } = await new Resend(process.env.RESEND_API_KEY).emails.send(
    buildConfirmationEmail(
      email,
      `${origin}/newsletter/confirm#${confirmation}`,
      `${origin}/newsletter/unsubscribe#${unsubscribe}`
    )
  );
  return sendErr ? "error" : "sent";
}
