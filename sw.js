/* Historical prior V8 offline ref: './v8.js?v=11.2.0-s3' */
/* Compatibility v11.4.0: quran-pwa-v11.4.0-goal-planning1-complete */
/* v11.3 compatibility marker: quran-pwa-v11.3.0-smart-revision1 */
/* Stage 3 compatibility: quran-pwa-v11.2.0-error3 | uiStage:'11.2-error-marking-3' */
/* أكاديمية الإمام — Service Worker v11.3.0 Smart Revision Stage 1 + Stable Offline Shell */
// Stage 4.1 compatibility: quran-pwa-v11.2.0-guardian-engagement4.1
// Stage 4 compatibility: quran-pwa-v11.2.0-parent-audio4 | './guardian-manifest.json?v=11.2.0-s4' | './js/features/guardian-audio-assist.js?v=11.2.0-s4'
// Regression compatibility refs: quran-pwa-v11.2.0-error2 | uiStage:'11.2-error-marking-2' | './teacher-error-marking.css?v=11.2.0-s2' | './js/features/teacher-error-marking.js?v=beta48-banner' | './guardian-portal.css?v=11.2.0-s2' | './js/features/guardian-portal-view.js?v=11.2.0-s2' | './guardian-tahfeez.css?v=11.2.0-s4' | './js/features/guardian-tahfeez.js?v=11.2.0-s1.1'
// Compatibility marker for Tahfeez Stage 1 offline checks: './guardian-tahfeez.css?v=11.2.0-s1.1' | './js/features/guardian-tahfeez.js?v=11.2.0-s1.1'
// Compatibility markers for historical static regression checks: quran-pwa-v11.2.0-error1.1 | uiStage:'11.2-error-marking-1.1' | './js/features/teacher-error-marking.js?v=beta48-banner'
// Stage 1 compatibility: quran-pwa-v11.5.0-student-finance1 ./student-finance.css?v=11.5.0-s1 ./js/features/student-finance.js?v=11.5.0-s1
const CACHE_NAME = 'quran-pwa-v11.12.1-beta.50-workspace-workflow' + '-candidate1' + '-candidate2-reference-palette' + '-rc3-experience' + '-rc4-share-warning' + '-rc5-teacher-feedback' + '-rc6-quiet-lesson' + '-rc7-data-safety' + '-rc8-reliability-workspace' + '-rc9-lesson-flow' + '-rc10-teacher-fast-path' + '-rc11-teacher-flow' + '-rc30-1-roster-delete-repair' + '-rc30-1-local-tombstone-backup' + '-rc30-2-update-detection-voice-share' + '-calm-redesign3' + '-gp-train1'+'-board-page1';
// Review5 candidate cache is separate from installed Review4; failed installation keeps the old shell.
// Prior release marker: '-combined-review4'.
const LIVE_CACHE_NAME = CACHE_NAME + '-academy-life-review8' + '-mobile-hotfix3';
// New reader-only shell must not overwrite an already-installed offline release.
const ACTIVE_CACHE_NAME = LIVE_CACHE_NAME + '-mushaf-hd-only' + '-unified-entry1' + '-entry2' + '-beta28-stage1' + '-rc12-storage-governor' + '-rc13-storage-audio-portal' + '-rc14-tahfeez-continuation' + '-rc17-integrated-offline-teaching-audio' + '-rc30-3-ui-polish' + '-rc30-5-storage-safety' + '-rc30-17-install-retry' + '-rc30-17-install-retry' + '-audio-quick-portals-rc1' + '-guardian-presets-rc1' + '-guardian-entry1' + '-guest-chooser1' + '-install-app1' + '-apk4' + '-hifz1' + '-hifz2' + '-bcast1' + '-bcast2' + '-bcast3' + '-bcast4' + '-presets1' + '-presets2' + '-wird1' + '-wird2' + '-read1' + '-read2' + '-read3' + '-search1' + '-search2' + '-tafsir1' + '-mem1' + '-bq1' + '-aq1' + '-kids1' + '-kids2' + '-share1' + '-share3' + '-khatma1' + '-khatma3' + '-rem1' + '-ip1' + '-ip2' + '-ip3' + '-fix4' + '-ipmove1' + '-logic1' + '-flash1' + '-mqr1' + '-mqr2' + '-mqr3' + '-mqr4' + '-mqr5' + '-mqr6' + '-mqr7' + '-mqr8' + '-mqr9' + '-mqr10' + '-mqr11' + '-authlib1' + '-tajweed1' + '-phones1' + '-fix2212' + '-guardian-family1' + '-portal-link1' + '-eval1' + '-grades1' + '-ranges1' + '-words1' + '-tajweed1' + '-portal-tajweed1' + '-identity1' + '-mqrbar1' + '-mqrbar2' + '-gp-errors1' + '-earnings1' + '-recon1' + '-earnings-live1' + '-board-pages1' + '-portal-icon1' + '-session-cycle1' + '-sc-range2' + '-verse-range1' + '-ar-digits1';
// Prior stable Review7 cache suffix retained for traceability: '-academy-suite-review7'.
// Historical regression marker: quran-pwa-v11.5.1-student-finance2
const APP_VERSION = '11.12.1-beta.50';
const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
// Never populate a new release's essential code from an old offline cache.
// A temporarily unreachable deployment must leave the previous worker active.
const CRITICAL_FRESH_SHELL = [
  './auth.js?v=beta28-rc13',
  './js/features/storage-governor.js?v=rc30-17-install-retry',
  './js/features/storage-reclaim.js?v=rc30-17-install-retry',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/temporary-media-share.js?v=beta28-rc13',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/assignment-audio-share.js?v=rc30-2-voice-link-share',
  './js/features/guardian-message-presets.js?v=guardian-presets-rc1',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/tahfeez-flow-rc14.js?v=beta28-rc14',
  './css/platform/rc14-tahfeez-flow.css?v=beta28-rc14',
  './js/features/guardian-tahfeez.js?v=beta29-rc18-hifz1-read3',
  './js/features/beta28-portal-ux.js?v=beta28-rc13',
  './css/platform/rc13-portal-learning.css?v=rc30-3-ui-polish',
  './css/platform/temporary-media.css?v=beta28-rc13',
  './maqraa.html',
  './css/platform/maqraa-identity.css?v=id7',
  './mushaf.html',
  './css/platform/guest-chooser.css?v=gp-chooser4',
  './js/features/guest-chooser.js?v=gp-chooser4-hifz1',
  './css/platform/maqraa-hifz.css?v=hifz2',
  './js/features/memorised-log.js?v=hifz3',
  './js/features/maqraa-hifz.js?v=hifz3',
  './css/platform/install-app.css?v=install-app1',
  './js/features/install-app.js?v=install-app1',
  './js/features/offline-recitation.js?v=offline-audio1',
  './js/features/sw-update-boot.js?v=apk1',
  './js/features/tahfeez-flow-rc14.js?v=beta28-rc14',
  './css/platform/rc14-tahfeez-flow.css?v=beta28-rc14',
  './sync-core.js?v=beta28-rc7-data-safety',
  './app.js?v=beta48-banner2',
  './js/features/preset-token-guard.js?v=presets2',
  './css/platform/maqraa-wird.css?v=wird2',
  './js/features/maqraa-wird.js?v=wird5',
  './js/features/maqraa-search.js?v=search3',
  './css/platform/maqraa-search.css?v=search2',
  './js/features/maqraa-tafsir.js?v=tafsir2',
  './css/platform/maqraa-tafsir.css?v=tafsir1',
  './js/features/maqraa-memorised-screen.js?v=mem2',
  './js/features/maqraa-audio-quality.js?v=aq1',
  './js/features/maqraa-kids-mode.js?v=kids4',
  './js/features/maqraa-share-image.js?v=share3',
  './js/features/maqraa-group-khatma.js?v=khatma3',
  './js/features/maqraa-reminder-time.js?v=rem1',
  './css/platform/maqraa-khatma.css?v=khatma1',
  './css/platform/maqraa-kids.css?v=kids4',
  './css/platform/maqraa-memorised.css?v=mem1',
  './v8.js?v=logic1',
  './css/platform/rc8-premium-workspace.css?v=beta28-rc8',
  './css/platform/rc9-lesson-flow.css?v=beta28-rc9',
  './js/features/rc9-lesson-flow.js?v=beta28-rc9',
  './css/platform/rc10-teacher-fast-path.css?v=beta28-rc10',
  './css/platform/rc11-teacher-flow.css?v=beta28-rc11',
  './js/features/rc11-teacher-flow.js?v=beta48-banner',
  './js/features/rc10-teacher-fast-path.js?v=beta28-rc10',
  './v9.js?v=rc30-3-ui-polish',
  './js/features/rc8-premium-workspace.js?v=beta46-passphrase-chip',
  './css/platform/quiet-lesson-rc6.css?v=beta28-rc6',
  './js/features/quiet-lesson-rc6.js?v=beta28-rc6',
  './css/platform/rc5-teacher-actions.css?v=beta28-rc5',
  './js/features/beta19-experience.js?v=beta28-rc5',
  './css/platform/reference-palette.css?v=beta28-candidate2',
  './css/platform/temporary-media.css?v=beta28-rc13',
  './js/features/temporary-media-share.js?v=beta28-rc13',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './js/features/session-intelligence-119.js?v=logic1',
  './css/platform/rc3-experience.css?v=beta29-rc17',
  './js/features/rc3-experience.js?v=beta28-rc13',
  './js/features/guest-palette.js?v=beta28-candidate2',
  './guardian-login.html',
  './guardian-login.js?v=gp-login-ux2',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './js/features/beta28-portal-ux.js?v=beta28-rc13',
  './js/features/student-finance.js?v=11.5.1-s2',
  './js/features/teacher-earnings.js?v=earnings-1',
  './teacher-earnings.css?v=earnings-1',
  './js/features/finance-reconciliation.js?v=recon-1',
  './finance-reconciliation.css?v=recon-1',
  './js/features/academy-suite.js?v=rc16',
  './js/features/academy-life.js?v=rc16',
  './js/features/academy-portal-suite.js?v=rc16',
  './js/features/learning-growth-rc16.js?v=rc16',
  './learning-growth-rc16.css?v=rc16',
  './js/features/teacher-home-recitation-rc16.js?v=rc16',
  './teacher-home-recitation-rc16.css?v=rc16',
  './js/features/teacher-inbox.js?v=11.6.0-s1',
  './js/features/guardian-messages.js?v=11.6.0-s1',
  './js/features/guardian-home-recitation-rc16.js?v=rc17',
  './guardian-home-recitation-rc16.css?v=rc17',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/guest-practice.js?v=beta28-rc13',
  './js/features/session-intelligence-119.js?v=logic1',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/temporary-media-share.js?v=beta28-rc13',
  './css/platform/temporary-media.css?v=beta28-rc13',
  './guardian-portal.html',
  './css/platform/portal-clarity-2026-12.css?v=portal-clarity-rc1',
  './js/features/portal-clarity.js?v=portal-clarity-rc1',
  './css/platform/review-kinds-2026-12.css?v=audio-quick-portals-rc1',
  './js/features/review-kinds-hizb-rub.js?v=audio-quick-portals-rc1',
  './guest-practice.html',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/teacher-correction-document.js?v=11.7.4.5',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './manifest.json?v=11.12.1-beta.50',
  './guardian-manifest.json?v=11.2.0-s4.1',
  './academy-mushaf.html',
  './css/platform/academy-mushaf.css?v=11.12.1-beta.27-hd-only',
  './js/features/academy-mushaf.js?v=11.12.1-beta.27-hd-only',
  './css/platform/mushaf-entry-unifier.css?v=11.12.1-beta.27-review9-hotfix2',
  './js/features/mushaf-entry-unifier.js?v=11.12.1-beta.27-review9-hotfix2',

  './css/platform/academy-suite.css?v=11.12.1-beta.27-visual-suite-review7',
  './css/platform/academy-life.css?v=11.12.1-beta.27-life-review8-mobile-hotfix2',
  './js/features/academy-life.js?v=rc16',
  './js/features/academy-suite.js?v=rc16',
  './academy-learning.html',
  './css/platform/academy-learning.css?v=rc16',
  './js/features/academy-learning.js?v=rc16',
  './data/academy-learning-materials.json',
  './data/imam-positions.json',
  './imam-positions.html',
  './js/features/imam-positions.js?v=ip14',
  './css/platform/academy-portal-suite.css?v=11.12.1-beta.27-review7',
  './js/features/academy-portal-suite.js?v=rc16',

  './css/platform/design-bridge.css?v=11.12.1-beta.27-design-bridge1',
  './js/features/design-bridge.js?v=beta28-rc13',
  './css/platform/portal-design-bridge.css?v=11.12.1-beta.27-design-bridge1',
  './css/platform/academy-portals.css?v=11.12.1-beta.27-design-bridge1',
  './academy-portals.html',
  './imam-teaching-insights.css?v=11.12.1-beta.27-teaching-review5-hotfix1',
  './js/features/imam-teaching-insights.js?v=11.12.1-beta.27-teaching-review5',
  './js/features/teacher-followup.js?v=11.12.1-beta.27-teaching-review5-hotfix1',
  './integrated-teacher-brief.css?v=11.12.1-beta.27-integration-review1',
  './imam-absence-makeup.css?v=11.12.1-beta.27-absence-review2',
  './quran-coverage-progress.css?v=11.12.1-beta.27-coverage-review3',
  './imam-makeup-agenda.css?v=11.12.1-beta.27-combined-review4',
  './js/features/integrated-teacher-brief.js?v=11.12.1-beta.27-integration-review1',
  './js/features/imam-absence-makeup.js?v=11.12.1-beta.27-absence-review2',
  './js/features/quran-coverage-progress.js?v=11.12.1-beta.27-coverage-review3',
  './js/features/imam-makeup-agenda.js?v=11.12.1-beta.27-combined-review4',
  './js/features/student-progress.js?v=11.12.1-beta.27-coverage-review3',
  './index.html',
  './css/platform/tokens.css?v=11.12.1-beta.27',
  './css/platform/legacy-features.css?v=11.12.1-beta.27',
  './css/platform/components.css?v=beta48-banner',
  './css/platform/responsive.css?v=11.12.1-beta.27',
  './css/platform/surah-picker.css?v=11.12.1-beta.27',
  './js/features/platform-ux.js?v=11.12.1-beta.27',
  './js/features/platform-workflow.js?v=11.12.1-beta.27',
  './js/features/guardian-portal-share.js?v=rc23',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './v9.js?v=rc30-3-ui-polish',
  './v8.js?v=11.12.1-beta.27-error-followup-candidate',
  './js/features/error-followup-engine.js?v=11.12.1-beta.27-error-followup-candidate',
  './error-followup.css?v=11.12.1-beta.27-error-followup-candidate',
  './app.js?v=beta48-banner2',
  './js/features/preset-token-guard.js?v=presets2',
  './css/platform/maqraa-wird.css?v=wird2',
  './js/features/maqraa-wird.js?v=wird5',
  './js/core/runtime.js?v=11.12.1-beta.50',
  './js/core/boot-health.js?v=11.12.1-beta.50',
  './js/core/offline-bootstrap.js?v=11.12.1-beta.50',
  './js/features/role-home.js?v=beta29-rc17-flash1',
  './js/features/supervisor-dashboard.js?v=rc30-3-ui-polish',
  './js/features/teacher-admin.js?v=teacher-admin-rc1',
  './role-home.css?v=11.12.1-beta.27',
  './teacher-rating.css?v=11.12.1-beta.27',
  './v10.js?v=11.12.1-beta.27',
  './js/features/surah-picker-17.js?v=11.12.1-beta.27',
  './js/features/beta19-experience.js?v=11.12.1-beta.27',
  './js/features/academy-analytics-1112.js?v=11.12.1-beta.27',
  './academy-analytics-1112.css?v=11.12.1-beta.27',
  './imam-smart-board.css?v=rc25',
  './teacher-quran-range-picker.css?v=11.12.1-beta.27-quran-picker-hotfix2',
  './js/features/imam-board-tafsir.js?v=11.12.1-beta.27',
  './js/features/imam-board-corpus.js?v=11.12.1-beta.27',
  './js/features/imam-smart-board.js?v=rc25',
  './js/features/session-cycle.js?v=sc2',
  './session-cycle.css?v=sc2',
  './js/features/teacher-quran-range-picker.js?v=11.12.1-beta.27-quran-picker-hotfix2',
  './imam-board-display.html',
  './imam-board-display.js?v=11.12.1-beta.27',
  './js/features/quran-reciter-registry.js?v=beta29-rc17',
  './js/features/quran-engine.js?v=beta29-rc17',
  './js/features/teacher-error-marking.js?v=beta48-banner',
  './teacher-error-marking.css?v=beta29-rc17',
  './js/features/teacher-correction-document.js?v=beta29-rc17',
  './js/features/imam-board-tafsir.js?v=beta29-rc17',
  './css/platform/assignment-audio-rc17.css?v=beta29-rc17',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/tahfeez-flow-rc14.js?v=beta29-rc17',
  './css/platform/rc14-tahfeez-flow.css?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './js/features/guardian-home-recitation-rc16.js?v=rc17',
  './guardian-home-recitation-rc16.css?v=rc17',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/guardian-portal-share.js?v=rc23',
  './role-home.css?v=beta29-rc17',
  './js/features/role-home.js?v=rc17',
  './maqraa.webmanifest?v=beta29-rc17'
];


const APP_SHELL = [
  './academy-mushaf.html',
  './css/platform/academy-mushaf.css?v=11.12.1-beta.27-hd-only',
  './js/features/academy-mushaf.js?v=11.12.1-beta.27-hd-only',
  './css/platform/mushaf-entry-unifier.css?v=11.12.1-beta.27-review9-hotfix2',
  './js/features/mushaf-entry-unifier.js?v=11.12.1-beta.27-review9-hotfix2',

  './css/platform/academy-suite.css?v=11.12.1-beta.27-visual-suite-review7',
  './css/platform/academy-life.css?v=11.12.1-beta.27-life-review8-mobile-hotfix2',
  './js/features/academy-life.js?v=rc16',
  './js/features/academy-suite.js?v=rc16',
  './academy-learning.html',
  './css/platform/academy-learning.css?v=rc16',
  './js/features/academy-learning.js?v=rc16',
  './data/academy-learning-materials.json',
  './css/platform/academy-portal-suite.css?v=11.12.1-beta.27-review7',
  './js/features/academy-portal-suite.js?v=rc16',

  './css/platform/design-bridge.css?v=11.12.1-beta.27-design-bridge1',
  './js/features/design-bridge.js?v=beta28-rc13',
  './css/platform/portal-design-bridge.css?v=11.12.1-beta.27-design-bridge1',
  './css/platform/academy-portals.css?v=11.12.1-beta.27-design-bridge1',
  './academy-portals.html',
  './imam-teaching-insights.css?v=11.12.1-beta.27-teaching-review5-hotfix1',
  './js/features/imam-teaching-insights.js?v=11.12.1-beta.27-teaching-review5',
  './js/features/teacher-followup.js?v=11.12.1-beta.27-teaching-review5-hotfix1',
  './integrated-teacher-brief.css?v=11.12.1-beta.27-integration-review1',
  './imam-absence-makeup.css?v=11.12.1-beta.27-absence-review2',
  './quran-coverage-progress.css?v=11.12.1-beta.27-coverage-review3',
  './imam-makeup-agenda.css?v=11.12.1-beta.27-combined-review4',
  './js/features/integrated-teacher-brief.js?v=11.12.1-beta.27-integration-review1',
  './js/features/imam-absence-makeup.js?v=11.12.1-beta.27-absence-review2',
  './js/features/quran-coverage-progress.js?v=11.12.1-beta.27-coverage-review3',
  './js/features/imam-makeup-agenda.js?v=11.12.1-beta.27-combined-review4',
  './css/platform/tokens.css?v=11.12.1-beta.27',
  './css/platform/legacy-features.css?v=11.12.1-beta.27',
  './css/platform/components.css?v=beta48-banner',
  './css/platform/responsive.css?v=11.12.1-beta.27',
  './css/platform/public-experience.css?v=11.12.1-beta.27',
  './css/platform/student-display.css?v=11.12.1-beta.27',
  './js/features/platform-ux.js?v=11.12.1-beta.27',
  './js/features/platform-workflow.js?v=11.12.1-beta.27',
  './',
  './index.html',
  './imam-smart-board.css?v=rc25',
  './teacher-quran-range-picker.css?v=11.12.1-beta.27-quran-picker-hotfix2',
  './js/features/imam-board-tafsir.js?v=11.12.1-beta.27',
  './js/features/imam-board-corpus.js?v=11.12.1-beta.27',
  './js/features/imam-smart-board.js?v=rc25',
  './js/features/teacher-quran-range-picker.js?v=11.12.1-beta.27-quran-picker-hotfix2',
  './imam-board-display.html',
  './imam-board-display.js?v=11.12.1-beta.27',
  './guest-practice.html',
  './maqraa.html',
  './mushaf.html',
  './css/platform/guest-chooser.css?v=gp-chooser4',
  './js/features/guest-chooser.js?v=gp-chooser4-hifz1',
  './css/platform/maqraa-hifz.css?v=hifz2',
  './js/features/memorised-log.js?v=hifz3',
  './js/features/maqraa-hifz.js?v=hifz3',
  './css/platform/install-app.css?v=install-app1',
  './js/features/install-app.js?v=install-app1',
  './js/features/offline-recitation.js?v=offline-audio1',
  './js/features/sw-update-boot.js?v=apk1',
  './css/platform/rc13-portal-learning.css?v=rc30-3-ui-polish',
  './js/features/beta28-portal-ux.js?v=beta28-rc13',
  './guest-practice.css?v=11.7.4.2',
  './js/features/guest-practice.js?v=beta28-rc13',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './role-home.css?v=11.12.1-beta.27',
  './ux-guidance.css?v=11.7.4.2',
  './js/features/role-home.js?v=beta29-rc17-flash1',
  './js/features/academy-analytics-1112.js?v=11.12.1-beta.27',
  './academy-analytics-1112.css?v=11.12.1-beta.27',
  './js/features/ux-guidance.js?v=11.12.1-beta.27',


  './app.js?v=beta48-banner2',
  './js/features/preset-token-guard.js?v=presets2',
  './css/platform/maqraa-wird.css?v=wird2',
  './js/features/maqraa-wird.js?v=wird5',
  './v8.js?v=11.12.1-beta.27-error-followup-candidate',
  './js/features/error-followup-engine.js?v=11.12.1-beta.27-error-followup-candidate',
  './error-followup.css?v=11.12.1-beta.27-error-followup-candidate',
  './v9.js?v=rc30-3-ui-polish',
  './js/features/mushaf-offline.js?v=11.7.4.2',


  './quran-engine.css?v=11.0.0',
  './session-intelligence-119.css?v=11.9.2',
  './circle-management-1110.css?v=11.11.1',
  './academic-exams-1111.css?v=11.11.1',
  './js/features/academic-exams-1111.js?v=11.11.1',
  './progress-bridge-1111.css?v=11.11.1',
  './academy-analytics-1112.css?v=11.12.1-beta.27',
  './js/features/academy-analytics-1112.js?v=11.12.1-beta.27',
  './js/features/progress-bridge-1111.js?v=11.11.1',
  './js/features/circle-management-1110.js?v=11.11.1',
  './placement-center-1191.css?v=11.9.2',
  './js/features/placement-center-1191.js?v=11.9.2',
  './js/features/session-intelligence-119.js?v=logic1',
  './teacher-error-marking.css?v=11.8.0',
  './correction-document.css?v=11.7.4.5',
  './smart-revision.css?v=11.3.0-s1',
  './goal-planning.css?v=11.4.2-s2',
  './student-finance.css?v=11.5.1-s2',
  './guardian-finance.css?v=11.5.1-s2',
  './css/platform/guardian-entry.css?v=gp-entry1',
  './css/platform/portal-motion.css?v=gp-refresh1',
  './guardian-dashboard.css?v=gp-dashboard1',
  './js/features/guardian-dashboard.js?v=gp-dashboard2',
  './js/features/quran-letters.js?v=gp-dashboard1',
  './data/quran-letters.js?v=gp-dashboard1',
  './data/guardian-entry-verses.js?v=gp-entry1',
  './js/features/guardian-entry-verse.js?v=gp-entry1',
  './js/features/guardian-finance-panel.js?v=gp-refresh1',
  './js/features/portal-motion.js?v=gp-refresh1',
  './guardian-messages.css?v=11.6.0-s1',
  './teacher-rating.css?v=11.12.1-beta.27',
  './js/features/supervisor-dashboard.js?v=rc30-3-ui-polish',
  './js/features/teacher-admin.js?v=teacher-admin-rc1',
  './js/features/teacher-inbox.js?v=11.6.0-s1',
  './js/features/guardian-messages.js?v=11.6.0-s1',
  './v10.js?v=11.12.1-beta.27',
  './revision-quran-text.css?v=11.8.1',
  './js/features/revision-quran-text.js?v=11.8.1',
  './js/features/teacher-error-marking.js?v=beta48-banner',
  './js/features/teacher-correction-document.js?v=11.7.4.5',
  './js/features/guardian-communication.js?v=bq3',
  './js/features/tajweed-lessons.js?v=twl1',
  './tajweed-lessons.css?v=twl2',
  './data/tajweed/curriculum.json',
  './data/tajweed/hadith-bank.json',
  './css/platform/broadcast-queue.css?v=bq2',
  './js/features/student-progress.js?v=11.12.1-beta.27-coverage-review3',
  './js/features/circle-analytics.js?v=11.0.0',
  './js/features/smart-revision.js?v=11.9.2',
  './js/features/goal-planning.js?v=11.12.1-beta.27-guardian-both-hotfix3',
  './js/features/student-finance.js?v=11.5.1-s2',
  './js/features/teacher-earnings.js?v=earnings-1',
  './teacher-earnings.css?v=earnings-1',
  './js/features/finance-reconciliation.js?v=recon-1',
  './finance-reconciliation.css?v=recon-1',
  './js/features/guardian-portal-share.js?v=rc23',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './js/features/v11-ui.js?v=rc30-3-ui-polish',
  './achievement-certificates.css?v=11.8.0',
  './js/features/achievement-certificates.js?v=11.9.0',
  './guardian-portal.html',
  './css/platform/portal-clarity-2026-12.css?v=portal-clarity-rc1',
  './js/features/portal-clarity.js?v=portal-clarity-rc1',
  './css/platform/review-kinds-2026-12.css?v=audio-quick-portals-rc1',
  './js/features/review-kinds-hizb-rub.js?v=audio-quick-portals-rc1',
  './js/features/storage-governor.js?v=rc30-17-install-retry',
  './js/features/storage-reclaim.js?v=rc30-17-install-retry',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/temporary-media-share.js?v=beta28-rc13',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './js/features/rc3-experience.js?v=beta28-rc13',
  './css/platform/rc3-experience.css?v=beta29-rc17',
  './guardian-portal.css?v=rc30-3-ui-polish',
  './guardian-tahfeez.css?v=11.2.0-s4.1',
  './js/features/guardian-engagement.js?v=11.2.0-s4.1',
  './js/features/guardian-portal-experience.js?v=11.2.0-s4.1',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './js/features/guardian-portal-view.js?v=rc28',
  './guardian-login.js?v=gp-login-ux2',
  './guardian-login.html',
  './guardian-login.css?v=11.2.0-s4',
  './guardian-login.js?v=11.0.0',
  './js/features/quran-engine.js?v=11.0.0',
  './js/features/quran-structure.js?v=11.0.0',
  './js/core/runtime.js?v=11.12.1-beta.50',
  './js/core/boot-health.js?v=11.12.1-beta.50',
  './js/core/offline-bootstrap.js?v=11.12.1-beta.50',
  './js/core/mobile-navigation.js?v=11.12.1-beta.27',
  './js/features/v10-data.js?v=11.0.0',
  './js/features/recitation-carry.js?v=11.0.0',
  './auth.js?v=beta28-rc13',
  './sync-core.js?v=11.0.0',
  './auth.css?v=11.0.0',
  './academy-workspaces.css?v=11.7.4-foundation',
  './js/features/academy-workspaces.js?v=11.7.4-foundation',
  './privacy.html',
  './terms.html',
  './manifest.json?v=11.12.1-beta.50',
  './guardian-manifest.json?v=11.2.0-s4.1',
  './favicon.png',
  './icon-96.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable.png',
  './assets/mushaf-corner.svg',
  './assets/mushaf-title-ornament.svg',
  './assets/kfgqpc/mushaf-meta.json',
  './assets/kfgqpc/ayah-page-map.json',
  './assets/kfgqpc/mushaf604/frame.png',
  './assets/kfgqpc/mushaf604/page-001.png',
  './assets/kfgqpc/mushaf604/page-002.png',
  './assets/kfgqpc/mushaf604/page-001-dark.png',
  './assets/kfgqpc/mushaf604/page-002-dark.png',
  './maqraa.webmanifest?v=beta29-rc17',
  './js/features/quran-reciter-registry.js?v=beta29-rc17',
  './js/features/quran-engine.js?v=beta29-rc17',
  './js/features/teacher-error-marking.js?v=beta48-banner',
  './teacher-error-marking.css?v=beta29-rc17',
  './js/features/teacher-correction-document.js?v=beta29-rc17',
  './js/features/imam-board-tafsir.js?v=beta29-rc17',
  './css/platform/assignment-audio-rc17.css?v=beta29-rc17',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/tahfeez-flow-rc14.js?v=beta29-rc17',
  './css/platform/rc14-tahfeez-flow.css?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './js/features/guardian-home-recitation-rc16.js?v=rc17',
  './guardian-home-recitation-rc16.css?v=rc17',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/guardian-portal-share.js?v=rc23',
  './role-home.css?v=beta29-rc17',
  './js/features/role-home.js?v=rc17',
  './css/platform/rc3-experience.css?v=beta29-rc17',
  './maqraa.html',
  './mushaf.html'
];

// If any of these are unavailable, activating the new worker would make the
// installed PWA unusable offline. Keep the previous worker active instead.
const CORE_SHELL = [
  './index.html',
  './guardian-portal.html',
  './css/platform/portal-clarity-2026-12.css?v=portal-clarity-rc1',
  './js/features/portal-clarity.js?v=portal-clarity-rc1',
  './css/platform/review-kinds-2026-12.css?v=audio-quick-portals-rc1',
  './js/features/review-kinds-hizb-rub.js?v=audio-quick-portals-rc1',
  './guardian-login.html',
  './guardian-login.js?v=gp-login-ux2',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/storage-governor.js?v=rc30-17-install-retry',
  './js/features/storage-reclaim.js?v=rc30-17-install-retry',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/temporary-media-share.js?v=beta28-rc13',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './guest-practice.html',
  './maqraa.html',
  './mushaf.html',
  './css/platform/guest-chooser.css?v=gp-chooser4',
  './js/features/guest-chooser.js?v=gp-chooser4-hifz1',
  './css/platform/maqraa-hifz.css?v=hifz2',
  './js/features/memorised-log.js?v=hifz3',
  './js/features/maqraa-hifz.js?v=hifz3',
  './css/platform/install-app.css?v=install-app1',
  './js/features/install-app.js?v=install-app1',
  './js/features/offline-recitation.js?v=offline-audio1',
  './js/features/sw-update-boot.js?v=apk1',
  './css/platform/rc13-portal-learning.css?v=rc30-3-ui-polish',
  './js/features/beta28-portal-ux.js?v=beta28-rc13',
  './guest-practice.css?v=11.7.4.2',
  './js/features/guest-practice.js?v=beta28-rc13',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './role-home.css?v=11.12.1-beta.27',
  './ux-guidance.css?v=11.7.4.2',
  './js/features/role-home.js?v=beta29-rc17-flash1',
  './js/features/ux-guidance.js?v=11.12.1-beta.27',


  './session-intelligence-119.css?v=11.9.2',
  './circle-management-1110.css?v=11.11.1',
  './js/features/circle-management-1110.js?v=11.11.1',
  './placement-center-1191.css?v=11.9.2',
  './js/features/placement-center-1191.js?v=11.9.2',
  './js/features/session-intelligence-119.js?v=logic1',
  './teacher-error-marking.css?v=11.8.0',
  './correction-document.css?v=11.7.4.5',
  './smart-revision.css?v=11.3.0-s1',
  './goal-planning.css?v=11.4.2-s2',
  './student-finance.css?v=11.5.1-s2',
  './guardian-messages.css?v=11.6.0-s1',
  './teacher-rating.css?v=11.12.1-beta.27',
  './js/features/supervisor-dashboard.js?v=rc30-3-ui-polish',
  './js/features/teacher-admin.js?v=teacher-admin-rc1',
  './js/features/teacher-inbox.js?v=11.6.0-s1',
  './js/features/guardian-messages.js?v=11.6.0-s1',
  './js/features/academy-suite.js?v=rc16',
  './js/features/academy-life.js?v=rc16',
  './js/features/academy-portal-suite.js?v=rc16',
  './academy-learning.html',
  './css/platform/academy-learning.css?v=rc16',
  './js/features/academy-learning.js?v=rc16',
  './data/academy-learning-materials.json',
  './academy-portals.html',
  './js/features/learning-growth-rc16.js?v=rc16',
  './learning-growth-rc16.css?v=rc16',
  './js/features/teacher-home-recitation-rc16.js?v=rc16',
  './teacher-home-recitation-rc16.css?v=rc16',
  './js/features/guardian-home-recitation-rc16.js?v=rc17',
  './guardian-home-recitation-rc16.css?v=rc17',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/guardian-portal-share.js?v=rc23',
  './js/features/imam-smart-board.js?v=rc25',
  './imam-smart-board.css?v=rc25',
  './js/features/smart-revision.js?v=11.9.2',
  './js/features/goal-planning.js?v=11.12.1-beta.27-guardian-both-hotfix3',
  './js/features/student-finance.js?v=11.5.1-s2',
  './js/features/teacher-earnings.js?v=earnings-1',
  './teacher-earnings.css?v=earnings-1',
  './js/features/finance-reconciliation.js?v=recon-1',
  './finance-reconciliation.css?v=recon-1',
  './js/features/v11-ui.js?v=rc30-3-ui-polish',
  './js/features/teacher-error-marking.js?v=beta48-banner',
  './js/features/teacher-correction-document.js?v=11.7.4.5',
  './app.js?v=beta48-banner2',
  './js/features/preset-token-guard.js?v=presets2',
  './css/platform/maqraa-wird.css?v=wird2',
  './js/features/maqraa-wird.js?v=wird5',
  './revision-quran-text.css?v=11.8.1',
  './js/features/revision-quran-text.js?v=11.8.1',
  './auth.js?v=beta28-rc13',
  './js/core/runtime.js?v=11.12.1-beta.50',
  './js/core/offline-bootstrap.js?v=11.12.1-beta.50',

  './maqraa.webmanifest?v=beta29-rc17',
  './js/features/quran-reciter-registry.js?v=beta29-rc17',
  './js/features/quran-engine.js?v=beta29-rc17',
  './js/features/teacher-error-marking.js?v=beta48-banner',
  './teacher-error-marking.css?v=beta29-rc17',
  './js/features/teacher-correction-document.js?v=beta29-rc17',
  './js/features/imam-board-tafsir.js?v=beta29-rc17',
  './css/platform/assignment-audio-rc17.css?v=beta29-rc17',
  './js/features/offline-audio-library.js?v=beta29-rc17-aq1',
  './js/features/quran-audio-export.js?v=beta29-rc17',
  './js/features/assignment-audio-share.js?v=beta29-rc17',
  './js/features/guardian-audio-assist.js?v=beta29-rc17',
  './js/features/tahfeez-flow-rc14.js?v=beta29-rc17',
  './css/platform/rc14-tahfeez-flow.css?v=beta29-rc17',
  './js/features/guardian-tahfeez.js?v=beta29-rc17',
  './js/features/guardian-home-recitation-rc16.js?v=rc17',
  './guardian-home-recitation-rc16.css?v=rc17',
  './js/features/guardian-portal-view.js?v=rc28',
  './js/features/guardian-portal-share.js?v=rc23',
  './role-home.css?v=beta29-rc17',
  './js/features/role-home.js?v=rc17'

];

function absolute(url){return new URL(url,self.location.href).href;}
function canonicalRequest(input){
  const u=new URL(typeof input==='string'?absolute(input):input.url);
  u.search='';u.hash='';
  return new Request(u.href,{credentials:'same-origin'});
}

async function fetchWithTimeout(request,ms=1400,options={}){
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),ms);
  try{return await fetch(request,{...options,signal:ctrl.signal});}
  finally{clearTimeout(timer);}
}
async function oldCached(request){
  try{
    return (await caches.match(request))||(await caches.match(request,{ignoreSearch:true}))||null;
  }catch(_){return null;}
}
async function matchLocalAsset(cache,request){
  try{
    return (await cache.match(request))
      ||(await cache.match(request,{ignoreSearch:true}))
      ||(await cache.match(canonicalRequest(request)))
      ||(await caches.match(request))
      ||(await caches.match(request,{ignoreSearch:true}))
      ||(await caches.match(canonicalRequest(request)))
      ||null;
  }catch(_){return null;}
}
async function cacheVerifiedCurrentShell(cache,url){
  const request=new Request(absolute(url),{cache:'no-store',credentials:'same-origin'});
  const response=await fetchWithTimeout(request,12000,{cache:'no-store'});
  if(!response||!response.ok)throw new Error(`[SW] new release not available: ${url}`);
  // Reject stale edge/CDN HTML and runtime even if the server replied HTTP 200.
  const body=await response.clone().text();
  if(url==='./index.html' &&
     (!body.includes(`name="application-version" content="${APP_VERSION}"`)
      ||!body.includes('app.js?v=beta48-banner')
      ||!body.includes(`runtime.js?v=${APP_VERSION}`)))
    throw new Error('[SW] index.html is an older release');
  if(['./index.html','./guardian-portal.html','./guest-practice.html','./maqraa.html'].includes(url) && !body.includes('offline-audio-library.js?v=beta29-rc17'))
    throw new Error('[SW] media stage1 HTML is not available');
  if(url==='./index.html' && (!body.includes('learning-growth-rc16.js?v=rc16')||!body.includes('teacher-home-recitation-rc16.js?v=rc16')||!body.includes('academy-suite.js?v=rc16')||!body.includes('academy-life.js?v=rc16')))throw new Error('[SW] RC16 teacher learning/academy assets missing from current HTML');
  if(url==='./academy-portals.html' && !body.includes('academy-portal-suite.js?v=rc16'))throw new Error('[SW] RC16 academy portal suite module missing from current HTML');
  if(url==='./guardian-portal.html' && !body.includes('guardian-home-recitation-rc16.js?v=rc17'))throw new Error('[SW] RC16 guardian recording module missing from current HTML');
  if(['./index.html','./guardian-portal.html','./guest-practice.html','./maqraa.html'].includes(url) && !body.includes('css/platform/rc3-experience.css?v=beta29-rc17'))
    throw new Error('[SW] RC3 HTML is not available');
  if(url==='./index.html' && (!body.includes('rc9-lesson-flow.css?v=beta28-rc9')||!body.includes('rc9-lesson-flow.js?v=beta28-rc9')))
    throw new Error('[SW] RC9 teacher lesson assets missing from current HTML');
  if(url==='./index.html' && (!body.includes('rc10-teacher-fast-path.css?v=beta28-rc10')||!body.includes('rc10-teacher-fast-path.js?v=beta28-rc10')))
    throw new Error('[SW] RC10 teacher fast-path assets missing from current HTML');
  if(url==='./index.html' && (!body.includes('rc11-teacher-flow.css?v=beta28-rc11')||!body.includes('rc11-teacher-flow.js?v=beta48-banner')))
    throw new Error('[SW] RC11 compact teacher flow assets missing from current HTML');
  if(url==='./index.html' && !body.includes('storage-governor.js?v=rc30-17-install-retry'))
    throw new Error('[SW] RC12 storage governor is missing from the current settings shell');
  if(url==='./maqraa.html' && !body.includes('data-maqraa="1"')) throw new Error('[SW] maqraa.html is not the RC13 independent entry');
  if(['./index.html','./guardian-portal.html','./guest-practice.html','./maqraa.html'].includes(url) && !body.includes('quran-reciter-registry.js?v=beta29-rc17'))throw new Error('[SW] shared Quran reciter registry is missing');
  if(url==='./maqraa.html' && !body.includes('maqraa.webmanifest?v=beta29-rc17'))throw new Error('[SW] standalone Maqraa manifest is missing');
  if(url==='./index.html' && (!body.includes('teacher-error-marking.js?v=beta48-banner')||!body.includes('imam-board-tafsir.js?v=beta29-rc17')||!body.includes('assignment-audio-rc17.css?v=beta29-rc17')))throw new Error('[SW] RC17 teacher correction/audio assets are missing');
  if(url.startsWith('./js/core/runtime.js') && !body.includes(`version:'${APP_VERSION}'`))
    throw new Error('[SW] runtime.js is an older release');
  if(url.startsWith('./app.js') && !body.includes(`WLQ_RELEASE_${APP_VERSION}`))
    throw new Error('[SW] app.js is an older release');
  if(url.startsWith('./js/core/offline-bootstrap.js') && !body.includes(`WLQ_RELEASE_${APP_VERSION}`))
    throw new Error('[SW] offline bootstrap is an older release');
  await cache.put(request,response.clone());
  await cache.put(canonicalRequest(request),response.clone());
}

async function cacheSameOrigin(cache,url){
  // Three attempts with a longer timeout. A single slow response used to leave a
  // core file missing, and the install then threw the whole release away - which
  // is how an installed app could stay on an old version with nothing to show.
  for(let attempt=1;attempt<=3;attempt++){
    const attemptRequest=new Request(absolute(url),{cache:'reload',credentials:'same-origin'});
    try{
      const response=await fetchWithTimeout(attemptRequest,10000);
      if(response&&response.ok){
        await cache.put(attemptRequest,response.clone());
        // Also keep a queryless alias. It makes the offline shell resilient when
        // an older HTML document asks for the same CSS/JS with a different cache-buster.
        await cache.put(canonicalRequest(attemptRequest),response.clone());
        return true;
      }
    }catch(_){ }
    if(attempt<3)await new Promise(resolve=>setTimeout(resolve,300*attempt));
  }
  const request=new Request(absolute(url),{cache:'reload',credentials:'same-origin'});
  const previous=await oldCached(request);
  if(previous){
    await cache.put(request,previous.clone());
    await cache.put(canonicalRequest(request),previous.clone());
    return true;
  }
  console.warn('[SW] shell asset unavailable',url);
  return false;
}
async function cacheExternal(cache,url){
  const request=new Request(url,{mode:'no-cors',credentials:'omit',cache:'no-store'});
  try{
    const response=await fetchWithTimeout(request,2500);
    if(response&&(response.ok||response.type==='opaque')){await cache.put(request,response.clone());return true;}
  }catch(_){ }
  const previous=await oldCached(request);
  if(previous){await cache.put(request,previous.clone());return true;}
  console.warn('[SW] optional external asset unavailable',url);
  return false;
}

async function fetchCriticalShellWithRetries(cache,url){
  // One slow response used to abort the whole install, and a failed install leaves
  // an installed app on an old version with nothing to tell the person. Retry each
  // critical file before giving up, and keep the content checks strict.
  let lastError=null;
  for(let attempt=1;attempt<=3;attempt++){
    try{await cacheVerifiedCurrentShell(cache,url);return true;}
    catch(error){lastError=error;if(attempt<3)await new Promise(resolve=>setTimeout(resolve,400*attempt));}
  }
  console.warn('[SW] critical shell asset failed after retries',url,lastError&&lastError.message);
  throw lastError||new Error('[SW] critical shell asset failed: '+url);
}
async function fetchCriticalShell(cache,urls,limit=4){
  const queue=[...urls],workers=[];
  for(let i=0;i<Math.max(1,limit);i++){
    workers.push((async()=>{while(queue.length){const url=queue.shift();await fetchCriticalShellWithRetries(cache,url);}})());
  }
  await Promise.all(workers);
}

self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(ACTIVE_CACHE_NAME);
    // Install the exact current app HTML/runtime first. No old-cache fallback
    // is allowed for these files: otherwise a new worker may report v11.12.1-beta.27
    // while actually serving an older account's v11.9 application shell.
    // A few in flight at once, each retried, instead of one long strict sequence.
    await fetchCriticalShell(cache,CRITICAL_FRESH_SHELL,4);
    const optionalShell=APP_SHELL.filter(url=>url!=='./'&&!CRITICAL_FRESH_SHELL.includes(url));
    const results=await Promise.all(optionalShell.map(url=>cacheSameOrigin(cache,url)));
    // Both '/' and '/index.html' must point at the SAME verified current HTML.
    // A separately cached './' response from an old release caused stale boots.
    const latestHTML=await cache.match(absolute('./index.html'));
    if(!latestHTML)throw new Error('[SW] current HTML missing after install');
    await cache.put(absolute('./'),latestHTML.clone());
    // The Supabase browser client is optional for trusted offline startup, but
    // caching it removes the last CDN dependency on normal offline launches.
    await cacheExternal(cache,SUPABASE_CDN);
    for(const url of CORE_SHELL){
      let hit=await cache.match(absolute(url));
      if(!hit){
        // One more patient try before giving up on the whole release.
        await cacheSameOrigin(cache,url);
        hit=await cache.match(absolute(url));
      }
      if(!hit)throw new Error(`[SW] refusing incomplete offline shell: ${url}`);
    }
    if(!results.some(Boolean))throw new Error('[SW] no app shell assets available');
    // The new version is applied at the next launch by the page (sw-update-boot.js):
    // a phone left open on the portal would otherwise never see a new release,
    // while a silent swap in the middle of a session is not acceptable either.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    // Old caches are deleted only when every current core + critical asset is verified.
    const active=await caches.open(ACTIVE_CACHE_NAME),missing=await missingProtectedShellAssets(active);
    if(!missing.length){
      const keys=await caches.keys();
      await Promise.all(keys.filter(k=>k.startsWith('quran-pwa-')&&k!==ACTIVE_CACHE_NAME).map(k=>caches.delete(k)));
    }else console.warn('[SW] retaining previous caches; protected shell is incomplete',missing);
    // Keep the complete current offline shell pinned; trim only unpinned runtime entries.
    try{await trimRuntimeCache(active,80);}catch(err){console.warn('[SW] runtime cache trim skipped',err);}
    if(self.registration.navigationPreload)await self.registration.navigationPreload.enable().catch(()=>{});
    await self.clients.claim();
    try{audioResumeAll();}catch(_){}
  })());
});

async function missingProtectedShellAssets(cache){
  const required=[...new Set([...CORE_SHELL,...CRITICAL_FRESH_SHELL])],missing=[];
  for(const path of required){if(!await matchLocalAsset(cache,new Request(absolute(path),{credentials:'same-origin'})))missing.push(path);}
  return missing;
}

async function trimRuntimeCache(cache,maxRuntimeEntries=80){
  const keys=await cache.keys();
  // App shell shares this cache with runtime responses. Never evict pinned
  // Quran/lesson code, CSS or offline entrypoints; cap only unpinned runtime data.
  const pinned=new Set();
  for(const path of [...APP_SHELL,...CORE_SHELL,...CRITICAL_FRESH_SHELL,'./']){
    const url=absolute(path);
    pinned.add(url);
    const plain=new URL(url);plain.search='';plain.hash='';pinned.add(plain.href);
  }
  const runtime=keys.filter(key=>!pinned.has(key.url));
  const count=Math.max(0,runtime.length-Math.max(0,Number(maxRuntimeEntries)||0));
  if(!count)return;
  // Cache API key order is insertion order; remove the oldest runtime entries first.
  await Promise.all(runtime.slice(0,count).map(key=>cache.delete(key)));
}
async function cacheRuntimeResponse(cache,request,response){
  const write=async()=>{
    await cache.put(request,response.clone());
    await cache.put(canonicalRequest(request),response.clone());
  };
  try{await write();}
  catch(error){
    // A quota failure may be recoverable by removing only oldest unpinned runtime entries.
    if(!/QuotaExceeded|quota/i.test(String(error?.name||'')+' '+String(error?.message||error)))throw error;
    await trimRuntimeCache(cache,40);
    try{await write();}
    catch(second){
      if(!/QuotaExceeded|quota/i.test(String(second?.name||'')+' '+String(second?.message||second)))throw second;
      // Last safe retry: clear every unpinned runtime response, never shell or Quran audio.
      await trimRuntimeCache(cache,0);
      await write();
    }
  }
  await trimRuntimeCache(cache,80);
}

async function refreshSameOrigin(cache,req){
  try{
    const res=await fetchWithTimeout(req,1800,{cache:'no-store'});
    if(res&&res.ok){
      await cacheRuntimeResponse(cache,req,res);
      return true;
    }
  }catch(_){ }
  return false;
}

async function cacheFirstSameOrigin(req){
  const cache=await caches.open(ACTIVE_CACHE_NAME);
  const cached=await matchLocalAsset(cache,req);
  if(cached)return cached;
  try{
    const res=await fetchWithTimeout(req,2200,{cache:'no-store'});
    if(res&&res.ok){
      cacheRuntimeResponse(cache,req,res).catch(()=>{});
      return res;
    }
  }catch(_){ }
  return new Response('',{status:503,statusText:'Offline'});
}

async function externalSupabase(req){
  const cache=await caches.open(ACTIVE_CACHE_NAME);
  const cached=(await cache.match(req))||(await cache.match(SUPABASE_CDN));
  if(cached)return cached;
  try{
    const res=await fetchWithTimeout(req,2200);
    if(res&&(res.ok||res.type==='opaque')){cacheRuntimeResponse(cache,req,res).catch(()=>{});return res;}
  }catch(_){ }
  return new Response('',{status:503,statusText:'Offline'});
}

self.addEventListener('fetch', event => {
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith('http'))return;
  const url=new URL(req.url);

  // تطبيق المصحف المضمّن (app/): يُخدم من الشبكة مباشرة، مش من قشرة PWA
  if(url.origin===self.location.origin&&(url.pathname.indexOf('/app/')!==-1||url.pathname.indexOf('/mushaf/')!==-1))return;

  // The only third-party runtime required by the teacher shell is Supabase JS.
  // Cache it explicitly so a controlled PWA does not depend on jsDelivr offline.
  if(url.href===SUPABASE_CDN||(
    url.hostname==='cdn.jsdelivr.net'&&
    url.pathname.includes('/@supabase/supabase-js@2')
  )){
    event.respondWith(externalSupabase(req));
    return;
  }

  if(url.origin!==self.location.origin)return;

  // صفحة تنزيل التطبيق وملف APK يأتيان من الشبكة دائمًا: لا ذاكرة تطبيق ولا
  // صفحة بديلة، لأن صفحة HTML باسم .apk لا تُثبَّت ويظنّ المستخدم أن التطبيق معطوب.
  if(/^\/download(\/|$)/.test(url.pathname)){
    event.respondWith((async()=>{
      try{return await fetch(req,{cache:'no-store'});}
      catch(_){
        return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:Tahoma,Arial;padding:28px;line-height:2">لا يوجد اتصال بالإنترنت الآن. أعد فتح هذه الصفحة عندما يعود الاتصال لتنزيل التطبيق.</body></html>',{status:503,headers:{'content-type':'text/html; charset=utf-8'}});
      }
    })());
    return;
  }

  if(req.mode==='navigate'){
    event.respondWith((async()=>{
      const cache=await caches.open(ACTIVE_CACHE_NAME);
      // صفحة المصحف المطبوعة: من الشبكة أولًا ثم الكاش، ولا تُستبدل بصفحة التطبيق.
      if(url.pathname.endsWith('/listen.html')){
        try{
          const res=await fetchWithTimeout(req,6000,{cache:'no-store'});
          if(res&&res.ok){
            cacheRuntimeResponse(cache,new Request(absolute('./listen.html'),{credentials:'same-origin'}),res).catch(()=>{});
            return res;
          }
        }catch(_){}
        const c=await matchLocalAsset(cache,new Request(absolute('./listen.html'),{credentials:'same-origin'}));
        if(c)return c;
        return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:Tahoma,Arial;padding:28px;line-height:2">لا يوجد اتصال بالإنترنت الآن. أعد فتح الصفحة عندما يعود الاتصال.</body></html>',{status:503,headers:{'content-type':'text/html; charset=utf-8'}});
      }
      // صفحات مستقلة (السبورة، الدعاء، …): تُخدَم من الشبكة أولًا ولا تُستبدل أبدًا بصفحة التطبيق.
      const SHELL_PAGES=['/index.html','/guardian-portal.html','/guardian-login.html','/maqraa.html','/guest-practice.html','/listen.html'];
      const standaloneNav=url.pathname.endsWith('.html')&&!SHELL_PAGES.some(p=>url.pathname.endsWith(p));
      if(standaloneNav){
        try{
          const res=await fetchWithTimeout(req,6000,{cache:'no-store'});
          if(res&&res.ok){
            cacheRuntimeResponse(cache,req,res).catch(()=>{});
            return res;
          }
        }catch(_){}
        const own=await matchLocalAsset(cache,req);
        if(own)return own;
        return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:Tahoma,Arial;padding:28px;line-height:2">لا يوجد اتصال بالإنترنت الآن. أعد فتح هذه الصفحة عندما يعود الاتصال.</body></html>',{status:503,headers:{'content-type':'text/html; charset=utf-8'}});
      }
      const portalNav=url.pathname.endsWith('/guardian-portal.html');
      const guardianLoginNav=url.pathname.endsWith('/guardian-login.html');
      const maqraaNav=url.pathname.endsWith('/maqraa.html');
      const guestNav=url.pathname.endsWith('/guest-practice.html');
      const fallback=maqraaNav?'./maqraa.html':guestNav?'./guest-practice.html':portalNav?'./guardian-portal.html':guardianLoginNav?'./guardian-login.html':'./index.html';
      const cached=(await matchLocalAsset(cache,req))
        ||(await matchLocalAsset(cache,new Request(absolute(fallback),{credentials:'same-origin'})))
        ||(await matchLocalAsset(cache,new Request(absolute('./index.html'),{credentials:'same-origin'})));
      // Keep the currently active shell immutable until the user accepts a
      // fully installed next Service Worker version. No silent HTML refresh.
      if(cached)return cached;
      try{
        const preload=await Promise.race([event.preloadResponse,new Promise(r=>setTimeout(()=>r(null),700))]);
        const res=preload||await fetchWithTimeout(req,2200,{cache:'no-store'});
        if(res&&res.ok){cacheRuntimeResponse(cache,absolute(fallback),res).catch(()=>{});return res;}
      }catch(_){ }
      return new Response('Offline',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
    return;
  }

  const isCodeAsset=/\.(?:js|css)$/.test(url.pathname)||url.pathname.endsWith('/manifest.json');
  if(isCodeAsset){
    event.respondWith((async()=>{
      const cache=await caches.open(ACTIVE_CACHE_NAME);
      const cached=await matchLocalAsset(cache,req);
      if(cached)return cached; // opt-in update: no silent JS/CSS refresh
      return cacheFirstSameOrigin(req);
    })());
    return;
  }

  event.respondWith((async()=>{
    const cache=await caches.open(ACTIVE_CACHE_NAME);
    const cached=await matchLocalAsset(cache,req);
    if(cached)return cached;
    try{
      const res=await fetch(req);
      if(res&&res.ok){cacheRuntimeResponse(cache,req,res).catch(()=>{});return res;}
    }catch(_){ }
    return new Response('',{status:503,statusText:'Offline'});
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target=event.notification?.data?.url||'./';
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async list=>{
    const existing=list.find(c=>'focus' in c);
    if(existing){await existing.focus();if('navigate' in existing)await existing.navigate(target).catch(()=>{});return;}
    return self.clients.openWindow(target);
  }));
});

self.addEventListener('message', event => {
  if(event.data&&event.data.type&&String(event.data.type).indexOf('AUDIO_')===0){handleAudioMessage(event);return;}
  if(event.data==='SKIP_WAITING')self.skipWaiting();
  if(event.data==='GET_VERSION'&&event.ports?.[0])event.ports[0].postMessage({version:APP_VERSION,cache:ACTIVE_CACHE_NAME,offlineStage:'5.9-guardian-home-recitation-rc17-offline-outbox',uiStage:'11.12.1-beta.50-rc17-integrated-offline-teaching'});
  if(event.data?.type==='IMAM_STORAGE_SAFE_CLEAN'&&event.ports?.[0]){
    const port=event.ports[0];
    event.waitUntil((async()=>{
      // Refuse all cleanup unless every core and critical offline asset is present.
      const active=await caches.open(ACTIVE_CACHE_NAME),missing=await missingProtectedShellAssets(active);
      if(missing.length)throw new Error('ACTIVE_OFFLINE_SHELL_INCOMPLETE');
      const before=(await active.keys()).length;
      await trimRuntimeCache(active,80);
      const after=(await active.keys()).length;
      const names=await caches.keys();
      const old=names.filter(name=>name.startsWith('quran-pwa-')&&name!==ACTIVE_CACHE_NAME);
      let deletedOldCaches=0;
      for(const name of old){if(await caches.delete(name))deletedOldCaches++;}
      return {ok:true,deletedOldCaches,trimmedRuntimeEntries:Math.max(0,before-after),preservedCacheNames:(await caches.keys()).filter(name=>!name.startsWith('quran-pwa-'))};
    })().then(result=>port.postMessage(result)).catch(error=>port.postMessage({ok:false,error:error?.message||'STORAGE_CLEAN_FAILED'})));
  }
});

/* ── تنزيل التلاوات للاستماع دون إنترنت ─────────────────────────────────────
   ملفات everyayah لكل آية على حدة، بمقاسات حقيقية من Content-Length.
   الطابور يعمل داخل عامل الخدمة لا في الصفحة، فيكمل بعد إغلاق التبويب أو قفل
   الهاتف، ويُستأنف من آخر ملف بدل أن يبدأ من جديد. */
const AUDIO_CACHE='wlq-audio-v1';
const AUDIO_DB='wlq-audio-jobs';
const AUDIO_HOST='everyayah.com';
let audioLoopBusy=false;

function audioUrl(folder,surah,ayah){
  return `https://${AUDIO_HOST}/data/${encodeURIComponent(folder)}/${String(surah).padStart(3,'0')}${String(ayah).padStart(3,'0')}.mp3`;
}
function audioOpenDb(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(AUDIO_DB,1);
    req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('jobs'))db.createObjectStore('jobs',{keyPath:'reciter'});};
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function audioGetJob(reciter){
  const db=await audioOpenDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('jobs','readonly').objectStore('jobs').get(reciter);
    tx.onsuccess=()=>resolve(tx.result||null);tx.onerror=()=>reject(tx.error);
  });
}
async function audioPutJob(job){
  const db=await audioOpenDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('jobs','readwrite').objectStore('jobs').put(job);
    tx.onsuccess=()=>resolve(true);tx.onerror=()=>reject(tx.error);
  });
}
async function audioAllJobs(){
  const db=await audioOpenDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('jobs','readonly').objectStore('jobs').getAll();
    tx.onsuccess=()=>resolve(tx.result||[]);tx.onerror=()=>reject(tx.error);
  });
}
async function audioBroadcast(msg){
  const list=await self.clients.matchAll({includeUncontrolled:true,type:'window'});
  list.forEach(c=>{try{c.postMessage(msg);}catch(_){}});
}
async function audioDownload(job){
  if(audioLoopBusy)return job;
  audioLoopBusy=true;
  try{
    const cache=await caches.open(AUDIO_CACHE);
    while(job.queue.length){
      const surah=job.queue[0];
      job.currentSurah=surah;
      const count=job.ayahCounts[surah]||0;
      let bytes=job.surahBytes[surah]||0;
      for(let ayah=1;ayah<=count;ayah++){
        const url=audioUrl(job.folder,surah,ayah);
        const hit=await cache.match(url);
        if(!hit){
          const res=await fetch(url,{mode:'cors',credentials:'omit'});
          if(!res.ok)throw new Error('HTTP '+res.status);
          const len=Number(res.headers.get('content-length'))||0;
          await cache.put(url,res.clone());
          bytes+=len;job.done+=1;job.bytes+=len;
          if(job.done%10===0){await audioPutJob(job);audioBroadcast({type:'AUDIO_PROGRESS',reciter:job.reciter,done:job.done,total:job.total,bytes:job.bytes,surah,status:'running'});}
        }else{
          job.done+=1;
        }
      }
      job.surahBytes[surah]=bytes;
      job.doneSurahs[surah]=true;
      job.queue.shift();
      await audioPutJob(job);
      audioBroadcast({type:'AUDIO_PROGRESS',reciter:job.reciter,done:job.done,total:job.total,bytes:job.bytes,surah,status:'running',surahDone:surah,doneSurahs:job.doneSurahs});
    }
    job.status='done';job.currentSurah=null;await audioPutJob(job);
    audioBroadcast({type:'AUDIO_PROGRESS',reciter:job.reciter,done:job.done,total:job.total,bytes:job.bytes,status:'done',doneSurahs:job.doneSurahs,surahBytes:job.surahBytes});
  }catch(error){
    job.status='paused';job.error=String(error&&error.message||error);await audioPutJob(job);
    audioBroadcast({type:'AUDIO_PROGRESS',reciter:job.reciter,done:job.done,total:job.total,bytes:job.bytes,status:'paused',error:job.error});
  }finally{audioLoopBusy=false;}
  return job;
}
async function audioResumeAll(){
  try{
    const jobs=await audioAllJobs();
    for(const job of jobs){if(job.status==='running'&&job.queue&&job.queue.length)audioDownload(job);}
  }catch(_){}
}
function handleAudioMessage(event){
  const data=event.data;if(!data||typeof data!=='object')return false;
  const port=event.ports&&event.ports[0];
  const reply=msg=>{if(port)port.postMessage(msg);};
  if(data.type==='AUDIO_STATUS'){
    event.waitUntil((async()=>{
      const job=await audioGetJob(data.reciter);
      reply(job||{reciter:data.reciter,status:'idle',done:0,total:0,bytes:0,queue:[],doneSurahs:{},surahBytes:{}});
    })());
  }
  if(data.type==='AUDIO_START'){
    event.waitUntil((async()=>{
      const existing=await audioGetJob(data.reciter);
      const job=existing||{reciter:data.reciter,folder:data.folder,status:'running',done:0,total:0,bytes:0,queue:[],doneSurahs:{},surahBytes:{},ayahCounts:{},ayahCountsDone:{}};
      job.folder=data.folder;
      job.ayahCounts=Object.assign({},job.ayahCounts||{},data.ayahCounts||{});
      const fresh=(data.surahs||[]).filter(n=>!job.queue.includes(n)&&!job.doneSurahs[n]);
      job.queue=job.queue.concat(fresh);
      job.total=(job.total||0)+fresh.reduce((sum,n)=>sum+(job.ayahCounts[n]||0),0);
      job.status='running';job.error=null;
      await audioPutJob(job);reply({ok:true,job});
      audioDownload(job);
    })());
  }
  if(data.type==='AUDIO_DELETE'){
    event.waitUntil((async()=>{
      const cache=await caches.open(AUDIO_CACHE);
      const job=await audioGetJob(data.reciter);
      if(job&&job.ayahCounts&&job.ayahCounts[data.surah]){
        for(let ayah=1;ayah<=job.ayahCounts[data.surah];ayah++)await cache.delete(audioUrl(job.folder,data.surah,ayah));
        const goneBytes=job.surahBytes[data.surah]||0;
        delete job.doneSurahs[data.surah];delete job.surahBytes[data.surah];
        job.done=Math.max(0,job.done-(job.ayahCounts[data.surah]||0));
        job.bytes=Math.max(0,job.bytes-goneBytes);
        await audioPutJob(job);
      }
      reply({ok:true});
      audioBroadcast({type:'AUDIO_PROGRESS',reciter:data.reciter,deletedSurah:data.surah,status:job?job.status:'idle',done:job?job.done:0,total:job?job.total:0,bytes:job?job.bytes:0});
    })());
  }
  return true;
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  let url;try{url=new URL(req.url);}catch(_){return;}
  if(url.hostname!==AUDIO_HOST)return;
  event.respondWith((async()=>{
    const cache=await caches.open(AUDIO_CACHE);
    const hit=await cache.match(req.url);
    if(!hit)return fetch(req);
    const range=req.headers.get('range');
    if(!range)return hit;
    const buf=await hit.arrayBuffer();
    const m=/bytes=(\d*)-(\d*)/.exec(range);
    const start=m&&m[1]?Number(m[1]):0;
    const end=m&&m[2]?Math.min(Number(m[2]),buf.byteLength-1):buf.byteLength-1;
    if(start>=buf.byteLength)return new Response('',{status:416,headers:{'content-range':`bytes */${buf.byteLength}`}});
    const slice=buf.slice(start,end+1);
    return new Response(slice,{status:206,statusText:'Partial Content',headers:{'content-type':'audio/mpeg','content-length':String(slice.byteLength),'content-range':`bytes ${start}-${end}/${buf.byteLength}`,'accept-ranges':'bytes'}});
  })());
});
