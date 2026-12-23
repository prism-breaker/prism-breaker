#!/usr/bin/env node
// =============================================================================
// 프리즘 브레이커 — android/ 프로젝트에 템플릿(아이콘·스플래시·매니페스트·ProGuard)을 적용
// -----------------------------------------------------------------------------
// 사용:  node scripts/apply-android-templates.mjs
//   · 여러 번 실행해도 안전(idempotent)합니다.
//   · android/ 폴더가 아직 없으면 `npx cap add android` 를 먼저 실행하라고 안내합니다.
//   · npx cap add android 로 프로젝트를 새로 만든 뒤에는 항상 이 스크립트만 다시 돌리면
//     아이콘·매니페스트가 원래대로 돌아가지 않고 유지됩니다.
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const TPL = path.join(ROOT, 'android-templates');
const ANDROID = path.join(ROOT, 'android');
const MAIN = path.join(ANDROID, 'app', 'src', 'main');
const MANIFEST = path.join(MAIN, 'AndroidManifest.xml');
const RES = path.join(MAIN, 'res');

// 프리즘 브레이커 실제 AdMob 앱 ID (2026-12-23 발급). www/index.html 의 광고 단위 ID 와 함께 사용.
const ADMOB_APP_ID = 'ca-app-pub-7354027962185024~5300172833';
// 실제 광고 단위 ID (www/index.html 의 ADMOB_CONFIG 와 동일해야 함 — verify.mjs 가 대조)
const ADMOB_BANNER_ID = 'ca-app-pub-7354027962185024/3231724333';
const ADMOB_REWARDED_ID = 'ca-app-pub-7354027962185024/2632958535';

function ok(msg) { console.log('  ✓ ' + msg); }
function info(msg) { console.log('  · ' + msg); }
function fail(msg) {
  console.error('\n  ✗ ' + msg);
  process.exit(1);
}

if (!fs.existsSync(MANIFEST)) {
  fail(
    'android/app/src/main/AndroidManifest.xml 이 없습니다.\n' +
      '    먼저 `npm install && npx cap add android` 를 실행하거나 `bash scripts/setup-android.sh` 를 이용하세요.'
  );
}

// 1) res 오버레이 복사 (mipmap 아이콘 · adaptive icon · 스플래시 · 색상)
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

const tplRes = path.join(TPL, 'res');
if (!fs.existsSync(tplRes)) fail('android-templates/res 폴더가 없습니다.');
copyDir(tplRes, RES);
ok('아이콘·스플래시·adaptive icon 리소스 → android/app/src/main/res');

// 사용하지 않는 Capacitor 기본 로고 벡터 정리 (남아 있으면 혼동을 줄 수 있음)
for (const rel of ['drawable-v24/ic_launcher_foreground.xml', 'drawable/ic_launcher_background.xml']) {
  const p = path.join(RES, rel);
  if (fs.existsSync(p)) {
    fs.rmSync(p);
    info('기본 Capacitor 로고 리소스 제거: res/' + rel);
  }
}

// 2) ProGuard 규칙
const proguardSrc = path.join(TPL, 'proguard-rules.pro');
if (fs.existsSync(proguardSrc)) {
  fs.copyFileSync(proguardSrc, path.join(ANDROID, 'app', 'proguard-rules.pro'));
  ok('android/app/proguard-rules.pro (AdMob + Capacitor 호환 규칙)');
}

// 3) AndroidManifest.xml — 권한 + AdMob App ID meta-data
let manifest = fs.readFileSync(MANIFEST, 'utf8');
let manifestChanged = false;

const wantedPermissions = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'com.google.android.gms.permission.AD_ID',
];
const missingPermissions = wantedPermissions.filter((perm) => {
  const re = new RegExp(`android:name=["']${perm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`);
  return !re.test(manifest);
});

if (missingPermissions.length > 0) {
  const block =
    '\n    <!-- AdMob: 네트워크 상태 확인 + Android 13+ 광고 ID (자동 추가) -->\n' +
    missingPermissions.map((p) => `    <uses-permission android:name="${p}" />`).join('\n') +
    '\n';
  const closeIdx = manifest.lastIndexOf('</manifest>');
  if (closeIdx === -1) fail('AndroidManifest.xml 에서 </manifest> 를 찾지 못했습니다.');
  manifest = manifest.slice(0, closeIdx) + block + manifest.slice(closeIdx);
  manifestChanged = true;
  ok('권한 추가: ' + missingPermissions.join(', '));
} else {
  ok('AdMob 권한 3종(INTERNET · ACCESS_NETWORK_STATE · AD_ID) 이미 존재');
}

if (!manifest.includes('com.google.android.gms.ads.APPLICATION_ID')) {
  const appIdx = manifest.indexOf('<application');
  if (appIdx === -1) fail('AndroidManifest.xml 에 <application> 태그가 없습니다.');
  const gtIdx = manifest.indexOf('>', appIdx);
  if (gtIdx === -1) fail('AndroidManifest.xml 의 <application> 태그가 올바르지 않습니다.');
  if (manifest[gtIdx - 1] === '/') fail('<application ... /> 가 self-closing 형태입니다. 직접 확인해 주세요.');

  const meta =
    '\n\n        <!-- ★ AdMob 앱 ID — 프리즘 브레이커 실제 앱 ID (2026-12-23 발급) -->\n' +
    '        <meta-data\n' +
    '            android:name="com.google.android.gms.ads.APPLICATION_ID"\n' +
    `            android:value="${ADMOB_APP_ID}" />\n`;
  manifest = manifest.slice(0, gtIdx + 1) + meta + manifest.slice(gtIdx + 1);
  manifestChanged = true;
  ok('AdMob APPLICATION_ID meta-data 추가 (실제 앱 ID)');
} else {
  ok('AdMob APPLICATION_ID meta-data 이미 존재');
}

if (manifestChanged) fs.writeFileSync(MANIFEST, manifest, 'utf8');

// 3-2) AdMob 테스트/릴리스 자동 분기 — Gradle 빌드 타입별 에셋 오버레이
//      · 동일 경로(assets/public/admob-build-mode.js)를 빌드 타입 폴더가 덮어쓴다.
//        debug  → window.PRISM_ADMOB_IS_TESTING = true  (테스트 광고 단위만 요청 — 무효 트래픽 방지)
//        release → window.PRISM_ADMOB_IS_TESTING = false (실제 광고 단위 요청)
const buildModeFiles = [
  {
    rel: path.join(ANDROID, 'app', 'src', 'debug', 'assets', 'public', 'admob-build-mode.js'),
    value: 'true',
    note: '디버그 빌드(assembleDebug / app-debug.apk) 전용 — AdMob 테스트 광고 모드',
  },
  {
    rel: path.join(ANDROID, 'app', 'src', 'release', 'assets', 'public', 'admob-build-mode.js'),
    value: 'false',
    note: '릴리스 빌드(bundleRelease / app-release.aab) 전용 — AdMob 실제 광고 모드',
  },
];
for (const f of buildModeFiles) {
  const body =
    `// =============================================================================\n` +
    `// ${f.note}\n` +
    `// -----------------------------------------------------------------------------\n` +
    `// window.PRISM_ADMOB_IS_TESTING = ${f.value}  (www/index.html 의 ADMOB_CONFIG.isTesting 으로 연결)\n` +
    `//   ${f.value === 'true' ? 'isTesting=true → @capacitor-community/admob 이 Google 공식 테스트 광고 단위로 요청 (실제 광고 노출 없음)' : 'isTesting=false → www/index.html 의 실제 광고 단위 ID 로 요청'}\n` +
    `// =============================================================================\n` +
    `window.PRISM_ADMOB_IS_TESTING = ${f.value};\n`;
  if (!fs.existsSync(f.rel) || fs.readFileSync(f.rel, 'utf8') !== body) {
    fs.mkdirSync(path.dirname(f.rel), { recursive: true });
    fs.writeFileSync(f.rel, body, 'utf8');
    ok(`AdMob 빌드 모드 오버레이 생성: ${path.relative(ROOT, f.rel)} (isTesting=${f.value})`);
  } else {
    ok(`AdMob 빌드 모드 오버레이 유지: ${path.relative(ROOT, f.rel)} (isTesting=${f.value})`);
  }
}

// 4) app/build.gradle — 템플릿 기본 versionName("1.0")만 "1.0.0" 으로 승격한다.
//    (출시 후 사용자가 올린 버전 번호/코드는 건드리지 않음)
const appGradle = path.join(ANDROID, 'app', 'build.gradle');
if (fs.existsSync(appGradle)) {
  const before = fs.readFileSync(appGradle, 'utf8');
  const after = before.replace(/versionName\s+(["'])1\.0\1/, 'versionName "1.0.0"');
  if (after !== before) {
    fs.writeFileSync(appGradle, after, 'utf8');
    ok('버전 설정: versionName "1.0.0" (versionCode 1)');
  } else {
    const m = before.match(/versionName\s+["']([^"']+)["']/);
    ok(`버전 설정 유지: versionName ${m ? m[1] : '?'} / versionCode ${(before.match(/versionCode\s+(\d+)/) || [])[1] || '?'}`);
  }
}

// 5) 요약
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const cap = JSON.parse(fs.readFileSync(path.join(ROOT, 'capacitor.config.json'), 'utf8'));
info(`앱 이름: ${cap.appName} / 패키지명(appId): ${cap.appId}`);
info(`Capacitor: core ${pkg.dependencies['@capacitor/core']} · android ${pkg.dependencies['@capacitor/android']} · admob ${pkg.dependencies['@capacitor-community/admob']}`);

const todoHits = [
  ['www/index.html', fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8')],
  ['android/app/src/main/AndroidManifest.xml', fs.readFileSync(MANIFEST, 'utf8')],
].map(([name, text]) => [name, (text.match(/TODO_REAL_AD_ID/g) || []).length]);

console.log('\n  AdMob 설정 상태:');
console.log(`   · 앱 ID     : ${ADMOB_APP_ID} (AndroidManifest.xml)`);
console.log(`   · 배너 단위 : ${ADMOB_BANNER_ID}`);
console.log(`   · 보상형 단위: ${ADMOB_REWARDED_ID}`);
console.log('   · 테스트/릴리스 분기: 디버그 APK(assembleDebug)=isTesting true(테스트 광고) / 릴리스 AAB(bundleRelease)=isTesting false(실제 광고)');
console.log('   · 빌드 타입 오버레이: android/app/src/{debug,release}/assets/public/admob-build-mode.js');
const totalTodo = todoHits.reduce((n, [, c]) => n + c, 0);
if (totalTodo > 0) {
  console.log('\n  ⚠ 남은 출시 전 작업 (편집기에서 "TODO_REAL_AD_ID" 검색):');
  for (const [name, count] of todoHits) {
    console.log(`   - ${name}: TODO_REAL_AD_ID ${count}곳`);
  }
}
console.log('   → 수정 후 `npx cap sync android` 로 www 를 다시 동기화하세요.\n');
