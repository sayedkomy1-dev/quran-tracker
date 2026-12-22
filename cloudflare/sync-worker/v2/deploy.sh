#!/bin/bash
# نشر النسخة ٢ من سيرفر المزامنة — يحتاج CF_TOKEN + CF_ACC + DB_ID في البيئة
set -euo pipefail
: "${CF_TOKEN:?}"; : "${CF_ACC:?}"; : "${DB_ID:?}"
API="https://api.cloudflare.com/client/v4/accounts/$CF_ACC"
q(){ curl -sS -X POST -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
      --data "$(python3 -c 'import json,sys;print(json.dumps({"sql":sys.argv[1]}))' "$1")" \
      "$API/d1/database/$DB_ID/query"; }

echo "== 1) تصدير البيانات الحالية =="
mkdir -p /tmp/sw/backup
for t in users items changes challenges challenge_members challenge_days rate; do
  q "select * from $t limit 5000" | python3 -c "
import sys,json
d=json.load(sys.stdin); r=(d.get('result') or [{}])[0]
print(json.dumps(r.get('results') or [], ensure_ascii=False))" > "/tmp/sw/backup/$t.json" || echo "[]" > "/tmp/sw/backup/$t.json"
  echo "  $t: $(wc -c < /tmp/sw/backup/$t.json) bytes"
done
python3 - <<'PY'
import json
u=json.load(open('/tmp/sw/backup/users.json'))
print('  عدد المستخدمين:',len(u))
print('  كلهم اختبار؟', 'نعم' if len(u)<=10 else 'لأ — راجع!')
PY

echo "== 2) مسح الجداول القديمة =="
for t in changes items users challenges challenge_members challenge_days rate counter; do
  q "drop table if exists $t" >/dev/null && echo "  dropped $t"
done

echo "== 3) تطبيق schema v2 =="
python3 - <<'PY' > /tmp/sw/schema_payload.json
import json
print(json.dumps({'sql':open('/tmp/sw/schema.sql',encoding='utf-8').read()}))
PY
curl -sS -X POST -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
  --data @/tmp/sw/schema_payload.json "$API/d1/database/$DB_ID/query" | python3 -c "
import sys,json;d=json.load(sys.stdin);print('  success:',d.get('success'),'errors:',d.get('errors'))"
q "select name from sqlite_master where type='table' order by name" | python3 -c "
import sys,json;d=json.load(sys.stdin);r=(d.get('result') or [{}])[0]
print('  tables:',[x['name'] for x in (r.get('results') or [])])"

echo "== 4) رفع الوركر =="
python3 - <<'PY'
import json
sec=json.load(open('/tmp/sw/secrets.json'))
meta={"main_module":"worker.js","compatibility_date":"2026-12-01","bindings":[
 {"type":"d1","name":"DB","id":__import__('os').environ['DB_ID']},
 {"type":"plain_text","name":"ALLOWED_ORIGINS","text":"https://welivequran.online,https://sayedkomy1-dev.github.io"},
 {"type":"plain_text","name":"ADMIN_PATH","text":sec['admin_path']},
 {"type":"secret_text","name":"ADMIN_KEY","text":sec['admin_key_sha256']}]}
open('/tmp/sw/meta.json','w').write(json.dumps(meta))
PY
curl -sS -X PUT -H "Authorization: Bearer $CF_TOKEN" \
  -F "metadata=@/tmp/sw/meta.json;type=application/json" \
  -F "worker.js=@/tmp/sw/worker.js;type=application/javascript+module" \
  "$API/workers/scripts/mushaf-sync" | python3 -c "
import sys,json;d=json.load(sys.stdin);print('  upload:',d.get('success'),d.get('errors'))"
curl -sS -X POST -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
  --data '{"enabled":true}' "$API/workers/scripts/mushaf-sync/subdomain" >/dev/null && echo "  workers.dev enabled"
echo "تم."
