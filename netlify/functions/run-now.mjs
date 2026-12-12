// Manual trigger for testing: /.netlify/functions/run-now?key=ADMIN_KEY&job=report|clarity
// (Scheduled functions can't be called by URL in production, so this wraps them.)
import weekly from './weekly-report.mjs';
import clarity from './clarity-snapshot.mjs';

export default async (req) => {
  const u = new URL(req.url);
  if (!process.env.ADMIN_KEY || u.searchParams.get('key') !== process.env.ADMIN_KEY) return new Response('Forbidden', { status: 403 });
  return u.searchParams.get('job') === 'clarity' ? clarity() : weekly();
};
