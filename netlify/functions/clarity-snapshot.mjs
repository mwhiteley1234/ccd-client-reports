// Daily at 05:10 UTC (just after midnight US Eastern / 11:10pm Central).
// Saves the last 24 hours of Clarity data per client, filed under "yesterday" in the client's time zone.
// Clarity's API can't look back more than 3 days, so this is what makes a weekly roll-up possible.
import { loadClients, clarityStore } from '../../lib/report.mjs';
import { fetchClarityDay, summarizeDay } from '../../lib/clarity.mjs';
import { ymdInTz, addDays } from '../../lib/dates.mjs';

export default async () => {
  const results = [];
  for (const client of loadClients().filter(c => c.enabled && c.clarityTokenEnv)) {
    const token = process.env[client.clarityTokenEnv];
    if (!token) { results.push(`${client.id}: missing ${client.clarityTokenEnv}`); continue; }
    const day = addDays(ymdInTz(new Date(), client.timezone), -1);
    try {
      const raw = await fetchClarityDay(token);
      await clarityStore().setJSON(`${client.id}/${day}`, { ...summarizeDay(raw), capturedAt: new Date().toISOString() });
      await clarityStore().setJSON(`raw/${client.id}/${day}`, raw); // kept for debugging / new metrics later
      results.push(`${client.id}: saved ${day}`);
    } catch (e) {
      results.push(`${client.id}: ${e.message}`);
    }
  }
  console.log(results.join('\n'));
  return new Response(results.join('\n'));
};

export const config = { schedule: '10 5 * * *' };
