// Sends through Resend (capitalcitydigital.com is already verified there for the tracker emails).
// Env: RESEND_API_KEY, REPORT_FROM (e.g. "Sol at Capital City Digital <reports@capitalcitydigital.com>"),
//      REPORT_REPLY_TO (e.g. sol@capitalcitydigital.com)
function resendKey() {
  const name = process.env.CCD_RESEND_KEY ? 'CCD_RESEND_KEY' : 'RESEND_API_KEY';
  const raw = process.env[name] || '';
  return { name, raw, value: raw.trim().replace(/^Bearer\s+/i, '') };
}

export async function sendEmail({ to, bcc = [], subject, html }) {
  const k = resendKey();
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${k.value}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.REPORT_FROM || 'Sol at Capital City Digital <reports@capitalcitydigital.com>',
      reply_to: process.env.REPORT_REPLY_TO || 'sol@capitalcitydigital.com',
      to, bcc: bcc.length ? bcc : undefined, subject, html,
    }),
  });
  if (!res.ok) {
    const info = !k.raw ? `${k.name} is empty or not set`
      : `${k.name}: ${k.value.length} chars, starts "${k.value.slice(0, 4)}…", ${k.raw !== k.value ? 'had spaces (stripped)' : 'no stray spaces'}`;
    throw new Error(`Resend ${res.status}: ${await res.text()} [${info}]`);
  }
  return res.json();
}
