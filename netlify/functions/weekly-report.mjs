// Mondays 12:40 UTC (6:40am Central). Builds last week's report for each client,
// saves it, and emails Sol a review copy with a signed "Review & send" link.
import { loadClients, buildReportData, reportStore, sign } from '../../lib/report.mjs';
import { renderReport, subjectLine } from '../../lib/render.mjs';
import { sendEmail } from '../../lib/send.mjs';

export default async () => {
  const base = process.env.URL; // set by Netlify
  const log = [];
  for (const client of loadClients().filter(c => c.enabled)) {
    try {
      const r = await buildReportData(client);
      const key = `${client.id}/${r.week.start}`;
      await reportStore().setJSON(key, {
        builtAt: new Date().toISOString(), status: 'awaiting_review',
        subject: subjectLine(r, 'client'), html: renderReport(r, { mode: 'client' }), data: r,
      });
      const approveUrl = `${base}/.netlify/functions/approve?c=${client.id}&w=${r.week.start}&s=${sign(client.id, r.week.start)}`;
      await sendEmail({ to: client.reviewTo, subject: subjectLine(r, 'review'), html: renderReport(r, { mode: 'review', approveUrl }) });
      log.push(`${client.id}: review sent (${r.leads.total} leads, ${r.ga.totals.sessions} sessions)`);
    } catch (e) {
      log.push(`${client.id}: FAILED ${e.message}`);
      // Tell Sol something broke rather than failing silently.
      try {
        await sendEmail({ to: client.reviewTo, subject: `[Report failed] ${client.name}`, html: `<pre style="font:13px monospace">${String(e.stack || e).replace(/</g, '&lt;')}</pre>` });
      } catch {}
    }
  }
  console.log(log.join('\n'));
  return new Response(log.join('\n'));
};

export const config = { schedule: '40 12 * * 1' };
