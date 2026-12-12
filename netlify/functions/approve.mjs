// GET  → shows the saved client version with a Send button (email link scanners only ever GET,
//        so they can't trigger a send by accident).
// POST → sends it to the client and marks it sent. Refuses to send the same week twice.
import { getClient, reportStore, verify } from '../../lib/report.mjs';
import { sendEmail } from '../../lib/send.mjs';

const page = (body) => new Response(`<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1">
<body style="margin:0;background:#EEE9E2;font:15px/1.5 Arial,sans-serif;color:#16181C">${body}</body>`,
  { headers: { 'content-type': 'text/html; charset=utf-8' } });

export default async (req) => {
  const url = new URL(req.url);
  const params = req.method === 'POST' ? Object.fromEntries(await req.formData()) : Object.fromEntries(url.searchParams);
  const { c, w, s } = params;
  const client = getClient(c);
  if (!client || !verify(c, w, s)) return page('<p style="padding:24px">This link isn’t valid.</p>');

  const key = `${c}/${w}`;
  const saved = await reportStore().get(key, { type: 'json' });
  if (!saved) return page('<p style="padding:24px">No report saved for that week.</p>');

  const bar = (inner) => `<div style="position:sticky;top:0;background:#16181C;color:#fff;padding:14px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap">${inner}</div>`;

  if (req.method === 'POST') {
    if (saved.status === 'sent') return page(bar(`Already sent ${new Date(saved.sentAt).toLocaleString('en-US', { timeZone: 'America/Chicago' })}.`) + saved.html);
    await sendEmail({ to: client.sendTo, bcc: client.bcc || [], subject: saved.subject, html: saved.html });
    await reportStore().setJSON(key, { ...saved, status: 'sent', sentAt: new Date().toISOString() });
    return page(bar(`✓ Sent to ${client.sendTo.join(', ')}`) + saved.html);
  }

  const form = saved.status === 'sent'
    ? `Sent ${new Date(saved.sentAt).toLocaleString('en-US', { timeZone: 'America/Chicago' })}`
    : `<form method="post" style="margin:0;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
        <input type="hidden" name="c" value="${c}"><input type="hidden" name="w" value="${w}"><input type="hidden" name="s" value="${s}">
        <span>This is exactly what ${client.contactFirstName || client.name} will get.</span>
        <button style="background:#25595D;color:#fff;border:0;border-radius:6px;padding:10px 18px;font:600 15px Arial;cursor:pointer">Send to ${client.sendTo.join(', ')}</button>
      </form>`;
  return page(bar(form) + saved.html);
};
