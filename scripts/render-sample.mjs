// Renders the email with made-up numbers so the design can be checked without any API keys.
// node scripts/render-sample.mjs  → out/sample-client.html, out/sample-review.html
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadClients } from '../lib/report.mjs';
import { lastFullWeek } from '../lib/dates.mjs';
import { aggregateWeek } from '../lib/clarity.mjs';
import { buildInsights } from '../lib/insights.mjs';
import { renderReport, subjectLine } from '../lib/render.mjs';

const client = loadClients().find(c => c.id === 'trupro');
const week = lastFullWeek(new Date('2026-12-14T15:00:00Z'), client.timezone);

const ga = {
  totals: { sessions: 214, totalUsers: 171, newUsers: 149, screenPageViews: 498, engagedSessions: 131, engagementRate: 0.612, averageSessionDuration: 97 },
  prevTotals: { sessions: 176, totalUsers: 140, newUsers: 121, screenPageViews: 402, engagedSessions: 98, engagementRate: 0.557, averageSessionDuration: 88 },
  channels: [
    { name: 'Organic Search', sessions: 92, prevSessions: 71 },
    { name: 'Direct', sessions: 51, prevSessions: 49 },
    { name: 'Organic Social', sessions: 34, prevSessions: 22 },
    { name: 'Referral', sessions: 21, prevSessions: 19 },
    { name: 'Unassigned', sessions: 16, prevSessions: 15 },
  ],
  sources: [
    { name: 'google / organic', sessions: 84 }, { name: '(direct) / (none)', sessions: 51 },
    { name: 'google / organic (GBP)', sessions: 18 }, { name: 'm.facebook.com / referral', sessions: 17 }, { name: 'bing / organic', sessions: 8 },
  ],
  pages: [{ path: '/', views: 231 }, { path: '/residential', views: 104 }, { path: '/commercial', views: 61 }, { path: '/realtors', views: 38 }, { path: '/privacy', views: 9 }],
  devices: [{ name: 'mobile', sessions: 151 }, { name: 'desktop', sessions: 58 }, { name: 'tablet', sessions: 5 }],
  events: { phoneClicks: 7, prevPhoneClicks: 4, gaLeads: 3, prevGaLeads: 2, estimateStarts: 19, prevEstimateStarts: 13 },
  phoneByLocation: [{ location: 'phone_bar', clicks: 4 }, { location: 'hero', clicks: 2 }, { location: 'header', clicks: 1 }],
};
const formList = [
  { when: 'Mon, Dec 8, 9:14 AM', name: 'Dana', zip: '30263', source: 'residential', quote: '$335–$425' },
  { when: 'Wed, Dec 10, 6:02 PM', name: 'Marcus', zip: '30214', source: 'commercial', quote: '$90–$115 / visit' },
  { when: 'Sat, Dec 13, 11:40 AM', name: 'Keisha', zip: '30265', source: 'realtors', quote: '$240–$305' },
];
const day = (s, sd, at, rage, dead, qb) => ({ sessions: s, scrollDepth: sd, activeTime: at, pagesPerSession: 2.2, rageClickPct: rage, deadClickPct: dead, quickbackPct: qb, excessiveScrollPct: 1, scriptErrorPct: 0 });
const clarity = aggregateWeek([day(31, 58, 52, 1.2, 3.1, 6), day(28, 61, 49, 0, 2.4, 5), day(35, 55, 61, 2.1, 4.0, 7), day(30, 63, 47, 0.8, 2.2, 4), day(33, 57, 55, 1.5, 3.5, 6), day(22, 66, 70, 0, 1.9, 3), day(19, 60, 44, 1.0, 2.6, 5)]);

const r = {
  client, week, ga, clarity,
  leads: { formCount: 3, prevFormCount: 2, list: formList, total: 3 + ga.events.phoneClicks, prevTotal: 2 + ga.events.prevPhoneClicks },
};
r.insights = buildInsights(r);

mkdirSync('out', { recursive: true });
writeFileSync('out/sample-client.html', renderReport(r, { mode: 'client' }));
writeFileSync('out/sample-review.html', renderReport(r, { mode: 'review', approveUrl: 'https://example.netlify.app/.netlify/functions/approve?c=trupro&w=' + week.start + '&s=x' }));
console.log(subjectLine(r, 'review'));
console.log(subjectLine(r, 'client'));
