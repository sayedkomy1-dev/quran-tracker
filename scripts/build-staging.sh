#!/usr/bin/env bash
# Build a staging copy of the tracker from the rc31 branch.
# Usage: ./build-staging.sh <STAGING_SUPABASE_URL> <STAGING_PUBLISHABLE_KEY> <OUT_DIR> [STAGING_SITE_URL]
# Refuses to build if the target looks like production. Never edits the repo working tree.
set -euo pipefail

URL="${1:-}"; KEY="${2:-}"; OUT="${3:-/tmp/staging-build}"; SITE="${4:-}"
PROD_REF='svtcntalwfmexthcnvqe'
PROD_KEY='sb_publishable_qYw8VdT1IXQ5WsdB2rhtEA_F6dSAN-j'
SRC="$(cd "$(dirname "$0")/.." && pwd)"

if [ -z "$URL" ] || [ -z "$KEY" ]; then
  echo "usage: $0 <STAGING_SUPABASE_URL> <STAGING_PUBLISHABLE_KEY> <OUT_DIR> [STAGING_SITE_URL]" >&2
  exit 2
fi
case "$URL" in
  *"$PROD_REF"*) echo "refusing: target URL is the production project" >&2; exit 3 ;;
  https://*.supabase.co) : ;;
  *) echo "refusing: staging URL must be https://<ref>.supabase.co" >&2; exit 3 ;;
esac
REF="$(printf '%s' "$URL" | sed -E 's#^https://([a-z0-9]+)\.supabase\.co/?$#\1#')"
if [ -z "$REF" ] || [ "$REF" = "$URL" ]; then
  echo "refusing: could not read the project ref out of $URL" >&2; exit 3
fi
case "$REF" in
  *"$PROD_REF"*) echo "refusing: staging project ref is production" >&2; exit 3 ;;
esac

rm -rf "$OUT"; mkdir -p "$OUT"
tar -C "$SRC" --exclude=.git --exclude=node_modules -cf - . | tar -C "$OUT" -xf -

# Drop everything that is not part of the running site (keeps the preview small and
# stops SQL/docs/tests from being served from a public URL).
for d in tests docs sql scripts archive review; do rm -rf "$OUT/$d"; done
find "$OUT" -maxdepth 1 -name '*.md' -delete

python3 - "$OUT" "$URL" "$KEY" "$REF" "$SITE" "$PROD_REF" "$PROD_KEY" <<'PY'
import os, sys, re
out, url, key, ref, site, prod_ref, prod_key = sys.argv[1:8]
changed = {}
for root, dirs, files in os.walk(out):
    dirs[:] = [d for d in dirs if d != '.git']
    for name in files:
        if not name.endswith(('.js', '.html', '.json', '.webmanifest')):
            continue
        path = os.path.join(root, name)
        try:
            src = open(path, encoding='utf-8').read()
        except UnicodeDecodeError:
            continue
        new = src
        if prod_ref in new:
            new = new.replace('https://%s.supabase.co' % prod_ref, url)
            new = re.sub(r"PROJECT_REF\s*=\s*'%s'" % prod_ref, "PROJECT_REF='%s'" % ref, new)
        if prod_key in new:
            new = new.replace(prod_key, key)
        if site:
            new = new.replace("siteUrl:'https://welivequran.online/'", "siteUrl:'%s'" % site)
        if new != src:
            open(path, 'w', encoding='utf-8').write(new)
            changed[os.path.relpath(path, out)] = True
print('rewritten for staging:', ', '.join(sorted(changed)) or '(none)')
PY

# A visible marker so nobody mistakes this copy for production.
# Static block, not fixed: it must never cover a page control.
python3 - "$OUT" <<'PY'
import sys, os
out = sys.argv[1]
banner = ('<div id="stagingBanner" dir="rtl" style="position:relative;background:#8a1c1c;color:#fff;'
          'font:700 13px/1.6 system-ui;text-align:center;padding:6px 10px">'
          'نسخة تجريبية — ليست الموقع الرسمي</div>')
pages = ['index.html', 'guardian-portal.html', 'maqraa.html', 'guest-practice.html', 'academy-portals.html']
for name in pages:
    p = os.path.join(out, name)
    if not os.path.exists(p):
        print('banner: skipped missing', name); continue
    src = open(p, encoding='utf-8').read()
    if 'stagingBanner' in src:
        print('banner: already in', name); continue
    if '<body' not in src:
        print('banner: no <body> in', name); continue
    src = src.replace('<body', '<body data-staging="1"', 1)
    src = src.replace('</body>', banner + '</body>', 1)
    open(p, 'w', encoding='utf-8').write(src)
    print('banner added to', name)
PY

# Staging-only demo entry: opens the teacher app as a demo teacher and seeds two
# sample students, so the preview is usable without a Supabase account. This file
# and its script tag exist only in the staging build.
cat > "$OUT/js/features/staging-demo-boot.js" <<'DEMOJS'
/* STAGING ONLY — demo entry for the preview copy. Not part of the shipped app. */
(function(){
  'use strict';
  var OWNER='demo-teacher-staging';
  var TRUST='wlq.auth.trusted.v1';
  var SETTINGS={"name":"","circle":"أكاديمية الإمام لتحفيظ القرآن الكريم","theme":"light","fontSize":"md","notifEnabled":false,"waTemplate":"","schemaVersion":12,"v10":{"homeSections":{"primary":true,"stats":true,"actions":true,"students":false},"sessionPanels":{"stop":false,"review":false},"layout1052":true,"layout1053":true,"layout1059":true},"facebookUrl":"https://www.facebook.com/AlImamEdu","themePalette":"A","contentAssignments":{},"accountOwner":{"userId":"demo-teacher-staging","email":"demo@staging.welivequran","source":"account","claimedAt":"2026-12-09T11:09:42.204Z"},"weeklyGoals":{"newAyat":40,"reviews":6,"sessions":8,"attendance":8},"quranReciter":"Husary_128kbps","security":{"lockEnabled":false,"pinHash":"","credentialId":""},"sync":{"mode":"account","passphrase":"","auto":false,"lastPush":"","lastPull":"","deviceId":"device-d061637a-bf6a-48fa-a257-1e11efc6769c","serverRevision":0,"safeSyncVersion":2,"lastLocalSaveAt":"2026-12-09T11:09:42.980Z","rc30AutoConfigured":true},"syncTombstones":{"students":{},"sessions":{},"tasks":{}},"v9":{"mode":"guided","reduceMotion":false,"onboardingDone":true,"textPackStatus":"","quranSpeed":1,"quranRepeat":1,"tutorDelay":0,"mushafView":"single","mushafBookmarks":[],"layoutVersion":2},"quranEngine":{"playMode":"range","ayahRepeat":1,"rangeRepeat":1,"tutorPauseSec":0,"speed":1}};
  var STUDENTS=[
    {id:'st-demo-1',name:'أحمد محمد',level:'مبتدئ',group:'الفاتحة',parent:'ولي أمر أحمد',scheduleDays:[0,2,4],scheduleTime:'17:00',sessionDuration:30},
    {id:'st-demo-2',name:'مريم علي',level:'متوسط',group:'البقرة',parent:'ولي أمر مريم',scheduleDays:[1,3],scheduleTime:'18:30',sessionDuration:30}
  ];
  function seedSnapshot(){
    try{
      var rec=null;
      try{rec=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){rec=null;}
      var snap=(rec&&rec.snapshot)?rec.snapshot:null;
      if(snap&&Array.isArray(snap.students)&&snap.students.length)return;
      var settings=(snap&&snap.settings)?snap.settings:JSON.parse(JSON.stringify(SETTINGS));
      settings.v9=settings.v9||{};settings.v9.onboardingDone=true;
      settings.sync=settings.sync||{};settings.sync.auto=false;
      var now=new Date().toISOString();
      if(settings.accountOwner)settings.accountOwner.claimedAt=now;
      var students=STUDENTS.map(function(s){
        var o={createdAt:now,updatedAt:now,studentStatus:'active'};
        for(var k in s)o[k]=s[k];
        return o;
      });
      localStorage.setItem(KEY,JSON.stringify({format:2,userId:OWNER,stamp:Date.now(),
        snapshot:{students:students,sessions:[],tasks:[],settings:settings}}));
      localStorage.setItem('qt_st',JSON.stringify(students));
    }catch(e){}
  }
  function seedTrust(){
    try{
      var cur=null;
      try{cur=JSON.parse(localStorage.getItem(TRUST)||'null');}catch(e){cur=null;}
      if(cur&&cur.userId)return;
      localStorage.setItem(TRUST,JSON.stringify({
        userId:OWNER,email:'demo@staging.welivequran',
        displayName:'محفظ تجريبي',role:'teacher',status:'active',
        verifiedAt:new Date().toISOString()
      }));
    }catch(e){}
  }
  seedTrust();
})();
DEMOJS

python3 - "$OUT/index.html" <<'PY'
import sys
p = sys.argv[1]
src = open(p, encoding='utf-8').read()
tag = '<script src="js/features/staging-demo-boot.js?v=staging-rc1"></script>'
if 'staging-demo-boot' not in src:
    src = src.replace('</body>', tag + '</body>', 1)
    open(p, 'w', encoding='utf-8').write(src)
    print('demo boot injected')
else:
    print('demo boot already present')
PY

# Hard gate: nothing in the uploaded tree may name the production project or its key.
LEFTOVER="$(grep -rIl -e "$PROD_REF" -e "$PROD_KEY" "$OUT" 2>/dev/null | head -5 || true)"
if [ -n "$LEFTOVER" ]; then
  echo "refusing: production project ref still present in:" >&2; echo "$LEFTOVER" >&2; exit 4
fi
echo "built $OUT"
echo "deploy: wrangler pages deploy $OUT --project-name <project> --branch main"
