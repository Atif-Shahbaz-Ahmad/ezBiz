import nodemailer, { type Transporter } from 'nodemailer';
import { getEnvConfig } from '../config/env';

let transporter: Transporter | null = null;

/** True when SMTP host and sender address are configured. */
export function isEmailConfigured(): boolean {
  const { smtp } = getEnvConfig();
  return Boolean(smtp.host && smtp.from);
}

function getTransporter(): Transporter {
  if (transporter) return transporter;

  const { smtp } = getEnvConfig();
  transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
  });
  return transporter;
}

export async function sendPasswordResetEmail(
  to: string,
  name: string,
  code: string
): Promise<void> {
  const { smtp } = getEnvConfig();
  const greeting = name ? `Assalam-o-Alaikum ${name},` : 'Assalam-o-Alaikum,';

  await getTransporter().sendMail({
    from: smtp.from,
    to,
    subject: 'Your ezBiz password reset code',
    text: [
      greeting,
      '',
      `Your ezBiz password reset code is: ${code}`,
      'This code expires in 15 minutes.',
      '',
      "If you didn't request a password reset, you can ignore this email.",
      '',
      'ezBiz — Smart Business Management',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;color:#263445;max-width:480px">
        <h2 style="color:#142D4E;margin-bottom:4px">ezBiz</h2>
        <p style="color:#8290A0;margin-top:0">Smart Business Management</p>
        <p>${greeting}</p>
        <p>Your password reset code is:</p>
        <p style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#20A464">${code}</p>
        <p>This code expires in 15 minutes.</p>
        <p style="color:#8290A0">If you didn't request a password reset, you can ignore this email.</p>
      </div>
    `,
  });
}
