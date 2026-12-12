// Plain-English observations, rule-based so they're predictable. Max 4.
export function buildInsights(r) {
  const out = [];
  const leads = r.leads.total, prevLeads = r.leads.prevTotal;

  if (leads > prevLeads) out.push(`Leads were up: <b>${leads}</b> this week against ${prevLeads} the week before.`);
  else if (leads < prevLeads) out.push(`Leads dipped to <b>${leads}</b> from ${prevLeads}. One slow week is normal; we'll watch whether it holds.`);

  const starts = r.ga.events.estimateStarts;
  if (starts >= 3) {
    const rate = Math.round((r.leads.formCount / starts) * 100);
    out.push(`<b>${starts}</b> visitors started the instant estimate and <b>${r.leads.formCount}</b> sent it (${rate}%).` +
      (rate < 30 ? ' Most people who start it stop partway, so the estimate steps are worth a closer look.' : ''));
  }

  const ch = r.ga.channels.filter(c => c.sessions + c.prevSessions >= 5)
    .map(c => ({ ...c, diff: c.sessions - c.prevSessions }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  if (ch && Math.abs(ch.diff) >= 5) {
    out.push(`${ch.name} brought the biggest change in visits: ${ch.diff > 0 ? 'up' : 'down'} ${Math.abs(ch.diff)} (${ch.prevSessions} → ${ch.sessions}).`);
  }

  const mobile = r.ga.devices.find(d => d.name === 'mobile');
  const totalDev = r.ga.devices.reduce((s, d) => s + d.sessions, 0);
  if (mobile && totalDev >= 10) {
    const pct = Math.round((mobile.sessions / totalDev) * 100);
    if (pct >= 60) out.push(`${pct}% of visits were on a phone, so the tap-to-call buttons do most of the work.`);
  }

  if (r.clarity && r.clarity.sessions >= 20 && r.clarity.rageClickPct >= 3) {
    out.push(`${r.clarity.rageClickPct.toFixed(1)}% of sessions had rage clicks (repeated taps on one spot). We'll check the recordings for what's causing it.`);
  }

  if (!out.length) out.push('A steady week, with no big swings in traffic or leads.');
  return out.slice(0, 4);
}
