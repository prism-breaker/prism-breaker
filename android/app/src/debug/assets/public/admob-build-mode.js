// =============================================================================
// 디버그 빌드(assembleDebug / app-debug.apk) 전용 — AdMob 테스트 광고 모드
// -----------------------------------------------------------------------------
// window.PRISM_ADMOB_IS_TESTING = true  (www/index.html 의 ADMOB_CONFIG.isTesting 으로 연결)
//   isTesting=true → @capacitor-community/admob 이 Google 공식 테스트 광고 단위로 요청 (실제 광고 노출 없음)
// =============================================================================
window.PRISM_ADMOB_IS_TESTING = true;
