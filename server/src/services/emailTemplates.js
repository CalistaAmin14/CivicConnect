// The emails the app sends, as plain text plus a simple HTML version.
// Names come from users, so they are escaped before going into HTML.

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function layout(paragraphs, button) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join('');
  return `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#20252a;max-width:520px">
${body}
<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="background:#f4c20d;color:#2b3036;padding:12px 20px;border-radius:6px;font-weight:bold;text-decoration:none;display:inline-block">${escapeHtml(button.label)}</a></p>
<p style="margin:0;font-size:13px;color:#59616a">If the button doesn't work, copy this link into your browser:<br>${escapeHtml(button.url)}</p>
</div>`;
}

export function passwordResetEmail({ name, url, minutes }) {
  const lines = [
    `Hello ${name},`,
    `Someone asked to reset the password for your CivicConnect account. If it was you, use the link below to choose a new password. It works once, for ${minutes} minutes.`,
    "If it wasn't you, ignore this email: your password stays the same.",
  ];
  return {
    subject: 'Reset your CivicConnect password',
    text: `${lines.join('\n\n')}\n\nReset your password: ${url}`,
    html: layout(lines, { label: 'Choose a new password', url }),
  };
}

export function officerInviteEmail({ name, url, departmentName, hours }) {
  const lines = [
    `Hello ${name},`,
    `You've been added to CivicConnect as an officer for ${departmentName}. Reports for your department will appear in your queue.`,
    `To start, choose a password with the link below. It works once, for ${hours} hours.`,
  ];
  return {
    subject: `You've been added to CivicConnect (${departmentName})`,
    text: `${lines.join('\n\n')}\n\nChoose your password: ${url}`,
    html: layout(lines, { label: 'Choose your password', url }),
  };
}
