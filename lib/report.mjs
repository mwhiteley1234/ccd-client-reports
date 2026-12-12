import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { lastFullWeek, daysBetween } from './dates.mjs';
import { fetchGa4 } from './ga4.mjs';
import { fetchFormLeads } from './leads.mjs';
import { aggregateWeek } from './clarity.mjs';
import { buildInsights } from './insights.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

export function loadClients() {
  return JSON.parse(readFileSync(path.join(here, '../clients/clients.json'), 'utf8'));
}
export function getClient(id) {
  return loadClients().find(c => c.id === id);
}

export const clarityStore = () => getStore('clarity-daily');
export const reportStore = () => getStore('weekly-reports');

export async function buildReportData(client, now = new Date()) {
  const week = lastFullWeek(now, client.timezone);

  const [ga, form, clarityDays] = await Promise.all([
    fetchGa4(client, week),
    fetchFormLeads(client, week),
    Promise.all(daysBetween(week.start, week.end).map(d =>
      clarityStore().get(`${client.id}/${d}`, { type: 'json' }).catch(() => null))),
  ]);

  const r = {
    client, week, ga,
    leads: {
      formCount: form.count,
      prevFormCount: form.prevCount,
      list: form.list,
      total: form.count + ga.events.phoneClicks,
      prevTotal: form.prevCount + ga.events.prevPhoneClicks,
    },
    clarity: aggregateWeek(clarityDays),
  };
  r.insights = buildInsights(r);
  return r;
}

// Signed approve links so only Sol's email can trigger a send.
export function sign(clientId, weekStart) {
  return crypto.createHmac('sha256', process.env.REPORT_SIGNING_SECRET || '')
    .update(`${clientId}:${weekStart}`).digest('hex').slice(0, 32);
}
export function verify(clientId, weekStart, sig) {
  const good = sign(clientId, weekStart);
  return typeof sig === 'string' && sig.length === good.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
