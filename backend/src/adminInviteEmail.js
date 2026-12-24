/** Optional invite email when an admin creates a CRM user (FM2). */

function adminLoginUrl() {
  const base =
    process.env.CRM_ADMIN_LOGIN_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    "https://www.ternigo.in";
  return `${base.replace(/\/$/, "")}/admin/login`;
}

export function buildAdminInviteEmail({ displayName, username, password, invitedBy }) {
  const loginUrl = adminLoginUrl();
  const who = displayName?.trim() || username;
  const inviter = invitedBy?.trim() || "Your team lead";
  const subject = "You're invited to Ternigo CRM";
  const text = [
    `Hi ${who},`,
    "",
    `${inviter} invited you to the Ternigo CRM admin.`,
    "",
    `Sign in: ${loginUrl}`,
    `Username: ${username}`,
    `Temporary password: ${password}`,
    "",
    "Please sign in and change your password after your first login.",
    "",
    "— Ternigo",
  ].join("\n");
  const html = `
    <p>Hi ${who},</p>
    <p><strong>${inviter}</strong> invited you to the Ternigo CRM admin.</p>
    <p><a href="${loginUrl}">Sign in to CRM</a></p>
    <p>Username: <code>${username}</code><br/>
    Temporary password: <code>${password}</code></p>
    <p>Please change your password after your first login.</p>
  `.trim();
  return { subject, text, html, loginUrl };
}

export async function sendAdminInviteEmail({
  to,
  displayName,
  username,
  password,
  invitedBy,
}) {
  const email = String(to ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { sent: false, error: "Invalid invite email.", loginUrl: adminLoginUrl() };
  }

  const { subject, text, html, loginUrl } = buildAdminInviteEmail({
    displayName,
    username,
    password,
    invitedBy,
  });

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.CRM_INVITE_EMAIL_FROM?.trim() ||
    process.env.RESEND_FROM?.trim() ||
    "Ternigo CRM <onboarding@resend.dev>";

  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject,
          text,
          html,
        }),
      });
      if (res.ok) {
        return { sent: true, loginUrl, to: email };
      }
      const errBody = await res.text().catch(() => "");
      console.error("admin invite resend error", res.status, errBody);
    } catch (err) {
      console.error("admin invite email fetch error", err);
    }
  }

  console.info("[admin-invite-email] (no RESEND_API_KEY — not sent)", {
    to: email,
    loginUrl,
    username,
  });
  return { sent: false, loginUrl, to: email, previewText: text };
}