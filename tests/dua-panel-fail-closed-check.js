// فحص إغلاق لوحة دعاء الإمام: مفيش مسار افتراضي معروف، ولو المتغيّر مش متظبط اللوحة ما تفتحش
const worker = (await import('../cloudflare/dua-worker/src/worker.js')).default;

let pass = 0;
const ok = (name, cond) => { if (!cond) { console.error('FAIL', name); process.exitCode = 1; } else { pass++; console.log('ok  ', name); } };

const call = async (path, env) => {
  const req = new Request('https://dua.example' + path, { method: 'GET' });
  const res = await worker.fetch(req, env);
  return { status: res.status, type: res.headers.get('content-type') || '' };
};

// ١) بدون ADMIN_PATH: كل مسارات اللوحة المحتملة لازم 404
const noVar = { ALLOWED_ORIGINS: 'https://welivequran.online' };
for (const p of ['/panel', '/panel/', '/admin', '/']) {
  const r = await call(p, noVar);
  ok('بدون المتغيّر: ' + p + ' مش لوحة', !(r.status === 200 && r.type.includes('text/html')));
}
ok('بدون المتغيّر: /panel = 404', (await call('/panel', noVar)).status === 404);

// ٢) متغيّر فاضي أو مسافات: نفس السلوك
for (const v of ['', '   ']) {
  const env = { ...noVar, ADMIN_PATH: v };
  ok('متغيّر فاضي ("' + v + '"): /panel = 404', (await call('/panel', env)).status === 404);
}

// ٣) متغيّر متظبط: المسار السري بيفتح، والافتراضي لأ
const env2 = { ...noVar, ADMIN_PATH: '/ops-test-xyz' };
const secret = await call('/ops-test-xyz', env2);
ok('متغيّر متظبط: المسار السري 200', secret.status === 200);
ok('متغيّر متظبط: المسار السري HTML', secret.type.includes('text/html'));
ok('متغيّر متظبط: /panel لسه 404', (await call('/panel', env2)).status === 404);
ok('متغيّر متظبط: /ops-test-xyz/ 200', (await call('/ops-test-xyz/', env2)).status === 200);

// ٤) الملف مافيهوش مسار افتراضي مكتوب
const fs = await import('node:fs');
const src = fs.readFileSync(new URL('../cloudflare/dua-worker/src/worker.js', import.meta.url), 'utf8');
ok('مفيش fallback لـ/panel في الكود', !/env\.ADMIN_PATH\s*\|\|/.test(src));
ok('فيه شرط fail closed', /panelPath\s*&&/.test(src));

console.log('\nعدد الفحوص الناجحة:', pass);
