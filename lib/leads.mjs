// Estimate-form leads from Netlify Forms (the exact count — what Sol's commission is based on).
// Env: CCD_NETLIFY_TOKEN (preferred) or NETLIFY_API_TOKEN — a personal access token that can read
// the client site's forms.
import { ymdInTz } from './dates.mjs';

const API = 'https://api.netlify.com/api/v1';

function token() {
  const name = process.env.CCD_NETLIFY_TOKEN ? 'CCD_NETLIFY_TOKEN' : 'NETLIFY_API_TOKEN';
  const raw = process.env[name] || '';
  return { name, raw, value: raw.trim().replace(/^Bearer\s+/i, '') };
}

// Describes the token without revealing it, so a 401 is easy to diagnose.
function describe(t) {
  if (!t.raw) return `${t.name} is empty or not set`;
  return `${t.name}: ${t.value.length} chars, starts "${t.value.slice(0, 4)}…", ` +
    `${t.raw !== t.value ? 'had spaces/"Bearer" (stripped)' : 'no stray spaces'}`;
}

async function nf(path) {
  const t = token();
  const res = await fetch(API + path, { headers: { authorization: `Bearer ${t.value}` } });
  if (!res.ok) throw new Error(`Netlify ${res.status} on ${path}: ${await res.text()} [${describe(t)}]`);
  return res.json();
}

export async function fetchFormLeads(client, week) {
  const forms = await nf(`/sites/${client.netlifySiteId}/forms`);
  const form = forms.find(f => f.name === client.netlifyFormName);
  if (!form) throw new Error(`Form "${client.netlifyFormName}" not found on site ${client.netlifySiteId}`);

  // Newest first; page until we're older than the previous week.
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const batch = await nf(`/forms/${form.id}/submissions?per_page=100&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) break;
    const oldest = ymdInTz(new Date(batch[batch.length - 1].created_at), client.timezone);
    if (oldest < week.prevStart) break;
  }

  const inRange = (s, a, b) => { const d = ymdInTz(new Date(s.created_at), client.timezone); return d >= a && d <= b; };
  const current = all.filter(s => inRange(s, week.start, week.end));
  const previous = all.filter(s => inRange(s, week.prevStart, week.prevEnd));

  return {
    count: current.length,
    prevCount: previous.length,
    // Only what the owner needs at a glance. Full details are already in the lead emails.
    list: current.map(s => {
      const d = s.data || {};
      return {
        when: new Date(s.created_at).toLocaleString('en-US', { timeZone: client.timezone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
        name: (d.name || s.name || '').split(' ')[0] || '—',
        zip: d.zip || d.ZIP || '',
        source: d.source || '',
        quote: d.quote || '',
      };
    }).reverse(),
  };
}
