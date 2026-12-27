// Sends email through any SMTP service (SMTP_URL). Without one, the email is printed in the
// terminal instead, so password resets and invites can be tested without an email account.
import nodemailer from 'nodemailer';
import { env, isProduction } from '../config/env.js';

const transporter = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
export const emailEnabled = Boolean(transporter);

if (!transporter && isProduction) {
  console.warn('SMTP_URL is not set: emails will only be printed in the log, not sent.');
}

export async function sendEmail({ to, subject, text, html }) {
  if (!transporter) {
    const line = '-'.repeat(72);
    console.log(`\n${line}\nEmail (printed, not sent: SMTP_URL isn't set)\nTo: ${to}\nSubject: ${subject}\n\n${text}\n${line}\n`);
    return;
  }
  await transporter.sendMail({ from: env.EMAIL_FROM, to, subject, text, html });
}
