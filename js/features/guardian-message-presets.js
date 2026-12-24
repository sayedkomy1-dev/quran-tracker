/* We Live Quran — guardian message presets (content module)
 *
 * Additive data module. Nothing imports it yet; wiring belongs to the portal work.
 * Approved by Sayed on 9 Dec 2026, 16:21 EET, on condition that the sender picks a
 * message and can edit the body before sending. The defaults below are the approved
 * wording and must stay clean: no clinical term, no condition name, no diagnosis.
 *
 * Rules that come with this data:
 *  - The composer stays the single send path. These are presets in its existing
 *    dropdown, not a new screen.
 *  - whenToSend is shown above the preset, verbatim.
 *  - A token whose value is empty hides its whole line. Never send a raw {{ }} and
 *    never block a send because a field is empty.
 *  - teacherNotes are for the teacher's own screen only. They never enter the
 *    guardian list and are never sent to a parent.
 */
(function (g) {
  'use strict';

  /* Tokens this content needs.
   * exists  — already filled by personalizeBroadcast() in app.js
   * session — filled only by the session-report template path (buildWAMsg), so the
   *           composer has to gain it before these presets can use it
   * new     — not filled anywhere yet
   */
  const TOKENS = Object.freeze({
    '{{اسم_الطالب}}': { source: 'exists', from: 'student.name' },
    '{{رابط_البوابة}}': {
      source: 'portal-link',
      from: 'guardianUrl(phone) — رابط بوابة ولي الأمر الخاص بهذا الطالب، قراءة فقط وقابل للإلغاء',
      note: 'رابط واحد لكل ولي أمر ويغطي كل أبنائه. لو الرابط مش جاهز، السطر كله بيتشال من الرسالة.',
      fallback: ''
    },
    '{{اسم_الأكاديمية}}': { source: 'exists', from: 'settings.circle || ACADEMY_NAME' },
    '{{اسم_المحفظ}}': { source: 'exists', from: 'settings.name' },
    '{{الحفظ_الجديد_نص}}': {
      source: 'session',
      from: 'fmtSection(session.new) of the latest present session, e.g. «سورة لقمان (١٢–١٩)»',
      note: 'Do not use {{الحفظ_الجديد}}: that one expands to a whole labelled line, not a section name.',
      fallback: 'مقدار جديد'
    },
    '{{موضع_الخطأ}}': {
      source: 'new',
      from: 'the letter marked in the lesson (recitationErrors charText), else the custom error text, e.g. «تفخيم الراء»',
      note: 'Sits on its own line; the line is dropped when the lesson carries no marked error.'
    }
  });

  const TEMPLATES = [
    {
      id: 'slow-retention',
      whenToSend: 'بعد حصة ظهر فيها أن الحفظ الجديد لم يثبت',
      needs: ['{{اسم_الطالب}}', '{{الحفظ_الجديد_نص}}'],
      body:
        'السلام عليكم ورحمة الله وبركاته 🌿\n\n' +
        'ولي أمر الطالب {{اسم_الطالب}}،\n\n' +
        'ابنكم حفظ اليوم في {{الحفظ_الجديد_نص}}، ويحتاج تثبيتًا أكثر من زيادة جديدة. نبدأ هذا الأسبوع بخطة هادئة: مقدار قليل متقن أنفع من كثير يتفلت.\n\n' +
        'توجيه لكم في البيت:\n' +
        '• شغّلوا تلاوة الشيخ قبل النوم عشر دقائق، والطفل يسمع فقط.\n' +
        '• قبل الحصة يقرأ الآيات القديمة مرة واحدة بصوت مسموع.\n' +
        '• لا تطلبوا منه زيادة في يوم الحفظ الجديد، أثبتوا القديم.\n\n' +
        'جزاكم الله خيرًا، ونحن معكم خطوة بخطوة.\n\n' +
        'أكاديمية الإمام'
    },
    {
      id: 'high-energy',
      whenToSend: 'بعد حصة طالب كثير الحركة أو قصير التركيز',
      needs: ['{{اسم_الطالب}}'],
      body:
        'السلام عليكم ورحمة الله وبركاته 🌿\n\n' +
        'ولي أمر الطالب {{اسم_الطالب}}،\n\n' +
        'ابنكم نشيط ومتحرك، وهذا في نفسه خير، لكن الحصة الطويلة تُتعب تركيزه. قسّمنا له التسميع إلى فقرات قصيرة، خمس دقائق لكل فقرة، بينها تلقين بالنغمة ومسابقة سريعة.\n\n' +
        'توجيه لكم في البيت:\n' +
        '• ورد المراجعة في البيت على ثلاث مرات قصيرة، لا مرة طويلة.\n' +
        '• اجعلوه يقود التسميع لكم؛ أن يُسمعكم ما حفظ يثبّته أكثر.\n' +
        '• لا تعاتبوه على الحركة، بل اسألوه: أرني أين توقفت؟\n\n' +
        'جزاكم الله خيرًا على صبركم ومتابعتكم.\n\n' +
        'أكاديمية الإمام'
    },
    {
      id: 'reading-foundation',
      whenToSend: 'تُرسل عند بداية خطة تأسيس في القراءة',
      needs: ['{{اسم_الطالب}}'],
      body:
        'السلام عليكم ورحمة الله وبركاته 🌿\n\n' +
        'ولي أمر الطالب {{اسم_الطالب}}،\n\n' +
        'ابنكم يحتاج تأسيسًا في القراءة قبل الزيادة في الحفظ: الحركات القصيرة، ثم المدود، ثم السكون والشدة. بدأنا معه هذا الأسبوع، والتقدم فيه بإذن الله سريع إذا تكرر في البيت.\n\n' +
        'توجيه لكم في البيت:\n' +
        '• ثلاث دقائق يوميًا: يقرأ الكلمة مقطّعة ثم يصلها (كَـ تَـ بَ ← كَتَبَ).\n' +
        '• لا تقرأوا له عند أول خطأ، انتظروا حتى يحاول.\n' +
        '• اكتبوا لنا ما يتعثر فيه، نراجعه معه في الحصة.\n\n' +
        'بارك الله فيكم، ووفق ابنكم لما يحب ويرضى.\n\n' +
        'أكاديمية الإمام'
    },
    {
      id: 'letter-swap',
      whenToSend: 'تُرسل بعد حصة تكرر فيها تبديل حرف بحرف',
      needs: ['{{اسم_الطالب}}', '{{موضع_الخطأ}}'],
      body:
        'السلام عليكم ورحمة الله وبركاته 🌿\n\n' +
        'ولي أمر الطالب {{اسم_الطالب}}،\n\n' +
        'نركز هذا الأسبوع مع ابنكم على نطق الحروف: يبدّل حرفًا بحرف قريب منه عند القراءة. الطريق عندنا تلقين مشافه بطيء مع النظر إلى مخرج الحرف، وتكرار قليل متقن.\n\n' +
        'الموضع الذي نعمل عليه: {{موضع_الخطأ}}.\n\n' +
        'توجيه لكم في البيت:\n' +
        '• لا تصححوا أمام إخوته؛ صححوا بينكم وبينه بهدوء.\n' +
        '• ثلاث دقائق بعد صلاة: كلمة واحدة فيها الحرف، تكررونها معًا.\n' +
        '• اسمعوه من الشيخ أولًا، ثم أعيدوا معه.\n\n' +
        'جزاكم الله خيرًا، ونحن نتابع معكم حتى يستقيم.\n\n' +
        'أكاديمية الإمام'
    },
    {
      id: 'hesitant-child',
      whenToSend: 'تُرسل بعد حصة توقف فيها الطالب خوفًا من الخطأ',
      needs: ['{{اسم_الطالب}}'],
      body:
        'السلام عليكم ورحمة الله وبركاته 🌿\n\n' +
        'ولي أمر الطالب {{اسم_الطالب}}،\n\n' +
        'ابنكم أدى جهدًا طيبًا اليوم. يتردد عند الخطأ فيتوقف خوفًا من التصحيح. هذا لا يحتاج ضغطًا، يحتاج أمانًا.\n\n' +
        'توجيه لكم في البيت:\n' +
        '• امدحوا المحاولة قبل التصويب.\n' +
        '• ذكّروه أن المحفظ يخطئ ويصحح معه.\n' +
        '• إن طلب الإعادة، أعيدوا معه ولا تمنعوه.\n\n' +
        'بارك الله فيكم، وأدام على ابنكم الثقة والطمأنينة.\n\n' +
        'أكاديمية الإمام'
    }
  ];

  /* Teacher's own screen only. Never rendered in the guardian list, never sent. */
  const TEACHER_NOTES = [
    {
      id: 'slice-the-session',
      whenToUse: 'تُكتب عند بداية خطة طالب كثير الحركة أو قصير التركيز',
      body:
        'الحصة على فقرات قصيرة: خمس دقائق تسميع تفاعلي، ثم خمس تلقين بالنغمة، ثم خمس مراجعة سريعة. لا تُطِل فقرة واحدة ولو كان الطالب متحمسًا.'
    },
    {
      id: 'cumulative-linking',
      whenToUse: 'تُكتب عند بطء الحفظ أو خلط المتشابهات',
      body:
        'قبل الانتقال إلى الآية التالية، أعد ربط الآية الجديدة بالتي قبلها ثلاث مرات، واسأله عن المعنى الإجمالي مرة واحدة. من هنا يأتي ثبات الحفظ.'
    }
  ];

  /**
   * Replace known tokens in a preset body.
   * Returns the filled text and the tokens that had no value, so the caller can
   * drop those lines before the teacher sees a raw placeholder.
   * @param {string} body
   * @param {Record<string,string>} values
   * @returns {{text: string, missing: string[]}}
   */
  function fill(body, values) {
    const source = String(body == null ? '' : body);
    const map = values && typeof values === 'object' ? values : {};
    const missing = [];
    let text = source;
    for (const token of Object.keys(TOKENS)) {
      const raw = map[token];
      const value = raw == null ? '' : String(raw).trim();
      if (!value) {
        const fallback = TOKENS[token] && TOKENS[token].fallback;
        if (fallback && text.indexOf(token) !== -1) {
          text = text.split(token).join(fallback);
          continue;
        }
        if (text.indexOf(token) !== -1) missing.push(token);
        continue;
      }
      text = text.split(token).join(value);
    }
    return { text, missing };
  }

  /** Drop every line that still carries one of the missing tokens. */
  function withoutEmptyLines(text, missing) {
    const tokens = Array.isArray(missing) ? missing : [];
    if (!tokens.length) return String(text == null ? '' : text);
    return String(text == null ? '' : text)
      .split('\n')
      .filter((line) => !tokens.some((token) => line.indexOf(token) !== -1))
      .join('\n');
  }

  g.GuardianMessagePresets = Object.freeze({
    version: '1.0.0',
    approvedBy: 'Sayed',
    approvedAt: '2026-12-09T16:21:00+02:00',
    rule: 'pick one, then edit. Defaults are the approved wording.',
    tokens: TOKENS,
    templates: Object.freeze(TEMPLATES.map(Object.freeze)),
    teacherNotes: Object.freeze(
      TEACHER_NOTES.map((note) => Object.freeze(Object.assign({ guardianSafe: false }, note)))
    ),
    fill,
    withoutEmptyLines
  });
})(globalThis);
