#!/usr/bin/env bash
# =============================================================================
# 프리즘 브레이커 — GitHub Actions 전용 Android 빌드 스크립트
# .github/workflows/build-android.yml 에서 호출합니다.
#   · 항상 디버그 APK(android/app/build/outputs/apk/debug/app-debug.apk)를 빌드
#   · BUILD_RELEASE_AAB=true 이고 키스토어 시크릿이 있으면 릴리스 AAB도 빌드
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

# GitHub-hosted ubuntu 러너에는 Android SDK가 미리 설치되어 있음 (setup-android 액션 불필요)
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
if ! command -v sdkmanager > /dev/null 2>&1; then
  SDKMANAGER="$(ls -d "$ANDROID_HOME"/cmdline-tools/*/bin/sdkmanager 2>/dev/null | head -1 || true)"
  if [ -z "$SDKMANAGER" ]; then echo "sdkmanager를 찾을 수 없습니다: $ANDROID_HOME"; exit 1; fi
  export PATH="$(dirname "$SDKMANAGER"):$PATH"
fi
export PATH="$ANDROID_HOME/platform-tools:$PATH"
echo "ANDROID_HOME=$ANDROID_HOME / sdkmanager=$(command -v sdkmanager)"

echo "== [1/5] Android SDK (platform-tools, android-36, build-tools 36.0.0) =="
( yes | sdkmanager --licenses > /dev/null 2>&1 || true )
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" | tail -5

echo "== [2/5] npm 의존성 설치 =="
npm install --no-audit --no-fund

echo "== [3/5] android/ 확인 + 템플릿 적용 + cap sync =="
if [ ! -f android/app/src/main/AndroidManifest.xml ]; then
  echo "android/ 플랫폼 폴더가 없어 새로 생성합니다."
  npx cap add android
fi
node scripts/apply-android-templates.mjs
npx cap sync android
chmod +x android/gradlew

echo "== [4/5] 디버그 APK 빌드 =="
( cd android && ./gradlew assembleDebug --no-daemon --stacktrace )

if [ "${BUILD_RELEASE_AAB:-false}" = "true" ] && [ -n "${ANDROID_KEYSTORE_BASE64:-}" ]; then
  echo "== [5/5] 릴리스 AAB 빌드 (서명 포함) =="
  KS_PATH="${RUNNER_TEMP:-/tmp}/release.keystore"
  printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 -d > "$KS_PATH"
  ( cd android && ./gradlew bundleRelease --no-daemon --stacktrace \
      -Pandroid.injected.signing.store.file="$KS_PATH" \
      -Pandroid.injected.signing.store.password="$ANDROID_KEYSTORE_PASSWORD" \
      -Pandroid.injected.signing.key.alias="$ANDROID_KEY_ALIAS" \
      -Pandroid.injected.signing.key.password="$ANDROID_KEY_PASSWORD" )
  rm -f "$KS_PATH"
else
  echo "== [5/5] 릴리스 AAB 건너뜀 (build_release_aab 미체크 또는 키스토어 시크릿 없음) =="
fi

echo "빌드 완료:"
ls -lh android/app/build/outputs/apk/debug/app-debug.apk || true
