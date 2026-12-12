// Email-safe HTML: tables, inline styles, web fonts with safe fallbacks (Gmail ignores the
// web fonts and uses Georgia/Arial, which still looks right).
const OXIDE = '#25595D', INK = '#16181C', LIME = '#EEE9E2', MUTED = '#5B6168', LINE = '#E2DDD5';
const SLAB = `'Zilla Slab', Georgia, 'Times New Roman', serif`;
const SANS = `Archivo, 'Helvetica Neue', Arial, sans-serif`;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = v => Math.round(v).toLocaleString('en-US');
const pct = v => `${(v * 100).toFixed(0)}%`;
const dur = s => { s = Math.round(s); const m = Math.floor(s / 60); return m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`; };

/** "+3 vs last week" for small numbers, "+24%" for bigger ones. lowerIsBetter flips the colour. */
function delta(curr, prev, { lowerIsBetter = false, asPoints = false } = {}) {
  if (prev === null || prev === undefined) return '';
  const diff = curr - prev;
  if (Math.abs(diff) < 1e-9) return `<span style="color:${MUTED}">same as last week</span>`;
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  const color = good ? '#1F7A4D' : '#B4412F';
  const arrow = diff > 0 ? '▲' : '▼';
  let text;
  if (asPoints) text = `${Math.abs(diff * 100).toFixed(0)} pts`;
  else if (prev < 10) text = `${diff > 0 ? '+' : '−'}${n(Math.abs(diff))}`;
  else text = `${Math.abs((diff / prev) * 100).toFixed(0)}%`;
  return `<span style="color:${color}">${arrow} ${text}</span> <span style="color:${MUTED}">vs last week</span>`;
}

function tile(label, value, sub, accent) {
  return `<td width="33%" valign="top" class="tl" style="padding:6px;">
    <div class="tb" style="background:#fff;border:1px solid ${LINE};border-radius:10px;padding:14px 14px 12px;">
      <div style="font:600 11px/1.2 ${SANS};letter-spacing:.08em;text-transform:uppercase;color:${MUTED};">${label}</div>
      <div class="tv" style="font:700 30px/1.1 ${SLAB};color:${accent || INK};margin:6px 0 4px;">${value}</div>
      <div style="font:500 12px/1.4 ${SANS};">${sub || '&nbsp;'}</div>
    </div></td>`;
}
const tiles = arr => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${arr.join('')}</tr></table>`;

function section(title, kicker, body) {
  return `<tr><td style="padding:26px 28px 6px;">
    <div style="font:600 11px/1 ${SANS};letter-spacing:.2em;text-transform:uppercase;color:${OXIDE};">${kicker}</div>
    <div style="font:700 22px/1.25 ${SLAB};color:${INK};margin:6px 0 12px;">${title}</div>
    ${body}
  </td></tr>`;
}

function bars(items, color, { valueKey = 'sessions', labelKey = 'name', prevKey } = {}) {
  const max = Math.max(1, ...items.map(i => i[valueKey]));
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font:500 13px/1.3 ${SANS};color:${INK};">
    ${items.map(i => `<tr>
      <td width="34%" style="padding:5px 8px 5px 0;white-space:nowrap;overflow:hidden;">${esc(i[labelKey])}</td>
      <td style="padding:5px 0;"><div style="background:${color};height:12px;border-radius:3px;width:${Math.max(2, Math.round((i[valueKey] / max) * 100))}%;"></div></td>
      <td width="64" align="right" style="padding:5px 0 5px 8px;font-weight:600;">${n(i[valueKey])}${prevKey ? `<div style="font:500 11px ${SANS};color:${MUTED};">was ${n(i[prevKey])}</div>` : ''}</td>
    </tr>`).join('')}
  </table>`;
}

export function renderReport(r, { mode = 'client', approveUrl = '' } = {}) {
  const c = r.client, brand = c.brand || {};
  const navy = brand.clientColor || OXIDE;
  const t = r.ga.totals, p = r.ga.prevTotals, ev = r.ga.events;

  const reviewBanner = mode === 'review' ? `<tr><td style="background:#FFF4CC;border-bottom:1px solid #E8D58A;padding:14px 28px;font:500 13px/1.5 ${SANS};color:${INK};">
      <b>Draft for review.</b> This hasn't gone to ${esc(c.contactFirstName || c.name)} yet.
      ${approveUrl ? `<br><a href="${esc(approveUrl)}" style="display:inline-block;margin-top:8px;background:${OXIDE};color:#fff;text-decoration:none;padding:9px 16px;border-radius:6px;font-weight:600;">Review &amp; send to ${esc(c.sendTo.join(', '))} →</a>` : ''}
    </td></tr>` : '';

  const leadRows = r.leads.list.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;font:500 13px/1.4 ${SANS};color:${INK};border-top:1px solid ${LINE};">
      ${r.leads.list.map(l => `<tr>
        <td style="padding:10px 8px 10px 0;border-bottom:1px solid ${LINE};"><b>${esc(l.name)}</b>${l.zip ? ` · ${esc(l.zip)}` : ''}<br><span style="color:${MUTED};font-size:12px;">${esc(l.when)}${l.source ? ` · ${esc(l.source)} page` : ''}</span></td>
        <td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid ${LINE};white-space:nowrap;font-weight:600;">${esc(l.quote)}</td>
      </tr>`).join('')}
    </table>` : `<p style="font:500 13px/1.5 ${SANS};color:${MUTED};margin:12px 0 0;">No estimate requests came in this week.</p>`;

  const phoneWhere = r.ga.phoneByLocation.length
    ? `<p style="font:500 13px/1.5 ${SANS};color:${MUTED};margin:10px 0 0;">Phone taps by button: ${r.ga.phoneByLocation.map(x => `${esc(x.location.replace(/_/g, ' '))} <b style="color:${INK}">${n(x.clicks)}</b>`).join(' · ')}</p>` : '';

  const leadsBody = tiles([
    tile('Total leads', n(r.leads.total), delta(r.leads.total, r.leads.prevTotal), navy),
    tile('Estimate requests', n(r.leads.formCount), delta(r.leads.formCount, r.leads.prevFormCount)),
    tile('Tap-to-call', n(ev.phoneClicks), delta(ev.phoneClicks, ev.prevPhoneClicks)),
  ]) + leadRows + phoneWhere +
    `<p style="font:500 11px/1.5 ${SANS};color:${MUTED};margin:10px 0 0;">Tap-to-call counts taps on the phone number. It shows someone meant to call, not that the call connected.</p>`;

  const trafficBody = tiles([
    tile('Visitors', n(t.totalUsers), delta(t.totalUsers, p.totalUsers)),
    tile('Visits', n(t.sessions), delta(t.sessions, p.sessions)),
    tile('Page views', n(t.screenPageViews), delta(t.screenPageViews, p.screenPageViews)),
  ]) +
    `<div style="font:600 13px/1 ${SANS};color:${INK};margin:18px 0 6px;">Where visits came from</div>` +
    bars(r.ga.channels.slice(0, 6), navy, { prevKey: 'prevSessions' }) +
    (r.ga.sources.length ? `<p style="font:500 12px/1.6 ${SANS};color:${MUTED};margin:10px 0 0;">Top sources: ${r.ga.sources.slice(0, 5).map(s => `${esc(s.name)} (${n(s.sessions)})`).join(' · ')}</p>` : '') +
    (r.ga.pages.length ? `<div style="font:600 13px/1 ${SANS};color:${INK};margin:18px 0 6px;">Most-viewed pages</div>` +
      bars(r.ga.pages.slice(0, 5).map(x => ({ name: x.path === '/' ? 'Home' : x.path, sessions: x.views })), OXIDE) : '');

  const cl = r.clarity;
  const startsRate = ev.estimateStarts ? r.leads.formCount / ev.estimateStarts : 0;
  const engagementBody = tiles([
    tile('Engaged visits', pct(t.engagementRate), delta(t.engagementRate, p.engagementRate, { asPoints: true })),
    tile('Avg. visit length', dur(t.averageSessionDuration), delta(t.averageSessionDuration, p.averageSessionDuration)),
    tile('Estimate starts', n(ev.estimateStarts), ev.estimateStarts ? `<span style="color:${MUTED}">${pct(startsRate)} finished</span>` : ''),
  ]) + (cl ? `<div style="font:600 13px/1 ${SANS};color:${INK};margin:18px 0 2px;">How people used the pages <span style="font-weight:500;color:${MUTED};">(Microsoft Clarity${cl.daysCaptured < 7 ? `, ${cl.daysCaptured} of 7 days captured` : ''})</span></div>` +
    tiles([
      tile('Scrolled', `${Math.round(cl.scrollDepth)}%`, `<span style="color:${MUTED}">average page depth</span>`),
      tile('Active time', dur(cl.activeTime), `<span style="color:${MUTED}">per session</span>`),
      tile('Frustration', `${(cl.rageClickPct + cl.deadClickPct).toFixed(1)}%`, `<span style="color:${MUTED}">rage ${cl.rageClickPct.toFixed(1)}% · dead ${cl.deadClickPct.toFixed(1)}%</span>`,
        (cl.rageClickPct + cl.deadClickPct) >= 8 ? '#B4412F' : INK),
    ]) + `<p style="font:500 11px/1.5 ${SANS};color:${MUTED};margin:8px 0 0;">Rage clicks are repeated taps on one spot. Dead clicks are taps that do nothing. Both are signs something confused a visitor.</p>` : '');

  const notes = `<ul style="margin:0;padding:0 0 0 18px;font:500 14px/1.6 ${SANS};color:${INK};">${r.insights.map(i => `<li style="margin:0 0 8px;">${i}</li>`).join('')}</ul>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(c.name)}: weekly website report</title>
<link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@700&family=Archivo:wght@500;600&display=swap" rel="stylesheet">
<style>@media (max-width:480px){.tl{padding:3px!important}.tb{padding:10px 9px!important}.tv{font-size:22px!important}}</style>
</head><body style="margin:0;padding:0;background:${LIME};">
<div style="display:none;max-height:0;overflow:hidden;">${n(r.leads.total)} leads and ${n(t.sessions)} visits on ${esc(c.site)}, ${esc(r.week.label)}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${LIME};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FAF8F5;border-radius:14px;overflow:hidden;border:1px solid ${LINE};">
  ${reviewBanner}
  <tr><td style="padding:20px 28px;background:#fff;border-bottom:1px solid ${LINE};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="middle">
        <div style="font:700 20px/1 ${SLAB};color:${INK};letter-spacing:-.01em;">Capital City</div>
        <div style="font:600 9px/1 ${SANS};letter-spacing:.3em;color:${OXIDE};margin-top:4px;">DIGITAL</div>
      </td>
      <td valign="middle" align="right">${brand.clientLogoUrl ? `<img src="${esc(brand.clientLogoUrl)}" alt="${esc(c.name)}" height="52" style="display:block;height:52px;width:auto;border:0;">` : `<b style="font:700 16px ${SLAB};color:${navy}">${esc(c.name)}</b>`}</td>
    </tr></table>
  </td></tr>
  <tr><td style="background:${navy};padding:26px 28px 24px;">
    <div style="font:600 11px/1 ${SANS};letter-spacing:.2em;text-transform:uppercase;color:rgba(255,255,255,.75);">Weekly website report · ${esc(r.week.label)}</div>
    <div style="font:700 30px/1.2 ${SLAB};color:#fff;margin:10px 0 6px;">${n(r.leads.total)} lead${r.leads.total === 1 ? '' : 's'} from ${n(t.sessions)} visit${t.sessions === 1 ? '' : 's'}</div>
    <div style="font:500 14px/1.5 ${SANS};color:rgba(255,255,255,.85);">${esc(c.site)}, prepared for ${esc(c.contactFirstName || c.name)}</div>
  </td></tr>
  ${section('What we noticed', 'This week', notes)}
  ${section('Leads', 'Results', leadsBody)}
  ${section('Traffic', 'Visitors', trafficBody)}
  ${section('Engagement', 'Behavior', engagementBody)}
  <tr><td style="padding:26px 28px 28px;">
    <div style="border-top:1px solid ${LINE};padding-top:18px;font:500 13px/1.6 ${SANS};color:${INK};">
      Questions about any of this? Just reply to this email.<br>
      <b>Sol Osiatynski</b>, Capital City Digital · <a href="tel:+18173952079" style="color:${OXIDE};text-decoration:none;">817-395-2079</a> · <a href="https://capitalcitydigital.com/portal/" style="color:${OXIDE};">Client portal</a>
    </div>
    <div style="font:500 11px/1.5 ${SANS};color:${MUTED};margin-top:12px;">Weeks run Monday to Sunday, ${esc(c.timezone.replace('America/', '').replace('_', ' '))} time. Data from Google Analytics 4, Microsoft Clarity and your website's estimate form. Ad blockers hide some visitors from analytics, but the estimate-request count is exact.</div>
  </td></tr>
</table></td></tr></table></body></html>`;
}

export function subjectLine(r, mode) {
  const s = `${r.client.name}: ${r.leads.total} lead${r.leads.total === 1 ? '' : 's'}, ${n(r.ga.totals.sessions)} visits (${r.week.label})`;
  return mode === 'review' ? `[Review] ${s}` : s;
}
