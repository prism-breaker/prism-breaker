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

// Google 공식 Android 테스트 앱 ID. 출시 전 본인 AdMob 앱 ID 로 교체: TODO_REAL_AD_ID
const ADMOB_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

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
    '\n\n        <!-- ★ AdMob 앱 ID (Google 공식 테스트 ID). 출시 전 본인 AdMob 앱 ID 로 교체: TODO_REAL_AD_ID -->\n' +
    '        <meta-data\n' +
    '            android:name="com.google.android.gms.ads.APPLICATION_ID"\n' +
    `            android:value="${ADMOB_TEST_APP_ID}" />\n`;
  manifest = manifest.slice(0, gtIdx + 1) + meta + manifest.slice(gtIdx + 1);
  manifestChanged = true;
  ok('AdMob APPLICATION_ID meta-data 추가 (테스트 ID — 출시 전 TODO_REAL_AD_ID 교체 필요)');
} else {
  ok('AdMob APPLICATION_ID meta-data 이미 존재');
}

if (manifestChanged) fs.writeFileSync(MANIFEST, manifest, 'utf8');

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

console.log('\n  남은 출시 전 작업 (편집기에서 "TODO_REAL_AD_ID" 검색):');
for (const [name, count] of todoHits) {
  console.log(`   - ${name}: TODO_REAL_AD_ID ${count}곳`);
}
console.log('   → 실제 AdMob ID 로 바꾸고 www/index.html 의 isTesting 을 false 로 바꾼 뒤 `npx cap sync android`\n');
