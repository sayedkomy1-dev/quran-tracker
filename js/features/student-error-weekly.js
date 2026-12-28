'use strict';
/* أهم ٣ أخطاء في الأسبوع — من نفس سجل أخطاء الحصص (لا جدول جديد ولا نسخة ثانية).
   يقرأ sessions[].recitationErrors عبر نافذة سبعة أيام، ويجمع بنفس مفتاح
   محرك المتابعة (ImamErrorFollowup.errorKey) حتى تبقى الأرقام متطابقة.
   المخرجات: قائمة قصيرة للولي + نص رسالة واتساب واحدة. طبقة قراءة فقط. */
(function studentErrorWeekly(root, factory){
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ImamStudentErrorWeekly = api;
})(typeof globalThis === 'object' ? globalThis : null, function (root) {
  const DAY = 86400000;
  const TYPES_AR = {memory: 'نسيان', pronunciation: 'نطق', tajweed: 'تجويد', custom: 'أخرى'};
  const AR='٠١٢٣٤٥٦٧٨٩';
  const ar=v=>String(v).replace(/[0-9]/g,d=>AR[Number(d)]);
  const clean = v => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 120);
  const esc = v => clean(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const dayKey = s => /^\d{4}-\d\d-\d\d$/.test(String(s || '')) ? String(s) : '';

  function sessionDay(s) {
    return dayKey(s?.sessionDate) || dayKey(String(s?.date || '').slice(0, 10));
  }
  function within(session, refDay, days) {
    const d = sessionDay(session);
    if (!d || !refDay) return false;
    const t = Date.parse(d + 'T00:00:00Z');
    const r = Date.parse(refDay + 'T00:00:00Z');
    if (!Number.isFinite(t) || !Number.isFinite(r)) return false;
    return t <= r && r - t < days * DAY;
  }
  function whereOf(e) {
    if (e?.source !== 'quran-word') return clean(e?.note || '');
    return [
      e.surah ? 'سورة ' + clean(e.surah) : '',
      e.ayah ? 'آية ' + clean(e.ayah) : '',
      e.word ? '«' + clean(e.word) + '»' : ''
    ].filter(Boolean).join(' · ');
  }
  /* أهم ٣: الأكثر تكرارًا خلال الأسبوع، ثم الأحدث. */
  function top(sessions, studentId, refDay, days = 7, limit = 3) {
    const items = Array.isArray(sessions) ? sessions : [];
    const ref = dayKey(refDay) || new Date().toISOString().slice(0, 10);
    const keyOf = root?.ImamErrorFollowup?.errorKey;
    const map = new Map();
    for (const s of items) {
      if (!s || String(s.studentId) !== String(studentId)) continue;
      if (s.status && s.status !== 'حضر') continue;
      if (!within(s, ref, days)) continue;
      for (const e of (Array.isArray(s.recitationErrors) ? s.recitationErrors : [])) {
        const type = clean(e?.type);
        if (!type) continue;
        const key = typeof keyOf === 'function' ? keyOf(e) : type + '|' + whereOf(e);
        if (!key) continue;
        const row = map.get(key) || {key, type, group: clean(e?.group) || 'custom', where: whereOf(e), count: 0, last: ''};
        row.count++;
        const d = sessionDay(s);
        if (d && d > row.last) { row.last = d; row.where = whereOf(e) || row.where; }
        map.set(key, row);
      }
    }
    return [...map.values()]
      .sort((a, b) => b.count - a.count || String(b.last).localeCompare(String(a.last)))
      .slice(0, Math.max(1, limit));
  }
  /* رسالة واتساب واحدة قصيرة للولي. */
  function whatsappText(studentName, rows) {
    const name = clean(studentName) || 'الطالب';
    if (!Array.isArray(rows) || !rows.length) {
      return `متابعة ${name}: ما فيش أخطاء متكررة هذا الأسبوع — ما شاء الله. نكمل على نفس الوتيرة.`;
    }
    const lines = rows.map((r, i) => `${i + 1}) ${r.type}${r.where ? ' — ' + r.where : ''}${r.count > 1 ? ' (تكرر ' + ar(r.count) + ' مرات)' : ''}`);
    return `متابعة ${name} — أهم ما نراجعه هذا الأسبوع:\n${lines.join('\n')}\nبنراجعها قبل الحصة الجاية، ولو تحب نبعتهالك في مكالمة قصيرة قول لنا.`;
  }
  /* عرض داخل شاشة المحفظ/ملف الطالب إن وُجد العنصر. */
  function paint(hostId, studentName, rows) {
    const doc = root?.document;
    const host = doc ? doc.getElementById(hostId || 'ia27WeeklyErrors') : null;
    if (!host) return false;
    if (!Array.isArray(rows) || !rows.length) {
      host.innerHTML = '<div class="ia27-weekly-empty">لا توجد أخطاء متكررة هذا الأسبوع.</div>';
      return true;
    }
    host.innerHTML = '<div class="ia27-weekly"><b>أهم ' + rows.length + ' أخطاء هذا الأسبوع</b><ol>' +
      rows.map(r => '<li><strong>' + esc(r.type) + '</strong><small>' + esc(r.where || 'موضع غير محدد') +
        (r.count > 1 ? ' · تكرر ' + ar(r.count) : '') + '</small></li>').join('') +
      '</ol><button type="button" class="ia27-weekly-copy">نسخ رسالة واتساب للولي</button></div>';
    const btn = host.querySelector('.ia27-weekly-copy');
    if (btn) btn.addEventListener('click', () => {
      const text = whatsappText(studentName, rows);
      try { root.navigator.clipboard.writeText(text); btn.textContent = 'تم النسخ'; } catch (_) {
        const ta = doc.createElement('textarea'); ta.value = text; doc.body.appendChild(ta); ta.select();
        try { doc.execCommand('copy'); btn.textContent = 'تم النسخ'; } catch (_) {}
        ta.remove();
      }
    });
    return true;
  }

  return {top, whatsappText, paint, TYPES_AR};
});
