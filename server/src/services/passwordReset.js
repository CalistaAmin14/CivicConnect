// One-time links for "forgot password" and officer invites.
// The link carries a random token; the database keeps only its SHA-256 hash and an expiry.
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { sendEmail } from './email.js';
import { officerInviteEmail, passwordResetEmail } from './emailTemplates.js';

export const RESET_MINUTES = 30;
export const INVITE_HOURS = 72;

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Gives the user a new one-time token (replacing any earlier one) and returns the link.
async function issueLink(user, validForMs, { invite = false } = {}) {
  const token = crypto.randomBytes(32).toString('base64url');
  user.passwordResetHash = hashToken(token);
  user.passwordResetExpires = new Date(Date.now() + validForMs);
  await user.save();

  const url = new URL('/reset-password', env.CLIENT_URL);
  url.searchParams.set('token', token);
  if (invite) url.searchParams.set('invite', '1');
  return url.toString();
}

export async function sendPasswordResetLink(user) {
  const url = await issueLink(user, RESET_MINUTES * 60 * 1000);
  await sendEmail({ to: user.email, ...passwordResetEmail({ name: user.name, url, minutes: RESET_MINUTES }) });
}

export async function sendOfficerInvite(user, departmentName) {
  const url = await issueLink(user, INVITE_HOURS * 60 * 60 * 1000, { invite: true });
  await sendEmail({
    to: user.email,
    ...officerInviteEmail({ name: user.name, url, departmentName, hours: INVITE_HOURS }),
  });
}
