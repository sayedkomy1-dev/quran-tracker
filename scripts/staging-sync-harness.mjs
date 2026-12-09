#!/usr/bin/env node
/**
 * Staging-only sync harness for quran-tracker.
 *
 * It talks to a Supabase project over plain HTTP (no CDN, no browser) so the sync
 * contract can be exercised before anything reaches production. It refuses to run
 * against the production project, prints no secrets, and writes nothing except the
 * calls it is asked to make.
 *
 * Required environment:
 *   STAGING_SUPABASE_URL        https://<ref>.supabase.co
 *   STAGING_PUBLISHABLE_KEY     the staging project's publishable (anon) key
 * One way to authenticate:
 *   TEST_TEACHER_EMAIL / TEST_TEACHER_PASSWORD   or   TEST_ACCESS_TOKEN
 *
 * Usage: node scripts/staging-sync-harness.mjs [--probe rpc_name ...]
 */
const PROD_REF = 'svtcntalwfmexthcnvqe';

function stop(message) {
  console.error(message);
  process.exit(1);
}

const url = String(process.env.STAGING_SUPABASE_URL || '').replace(/\/+$/, '');
const key = String(process.env.STAGING_PUBLISHABLE_KEY || '');
const email = String(process.env.TEST_TEACHER_EMAIL || '');
const password = String(process.env.TEST_TEACHER_PASSWORD || '');
const presetToken = String(process.env.TEST_ACCESS_TOKEN || '');

if (!url || !key) stop('set STAGING_SUPABASE_URL and STAGING_PUBLISHABLE_KEY');
if (url.includes(PROD_REF)) stop('refusing to run: that URL is the production project');
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)) stop('STAGING_SUPABASE_URL must look like https://<ref>.supabase.co');
if (!presetToken && (!email || !password)) stop('set TEST_TEACHER_EMAIL and TEST_TEACHER_PASSWORD, or TEST_ACCESS_TOKEN');

async function json(res) {
  let body = null;
  try { body = await res.json(); } catch (_) {}
  return { status: res.status, body };
}

async function signIn() {
  if (presetToken) return { access_token: presetToken, user: null };
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify({ email, password })
  });
  const { status, body } = await json(res);
  if (status !== 200 || !body?.access_token) stop(`sign-in failed: HTTP ${status} ${body?.error_description || body?.msg || body?.error || ''}`.trim());
  return body;
}

async function rpc(name, args, token) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${token}` },
    body: JSON.stringify(args || {})
  });
  return json(res);
}

const probes = [];
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i] === '--probe' && process.argv[i + 1]) probes.push(process.argv[++i]);
}

const session = await signIn();
const token = session.access_token;
const who = session.user || {};
const summary = {
  project: url.replace(/^https:\/\//, ''),
  signed_in_as: who.id ? `${String(who.id).slice(0, 8)}…` : 'preset token',
  role_claim: who.role || null,
  checks: []
};

const revision = await rpc('account_sync_revision_v1', {}, token);
summary.checks.push({ rpc: 'account_sync_revision_v1', status: revision.status, value: revision.body ?? null });

for (const name of probes) {
  const out = await rpc(name, {}, token);
  summary.checks.push({ rpc: name, status: out.status, value: out.status === 200 ? out.body ?? null : (out.body?.message || out.body?.error || 'error') });
}

console.log(JSON.stringify(summary, null, 2));
