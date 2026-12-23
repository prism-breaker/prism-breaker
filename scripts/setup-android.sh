#!/usr/bin/env bash
# =============================================================================
# 프리즘 브레이커 — Android 프로젝트 준비 스크립트 (한 번에 실행)
# -----------------------------------------------------------------------------
#   usage:  bash scripts/setup-android.sh
#   하는 일:
#     1) Node 22+ / npm 확인
#     2) npm install
#     3) npx cap add android  (android/ 가 없거나 깨졌을 때만)
#     4) 아이콘·스플래시·매니페스트·ProGuard 적용 (scripts/apply-android-templates.mjs)
#     5) npx cap sync android
#   GitHub Codespaces / GitHub Actions / PC(Git Bash·WSL·macOS·Linux) 에서 동작합니다.
# =============================================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

say() { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }
ok()  { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
warn(){ printf '\033[1;33m! %s\033[0m\n' "$*"; }

say "1/6  Node.js / npm 확인"
if ! command -v node >/dev/null 2>&1; then
  echo "✗ Node.js 가 없습니다. Node 22 LTS 이상을 설치하세요: https://nodejs.org" >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
echo "    node $(node -v)  /  npm $(npm -v)"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "✗ Capacitor 8 은 Node 22 이상이 필요합니다. Node 22 LTS 이상으로 올려 주세요." >&2
  exit 1
fi
ok "Node 버전 확인"

say "2/6  npm install"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi
ok "패키지 설치 완료 (node_modules)"

say "3/6  Android 플랫폼 폴더 확인 (npx cap add android)"
if [ ! -f android/app/src/main/AndroidManifest.xml ]; then
  if [ -d android ]; then
    BACKUP="android.bak.$(date +%Y%m%d%H%M%S)"
    warn "android/ 폴더가 있지만 Capacitor 프로젝트가 아닙니다. '$BACKUP' 으로 백업 후 새로 만듭니다."
    mv android "$BACKUP"
  fi
  npx cap add android
  ok "android/ 프로젝트 생성 완료"
else
  ok "이미 생성된 android/ 프로젝트를 그대로 사용합니다"
fi

say "4/6  아이콘·스플래시·매니페스트·ProGuard 적용"
node scripts/apply-android-templates.mjs

say "5/6  웹 자산 동기화 (npx cap sync android)"
npx cap sync android
ok "www/index.html → android/app/src/main/assets/public 복사 완료"

say "6/6  마무리 확인"
SDK_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -n "$SDK_HOME" ]; then
  ok "Android SDK 감지: $SDK_HOME"
else
  warn "ANDROID_HOME 이 없습니다 — Android Studio 또는 GitHub Actions 에서 빌드하세요."
fi

cat <<'EOT'

────────────────────────────────────────────────────────────────────────────
 다음 단계
   1) PC 라면      : npm run cap:open         → Android Studio 로 android/ 열기
      GitHub Actions: 저장소에 push → Actions 탭 → "Build Android App" → Run workflow
   2) AdMob 설정   : 실제 ID 3종 반영 완료 (2026-12-23)
        · 디버그 APK(assembleDebug)  → 테스트 광고 (android/app/src/debug/assets/public/admob-build-mode.js = true)
        · 릴리스 AAB(bundleRelease)  → 실제 광고  (android/app/src/release/assets/public/admob-build-mode.js = false)
      변경 시:  npm run build:prep  (apply-android-templates.mjs + cap sync)
   3) 릴리스 서명·AAB·스토어 업로드: README-EASY.md 참고
────────────────────────────────────────────────────────────────────────────
EOT
