// Quick checks on the parts most likely to be subtly wrong: week boundaries and Clarity parsing.
import assert from 'node:assert/strict';
import { lastFullWeek } from '../lib/dates.mjs';
import { summarizeDay, aggregateWeek } from '../lib/clarity.mjs';

// Monday 6:40am Central = 7:40am Eastern, Dec 14 2026 → previous week Dec 7–13
let w = lastFullWeek(new Date('2026-12-14T12:40:00Z'), 'America/New_York');
assert.deepEqual([w.start, w.end, w.prevStart, w.prevEnd], ['2026-12-07', '2026-12-13', '2026-11-30', '2026-12-06']);
// Sunday late evening Eastern still counts as the current week, so last full week is Nov 30–Dec 6
w = lastFullWeek(new Date('2026-12-14T03:30:00Z'), 'America/New_York');
assert.equal(w.start, '2026-11-30');
// Month-crossing label
assert.equal(lastFullWeek(new Date('2026-12-02T15:00:00Z'), 'America/New_York').label, 'Nov 23–29, 2026');
assert.equal(w.label, 'Nov 30 – Dec 6, 2026');

const raw = [
  { metricName: 'Traffic', information: [{ totalSessionCount: '40', totalBotSessionCount: '3', distantUserCount: '35', PagesPerSessionPercentage: 2.1 }] },
  { metricName: 'ScrollDepth', information: [{ averageScrollDepth: 61.5 }] },
  { metricName: 'EngagementTime', information: [{ totalTime: '120', activeTime: '55' }] },
  { metricName: 'RageClickCount', information: [{ sessionsCount: '40', sessionsWithMetricPercentage: 5, subTotal: '4' }] },
  { metricName: 'DeadClickCount', information: [{ sessionsCount: '40', sessionsWithMetricPercentage: 10, subTotal: '6' }] },
];
const d = summarizeDay(raw);
assert.equal(d.sessions, 40); assert.equal(d.rageClickPct, 5); assert.equal(d.activeTime, 55); assert.equal(d.quickbackPct, 0);
const agg = aggregateWeek([d, { ...d, sessions: 10, rageClickPct: 0 }, null]);
assert.equal(agg.sessions, 50); assert.equal(agg.rageClickPct, 4); assert.equal(agg.daysCaptured, 2);
assert.equal(aggregateWeek([null, null]), null);
console.log('all tests passed');
