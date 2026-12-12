// Sends through Resend (capitalcitydigital.com is already verified there for the tracker emails).
// Env: RESEND_API_KEY, REPORT_FROM (e.g. "Sol at Capital City Digital <reports@capitalcitydigital.com>"),
//      REPORT_REPLY_TO (e.g. sol@capitalcitydigital.com)
export async function sendEmail({ to, bcc = [], subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.REPORT_FROM || 'Sol at Capital City Digital <reports@capitalcitydigital.com>',
      reply_to: process.env.REPORT_REPLY_TO || 'sol@capitalcitydigital.com',
      to, bcc: bcc.length ? bcc : undefined, subject, html,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}
