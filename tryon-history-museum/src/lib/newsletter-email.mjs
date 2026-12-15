const origin = "https://www.tryonhistorymuseum.org";
const invitation = [
  "Whether you’ve joined us for a <i>Tales of Tryon</i> presentation, followed our stories on Substack, or visited our website, you’ve shown an interest in the rich history of Tryon, and we’d love to stay connected with you.",
  "From upcoming programs and new exhibits to fascinating discoveries from our archives, there’s always another story to share.",
  "Let us know what interests you most, and we’ll keep you in the loop.",
];
const signup = [
  "Thank you for signing up on the Tryon History Museum website!",
  "Choose the stories, events, and Museum updates you’d like to receive and confirm your email address.",
];

export function buildConfirmationEmail(
  email,
  confirmUrl,
  unsubscribeUrl,
  invited = false,
) {
  const heading = "Stay Connected with the Tryon History Museum";
  const paragraphs = invited ? invitation : signup;
  const button = invited
    ? "Choose My Email Preferences"
    : "Choose My Interests & Confirm";
  const decline = invited
    ? "Decline this invitation"
    : "Cancel this request or unsubscribe";
  const note = invited
    ? "If you’d prefer not to receive emails from the Museum, no action is necessary. You’ll only be added to our mailing list if you confirm your subscription."
    : "If you didn’t request this email, simply ignore it. You won’t be subscribed unless you confirm.";
  const expiry = invited
    ? "This invitation link is valid for 24 hours."
    : "This confirmation link is valid for 24 hours.";
  const address = "26 Maple Street, Tryon, NC 28782";
  const footer = "Tryon History Museum & Visitor Center";
  return {
    from: "Tryon History Museum <info@tryonhistorymuseum.org>",
    to: email,
    subject: invited
      ? "An invitation from the Tryon History Museum"
      : "Confirm your Tryon History Museum newsletter signup",
    text: [
      heading,
      ...paragraphs,
      button,
      confirmUrl,
      expiry,
      note,
      footer,
      address,
      decline,
      unsubscribeUrl,
    ]
      .join("\n\n")
      .replaceAll(/<\/?i>/g, ""),
    html: `<div style="max-width:540px;margin:auto;padding:28px 6%;background:#faf7f1;border-top:4px solid #872f20;text-align:center;font:16px/1.55 Arial,sans-serif;color:#302824">
    <img width="76" height="76" alt="Museum seal" style="border-radius:50%" src="${origin}/images/brand/newsletter-seal.jpg">
    <h1 style="font:bold 32px/1.15 Georgia,serif;color:#7b2d26;margin:12px 0 22px">Stay Connected with the<br>Tryon History Museum</h1>
    ${paragraphs.map((p) => `<p style="text-align:left">${p}</p>`).join("")}
    <a style="display:inline-block;background:#852f23;color:white;padding:15px 24px;text-decoration:none;font-weight:bold;border-radius:3px" href="${confirmUrl}">${button}</a>
    <p style="font-size:14px;color:#61564e">${expiry}</p>
    <p style="font-size:15px;text-align:left">${note}</p>
    <div style="border-top:1px solid #cebaa0;padding-top:18px;color:#61564e;font-size:14px"><b>${footer}</b><br>${address}<br><a style="color:#7b2d26" href="${unsubscribeUrl}">${decline}</a></div></div>`,
  };
}

export function previewInvite(email) {
  const message = buildConfirmationEmail(email, "#preview", "#preview", true);
  return {
    ...message,
    html: message.html.replaceAll('href="#preview"', 'aria-disabled="true"'),
    text: message.text.replaceAll("#preview", "[Inactive preview link]"),
  };
}
