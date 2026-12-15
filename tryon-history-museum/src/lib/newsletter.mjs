import { validTopics } from "./interests.mjs";
import { createHash, randomBytes } from "node:crypto";
import { buildConfirmationEmail } from "./newsletter-email.mjs";

const origin = "https://www.tryonhistorymuseum.org";
export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex");
const tokenValid = (token) =>
  typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const error = (message, status = 400) => reply({ error: message }, status);
const accepted = () =>
  reply({
    success: true,
    message:
      "If confirmation is needed, check your inbox and spam folder. Already confirmed? You are all set. For repeat requests, wait at least 10 minutes; we send at most three confirmation emails per day.",
  });

// Dependencies are injected so the real handlers can be tested without sending email.
export function createNewsletterHandlers({ rpc, verify, send }) {
  return {
    async subscribe(request) {
      let body;
      try {
        body = await request.json();
      } catch {
        return error("Invalid request. Please try again.");
      }
      if (
        !body ||
        typeof body.email !== "string" ||
        body.email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
      )
        return error("Please enter a valid email address.");
      if (body.interests !== undefined && !validTopics(body.interests))
        return error("Choose at least one interest.");
      if (body.consent !== true)
        return error("Please agree to receive museum news.");
      if (
        typeof body.turnstileToken !== "string" ||
        !body.turnstileToken ||
        body.turnstileToken.length > 2048
      )
        return error("Please complete human verification.");
      try {
        if (!(await verify(body.turnstileToken)))
          return error("Verification expired or failed. Please verify again.");
      } catch {
        return error(
          "Verification is temporarily unavailable. Please try again later.",
          503,
        );
      }
      const email = body.email.trim().toLowerCase();
      const confirmation = randomBytes(32).toString("hex");
      const unsubscribe = randomBytes(32).toString("hex");
      try {
        const claimed = await rpc("newsletter_request", {
          p_email: email,
          p_confirmation_hash: hashToken(confirmation),
          p_unsubscribe_hash: hashToken(unsubscribe),
        });
        if (!claimed) return accepted();
        // Fragments keep bearer tokens out of server URL logs and Referer headers.
        const confirmUrl = `${origin}/newsletter/confirm#${confirmation}.${(body.interests || ["news", "events", "history"]).join(",")}`;
        const unsubscribeUrl = `${origin}/newsletter/unsubscribe#${unsubscribe}`;
        await send(buildConfirmationEmail(email, confirmUrl, unsubscribeUrl));
        return accepted();
      } catch {
        return error(
          "We could not complete your signup. Please try again in 10 minutes or contact info@tryonhistorymuseum.org.",
          503,
        );
      }
    },
    async action(request, action) {
      if (!["confirm", "unsubscribe"].includes(action))
        return error("Invalid action.");
      let body;
      try {
        body = await request.json();
      } catch {
        return error("Invalid request.");
      }
      if (!tokenValid(body?.token))
        return error(
          "This link is incomplete. Please open the full link from your email.",
        );
      try {
        const choosing = action === "confirm" && body.interests !== undefined;
        if (choosing && !validTopics(body.interests))
          return error("Choose at least one interest.");
        const success = choosing
          ? await rpc("newsletter_choose", {
              p_hash: hashToken(body.token),
              p_interests: body.interests,
            })
          : await rpc(`newsletter_${action}`, {
              p_hash: hashToken(body.token),
            });
        if (!success)
          return error(
            action === "confirm"
              ? "This confirmation link has expired or was replaced. Please sign up again for a new email."
              : "This unsubscribe link is no longer valid. Please use your most recent email or contact the museum.",
          );
        return reply({ success: true });
      } catch {
        return error(
          "We could not save your choice. Please try again later or contact info@tryonhistorymuseum.org.",
          503,
        );
      }
    },
  };
}
