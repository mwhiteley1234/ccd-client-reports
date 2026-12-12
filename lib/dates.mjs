// Date helpers. Everything is a plain 'YYYY-MM-DD' string in the client's time zone,
// which is also what the GA4 Data API expects (GA4 applies the property's own time zone).

export function ymdInTz(date, timeZone) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function addDays(ymd, n) {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekdayOf(ymd) {
  return new Date(ymd + 'T12:00:00Z').getUTCDay(); // 0 = Sunday
}

/** The last complete Monday–Sunday week before `now`, plus the week before it. */
export function lastFullWeek(now, timeZone) {
  const today = ymdInTz(now, timeZone);
  const sinceMonday = (weekdayOf(today) + 6) % 7;     // Mon=0 … Sun=6
  const thisMonday = addDays(today, -sinceMonday);
  const start = addDays(thisMonday, -7);
  const end = addDays(thisMonday, -1);
  return {
    start, end,
    prevStart: addDays(start, -7),
    prevEnd: addDays(start, -1),
    label: formatRange(start, end),
  };
}

export function formatRange(start, end) {
  const f = (ymd, opts) => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return sameMonth
    ? `${f(start, { month: 'short', day: 'numeric' })}–${f(end, { day: 'numeric' })}, ${end.slice(0, 4)}`
    : `${f(start, { month: 'short', day: 'numeric' })} – ${f(end, { month: 'short', day: 'numeric' })}, ${end.slice(0, 4)}`;
}

export function daysBetween(start, end) {
  const out = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

export { addDays };
