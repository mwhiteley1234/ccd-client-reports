// GA4 Data API with a Google service account — no SDK, just a signed JWT.
// Env: GA4_CLIENT_EMAIL, GA4_PRIVATE_KEY (the "private_key" from the JSON key, \n escapes are fine).
import crypto from 'node:crypto';

let cachedToken = null;

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function accessToken() {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.token;
  const email = process.env.GA4_CLIENT_EMAIL;
  const key = (process.env.GA4_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!email || !key) throw new Error('GA4_CLIENT_EMAIL / GA4_PRIVATE_KEY not set');
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now, exp: now + 3600,
  }));
  const sig = b64url(crypto.createSign('RSA-SHA256').update(`${header}.${claim}`).sign(key));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claim}.${sig}` }),
  });
  if (!res.ok) throw new Error(`Google token error ${res.status}: ${await res.text()}`);
  const j = await res.json();
  cachedToken = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cachedToken.token;
}

async function runReport(propertyId, body) {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GA4 runReport ${res.status}: ${await res.text()}`);
  return res.json();
}

// With two date ranges GA4 adds a "dateRange" dimension: date_range_0 = current, date_range_1 = previous.
function rows(report) {
  const dims = (report.dimensionHeaders || []).map(h => h.name);
  const mets = (report.metricHeaders || []).map(h => h.name);
  return (report.rows || []).map(r => {
    const o = {};
    r.dimensionValues.forEach((v, i) => (o[dims[i]] = v.value));
    r.metricValues.forEach((v, i) => (o[mets[i]] = Number(v.value)));
    return o;
  });
}

const cur = r => r.dateRange === 'date_range_0' || r.dateRange === undefined;
const prev = r => r.dateRange === 'date_range_1';

export async function fetchGa4(client, week) {
  const pid = client.ga4PropertyId;
  const dateRanges = [
    { startDate: week.start, endDate: week.end },
    { startDate: week.prevStart, endDate: week.prevEnd },
  ];

  const totalsMetrics = ['sessions', 'totalUsers', 'newUsers', 'screenPageViews', 'engagedSessions', 'engagementRate', 'averageSessionDuration'];

  const [totals, channels, sources, pages, devices, events] = await Promise.all([
    runReport(pid, { dateRanges, metrics: totalsMetrics.map(name => ({ name })) }),
    runReport(pid, { dateRanges, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }] }),
    runReport(pid, { dateRanges: [dateRanges[0]], dimensions: [{ name: 'sessionSourceMedium' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 6 }),
    runReport(pid, { dateRanges: [dateRanges[0]], dimensions: [{ name: 'pagePath' }], metrics: [{ name: 'screenPageViews' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 6 }),
    runReport(pid, { dateRanges: [dateRanges[0]], dimensions: [{ name: 'deviceCategory' }], metrics: [{ name: 'sessions' }] }),
    runReport(pid, {
      dateRanges,
      dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: { values: ['phone_click', 'generate_lead', 'estimate_start'] } } },
    }),
  ]);

  // phone_click by where it was tapped — only works once "location" is registered as an
  // event-scoped custom dimension in GA4 (Admin → Custom definitions). Skip quietly if not.
  let phoneByLocation = [];
  if (client.ga4PhoneLocationDimension) {
    try {
      const r = await runReport(pid, {
        dateRanges: [dateRanges[0]],
        dimensions: [{ name: client.ga4PhoneLocationDimension }],
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'phone_click' } } },
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
      });
      phoneByLocation = rows(r).map(x => ({ location: x[client.ga4PhoneLocationDimension], clicks: x.eventCount }))
        .filter(x => x.location && x.location !== '(not set)');
    } catch (e) {
      console.warn(`[${client.id}] phone location breakdown skipped: ${e.message.slice(0, 160)}`);
    }
  }

  const t = rows(totals);
  const pick = f => Object.fromEntries(totalsMetrics.map(m => [m, (t.find(f) || {})[m] || 0]));

  const ch = rows(channels);
  const names = [...new Set(ch.map(r => r.sessionDefaultChannelGroup))];
  const channelList = names.map(name => ({
    name,
    sessions: ch.filter(cur).find(r => r.sessionDefaultChannelGroup === name)?.sessions || 0,
    prevSessions: ch.filter(prev).find(r => r.sessionDefaultChannelGroup === name)?.sessions || 0,
  })).sort((a, b) => b.sessions - a.sessions);

  const ev = rows(events);
  const evCount = (name, f) => ev.filter(f).find(r => r.eventName === name)?.eventCount || 0;

  return {
    totals: pick(cur),
    prevTotals: pick(prev),
    channels: channelList,
    sources: rows(sources).map(r => ({ name: r.sessionSourceMedium, sessions: r.sessions })),
    pages: rows(pages).map(r => ({ path: r.pagePath, views: r.screenPageViews })),
    devices: rows(devices).map(r => ({ name: r.deviceCategory, sessions: r.sessions })),
    events: {
      phoneClicks: evCount('phone_click', cur), prevPhoneClicks: evCount('phone_click', prev),
      gaLeads: evCount('generate_lead', cur), prevGaLeads: evCount('generate_lead', prev),
      estimateStarts: evCount('estimate_start', cur), prevEstimateStarts: evCount('estimate_start', prev),
    },
    phoneByLocation,
  };
}
