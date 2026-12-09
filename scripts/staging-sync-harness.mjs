#!/usr/bin/env node
/**
 * Staging-only sync harness for quran-tracker.
 *
 * Talks to a Supabase project over plain HTTP (no CDN, no browser) so the sync
 * contract can be exercised before anything reaches production. It refuses the
 * production project, prints no key material, and writes only when --roundtrip
 * is passed.
 *
 * Required environment:
 *   STAGING_SUPABASE_URL        https://<ref>.supabase.co
 *   STAGING_PUBLISHABLE_KEY     the staging project's publishable (anon) key
 * One way to authenticate:
 *   TEST_TEACHER_EMAIL / TEST_TEACHER_PASSWORD   or   TEST_ACCESS_TOKEN
 *
 * Usage:
 *   node scripts/staging-sync-harness.mjs [--probe rpc_name ...] [--roundtrip]
 *
 * --roundtrip pulls the account snapshot with the bootstrapped key, adds one
 * clearly-marked test session, pushes it back with the expected revision, pulls
 * again and checks it arrived. It is the only mode that writes, and it prints the
 * marker id so the run can be audited.
 */
import { createHash, webcrypto as wc } from 'node:crypto';

const PROD_REF = 'svtcntalwfmexthcnvqe';
const subtle = globalThis.crypto?.subtle || wc.subtle;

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

const probes = [];
let roundtrip = false;
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i] === '--probe' && process.argv[i + 1]) probes.push(process.argv[++i]);
  else if (process.argv[i] === '--roundtrip') roundtrip = true;
}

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

// Never print a value that could be a key or a payload: report its shape instead.
function describe(value) {
  if (typeof value === 'string') {
    const digest = createHash('sha256').update(value).digest('hex').slice(0, 8);
    return { type: 'string', length: value.length, sha256_8: digest };
  }
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return { type: typeof value, value };
  if (Array.isArray(value)) return { type: 'array', length: value.length };
  if (value && typeof value === 'object') return { type: 'object', keys: Object.keys(value).sort() };
  return { type: typeof value };
}

// The same envelope the app uses: PBKDF2(SHA-256, 200000) -> AES-GCM-256, v2 blob.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const toB64 = (u8) => Buffer.from(u8).toString('base64');
const fromB64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));

async function deriveSyncKey(pass, salt) {
  const material = await subtle.importKey('raw', encoder.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptSyncPayload(obj, pass) {
  const salt = wc.getRandomValues(new Uint8Array(16));
  const iv = wc.getRandomValues(new Uint8Array(12));
  const derived = await deriveSyncKey(pass, salt);
  const cipher = await subtle.encrypt({ name: 'AES-GCM', iv }, derived, encoder.encode(JSON.stringify(obj)));
  return JSON.stringify({ v: 2, s: toB64(salt), i: toB64(iv), d: toB64(new Uint8Array(cipher)) });
}
async function decryptSyncPayload(blob, pass) {
  const parsed = JSON.parse(blob);
  const derived = await deriveSyncKey(pass, fromB64(parsed.s));
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv: fromB64(parsed.i) }, derived, fromB64(parsed.d));
  return JSON.parse(decoder.decode(plain));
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
summary.checks.push({ rpc: 'account_sync_revision_v1', status: revision.status, value: revision.status === 200 ? revision.body ?? null : describe(revision.body) });

for (const name of probes) {
  const out = await rpc(name, {}, token);
  summary.checks.push({
    rpc: name,
    status: out.status,
    value: out.status === 200 ? describe(out.body) : (out.body?.message || out.body?.error || 'error')
  });
}

if (roundtrip) {
  const boot = await rpc('app_sync_key_bootstrap_v1', {}, token);
  if (boot.status !== 200 || typeof boot.body !== 'string') stop(`bootstrap failed: HTTP ${boot.status} ${JSON.stringify(boot.body).slice(0, 160)}`);
  const syncKey = boot.body;

  const pulled = await rpc('account_sync_pull_v2', {}, token);
  const row = Array.isArray(pulled.body) ? pulled.body[0] : pulled.body;
  if (!row?.payload) stop('no snapshot to roundtrip: the account has never pushed');

  const revisionBefore = Number(row.revision);
  const snapshot = await decryptSyncPayload(row.payload, syncKey);
  const sessionsBefore = (snapshot.sessions || []).length;
  const marker = `ses-harness-${createHash('sha256').update(`${Date.now()}-${Math.random()}`).digest('hex').slice(0, 10)}`;
  snapshot.sessions = snapshot.sessions || [];
  snapshot.sessions.push({
    id: marker,
    studentId: (snapshot.students || [])[0]?.id || 's-none',
    date: '2026-12-09T00:00:00.000Z',
    sessionDate: '2026-12-09',
    status: 'حضر',
    notes: 'staging harness roundtrip',
    updatedAt: new Date().toISOString(),
    updatedByDevice: 'device-harness',
    source: 'harness'
  });
  snapshot.updatedAt = new Date().toISOString();

  const envelope = await encryptSyncPayload(snapshot, syncKey);
  const cipherLeaksMarker = envelope.includes(marker);
  const pushed = await rpc('account_sync_push_v2', { p_payload: envelope, p_expected_revision: revisionBefore }, token);
  const repulled = await rpc('account_sync_pull_v2', {}, token);
  const rowAfter = Array.isArray(repulled.body) ? repulled.body[0] : repulled.body;
  const snapshotAfter = await decryptSyncPayload(rowAfter.payload, syncKey);
  const wrongKeyFails = await decryptSyncPayload(rowAfter.payload, 'wrong-key-xxxxxxxx').then(() => false, () => true);

  summary.roundtrip = {
    marker,
    key_length: syncKey.length,
    envelope_version: JSON.parse(envelope).v,
    sessions_before: sessionsBefore,
    sessions_after: (snapshotAfter.sessions || []).length,
    marker_present_after: (snapshotAfter.sessions || []).some((s) => s.id === marker),
    ciphertext_contains_marker: cipherLeaksMarker,
    push: { status: pushed.status, ok: pushed.body?.ok === true, revision: pushed.body?.revision ?? null },
    revision_before: revisionBefore,
    revision_after: Number(rowAfter.revision),
    decrypt_with_wrong_key_fails: wrongKeyFails
  };
}

console.log(JSON.stringify(summary, null, 2));
