// =============================================================================
// 프리즘 브레이커 — AdMob 테스트/릴리스 모드 플래그 (기본값: 테스트 = 안전)
// -----------------------------------------------------------------------------
// · npx cap sync android 가 이 파일을 android/app/src/main/assets/public/ 로 복사한다.
// · Gradle 빌드 타입별 에셋 오버레이가 같은 경로의 파일을 덮어쓴다.
//     android/app/src/debug/assets/public/admob-build-mode.js   → true  (디버그 APK: 테스트 광고)
//     android/app/src/release/assets/public/admob-build-mode.js → false (릴리스 AAB: 실제 광고)
// · 파일이 없거나 웹 미리보기로 열면 안전하게 테스트(true)로 동작한다.
//   (실제 광고 단위로 요청하지 않으므로 무효 트래픽·AdMob 계정 정지 위험이 없다.)
// =============================================================================
window.PRISM_ADMOB_IS_TESTING = true;
