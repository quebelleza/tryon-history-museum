// Shared confirmation-email template for both the public signup flow and
// the admin "add subscribers" flow — keep them identical so every address
// is confirmed the same way.
export function buildConfirmationEmail(email, confirmUrl, unsubscribeUrl) {
  return {
    from: 'Tryon History Museum <info@tryonhistorymuseum.org>',
    to: email,
    subject: 'Confirm your Tryon History Museum newsletter signup',
    text: `Please confirm that you would like museum news, events, and stories from Tryon's past.\n\nConfirm your email (valid for 24 hours):\n${confirmUrl}\n\nIf you did not request this, ignore this email. You will not be subscribed without confirming.\n\nCancel this request or unsubscribe:\n${unsubscribeUrl}\n\nTryon History Museum & Visitor Center\n26 Maple Street, Tryon, NC 28782`,
    html: `<div style="background:#FAF7F4;padding:32px;font-family:Arial,sans-serif;color:#1A1311;line-height:1.6;max-width:600px;margin:auto"><h1 style="font-family:Georgia,serif;color:#7B2D26">Stay connected with Tryon</h1><p>Confirm your email to receive museum news, upcoming events, and stories from Tryon's past.</p><p><a href="${confirmUrl}" style="display:inline-block;background:#7B2D26;color:white;padding:14px 22px;text-decoration:none">Confirm my email</a></p><p>This link is valid for 24 hours. If you did not request this, ignore this email. You will not be subscribed without confirming.</p><p><a href="${unsubscribeUrl}">Cancel this request or unsubscribe</a></p><hr><p>Tryon History Museum &amp; Visitor Center<br>26 Maple Street, Tryon, NC 28782</p></div>`,
  };
}
