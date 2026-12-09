'use strict';
/**
 * The staging harness is the only thing allowed to talk to a test project, so it
 * must refuse the production project and must never print the credentials it uses.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = fs.readFileSync('scripts/staging-sync-harness.mjs', 'utf8');

assert.match(src, /const PROD_REF = 'svtcntalwfmexthcnvqe'/, 'the production ref is named in one place');
assert.match(src, /if \(url\.includes\(PROD_REF\)\) stop\(/, 'a production URL is refused before any request');
assert.match(src, /if \(!url \|\| !key\) stop\(/, 'missing staging config is refused, not guessed');
assert.doesNotMatch(src, /console\.log\((?:password|key|token)\b/, 'credentials are never printed');
assert.match(src, /summary/, 'the run prints a summary object');

// Run it with the production URL and no network access needed: it must exit non-zero
// before making a request.
const { spawnSync } = require('node:child_process');
const run = spawnSync(process.execPath, ['scripts/staging-sync-harness.mjs'], {
  env: { ...process.env, STAGING_SUPABASE_URL: 'https://svtcntalwfmexthcnvqe.supabase.co', STAGING_PUBLISHABLE_KEY: 'x', TEST_ACCESS_TOKEN: 'x' },
  encoding: 'utf8'
});
assert.notEqual(run.status, 0, 'the harness must refuse the production project');
assert.match(String(run.stderr), /refusing to run/, 'and say why');
assert.doesNotMatch(String(run.stdout), /svtcntalwfmexthcnvqe/, 'nothing is printed about the refused target');

console.log('staging harness guard: ok');
