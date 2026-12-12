// Microsoft Clarity Data Export API.
// It only returns the last 1–3 days (10 calls per project per day), so a scheduled function
// saves one 24-hour snapshot a day and the weekly report adds seven of them up.

const ENDPOINT = 'https://www.clarity.ms/export-data/api/v1/project-live-insights';

export async function fetchClarityDay(token) {
  const res = await fetch(`${ENDPOINT}?numOfDays=1`, {
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Clarity ${res.status}: ${await res.text()}`);
  return res.json();
}

const num = v => (v === undefined || v === null || v === '' ? 0 : Number(v));
const first = (raw, name) => (raw.find(m => m.metricName === name)?.information || [])[0] || {};

/** Reduce one raw API response to the handful of numbers the report uses. */
export function summarizeDay(raw) {
  const traffic = first(raw, 'Traffic');
  const sessions = num(traffic.totalSessionCount);
  const pctOf = name => {
    const row = first(raw, name);
    // sessionsWithMetricPercentage is a percent of sessions (0–100)
    return num(row.sessionsWithMetricPercentage);
  };
  const engagement = first(raw, 'EngagementTime');
  const popular = (raw.find(m => m.metricName === 'PopularPages')?.information || [])
    .slice(0, 5).map(p => ({ url: p.url || p.Url || '', visits: num(p.visitsCount ?? p.visits) }));

  return {
    sessions,
    botSessions: num(traffic.totalBotSessionCount),
    users: num(traffic.distantUserCount),
    pagesPerSession: num(traffic.PagesPerSessionPercentage),
    scrollDepth: num(first(raw, 'ScrollDepth').averageScrollDepth),
    activeTime: num(engagement.activeTime),   // seconds
    totalTime: num(engagement.totalTime),
    rageClickPct: pctOf('RageClickCount'),
    deadClickPct: pctOf('DeadClickCount'),
    quickbackPct: pctOf('QuickbackClick'),
    excessiveScrollPct: pctOf('ExcessiveScroll'),
    scriptErrorPct: pctOf('ScriptErrorCount'),
    popularPages: popular,
  };
}

/** Session-weighted roll-up of daily summaries. Returns null when there's nothing to report. */
export function aggregateWeek(days) {
  const valid = days.filter(Boolean);
  if (!valid.length) return null;
  const sessions = valid.reduce((s, d) => s + d.sessions, 0);
  const w = key => (sessions ? valid.reduce((s, d) => s + d[key] * d.sessions, 0) / sessions : 0);
  return {
    daysCaptured: valid.length,
    sessions,
    scrollDepth: w('scrollDepth'),
    activeTime: w('activeTime'),
    pagesPerSession: w('pagesPerSession'),
    rageClickPct: w('rageClickPct'),
    deadClickPct: w('deadClickPct'),
    quickbackPct: w('quickbackPct'),
    excessiveScrollPct: w('excessiveScrollPct'),
    scriptErrorPct: w('scriptErrorPct'),
  };
}
