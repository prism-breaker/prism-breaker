// =============================================================================
// 릴리스 빌드(bundleRelease / app-release.aab) 전용 — AdMob 실제 광고 모드
// -----------------------------------------------------------------------------
// window.PRISM_ADMOB_IS_TESTING = false  (www/index.html 의 ADMOB_CONFIG.isTesting 으로 연결)
//   isTesting=false → www/index.html 의 실제 광고 단위 ID 로 요청
// =============================================================================
window.PRISM_ADMOB_IS_TESTING = false;
