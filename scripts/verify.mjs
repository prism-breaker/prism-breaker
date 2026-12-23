#!/usr/bin/env node
// =============================================================================
// 프리즘 브레이커 — 프로젝트 자체 점검 스크립트 (빌드 없이 빠르게 확인)
//   사용:  node scripts/verify.mjs   (또는 npm run verify)
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let errors = 0;

function check(name, fn) {
  try {
    const detail = fn();
    console.log(`  ✓ ${name}${detail ? ' — ' + detail : ''}`);
  } catch (err) {
    errors += 1;
    console.error(`  ✗ ${name} — ${err.message}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}
function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert(buf.slice(1, 4).toString('ascii') === 'PNG', 'PNG 시그니처가 아닙니다');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

console.log('\n프리즘 브레이커 Android 프로젝트 자체 점검\n');

check('package.json 파싱 + Capacitor 4종 의존성', () => {
  const pkg = readJson('package.json');
  for (const dep of ['@capacitor/core', '@capacitor/cli', '@capacitor/android', '@capacitor-community/admob']) {
    assert(pkg.dependencies && pkg.dependencies[dep], `${dep} 누락`);
  }
  for (const s of ['cap:sync', 'cap:open', 'build:prep']) {
    assert(pkg.scripts && pkg.scripts[s], `scripts.${s} 누락`);
  }
  return `core ${pkg.dependencies['@capacitor/core']} / admob ${pkg.dependencies['@capacitor-community/admob']}`;
});

check('capacitor.config.json 값', () => {
  const cfg = readJson('capacitor.config.json');
  assert(cfg.appId === 'com.yunho.prismbreaker', 'appId');
  assert(cfg.appName === '프리즘 브레이커', 'appName');
  assert(cfg.webDir === 'www', 'webDir');
  assert(cfg.android && cfg.android.allowMixedContent === false, 'allowMixedContent: false');
  assert(String(cfg.android.backgroundColor).toLowerCase() === '#0c1020', 'android.backgroundColor');
  return `${cfg.appId} · ${cfg.appName} · webDir=${cfg.webDir}`;
});

check('www/index.html — 게임 본체 + AdMob 네이티브 브리지', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  assert(html.includes('window.PrismAdBridge'), 'PrismAdBridge 없음');
  assert(html.includes('id="prism-admob-native"'), '네이티브 브리지 스크립트 없음');
  assert(html.includes('isNativePlatform'), 'isNativePlatform 분기 없음');
  assert(html.includes('ca-app-pub-3940256099942544/6300978111'), '배너 테스트 ID 없음');
  assert(html.includes('ca-app-pub-3940256099942544/5224354917'), '보상형 테스트 ID 없음');
  assert(html.includes('TODO_REAL_AD_ID'), 'TODO_REAL_AD_ID 표시 없음');
  return `${(html.length / 1024).toFixed(1)} KB`;
});

check('하단 배너 — BANNER(320×50) + 동적 배너 높이(--ad-banner-h, fallback 76px)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  assert(html.includes("adSize: 'BANNER'"), "adSize: 'BANNER' 없음");
  assert(!html.includes("adSize: 'ADAPTIVE_BANNER'"), 'ADAPTIVE_BANNER 잔존');
  assert(html.includes("'bannerAdSizeChanged'"), 'bannerAdSizeChanged(SizeChanged) 리스너 없음');
  assert(html.includes("'bannerAdLoaded'"), 'bannerAdLoaded(Loaded) 리스너 없음');
  assert(html.includes('--ad-banner-h, 76px'), 'CSS fallback var(--ad-banner-h, 76px) 없음');
  assert(html.includes('calc(var(--ad-banner-h, 76px) + var(--safe-b) + 14px)'), '하단 여백 calc 공식 없음');
  assert(html.includes('bannerFallbackHeightPx: 76'), '기본 안전 여백 76px 설정 없음');
  assert(html.includes("position: 'BOTTOM_CENTER'"), 'BOTTOM_CENTER 위치 없음');
  return 'BANNER · SizeChanged/Loaded · 76px fallback + safe-area + 14px';
});

check('게임 템포 1.5배속(GAME_SPEED) + 소리 버튼 라벨', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  assert(html.includes('const GAME_SPEED = 1.5;'), 'GAME_SPEED = 1.5 없음');
  assert(html.includes('speed: 380 * GAME_SPEED'), '패들 속도 1.5배 아님');
  assert(html.includes('vy: 112 * GAME_SPEED'), '낙하 아이템 속도 1.5배 아님');
  assert(html.includes('vy: -520 * GAME_SPEED'), '레이저 속도 1.5배 아님');
  assert(/function baseSpeed\(\)[\s\S]*?\* GAME_SPEED;/.test(html), 'baseSpeed 1.5배 아님');
  assert(html.includes('const ballSubSteps = Math.max(1, Math.min(8, Math.ceil((targetSp * dt) / 6)));'), '터널링 방지 서브스텝 없음');
  // 최고속(캡 560×1.5=840 px/s) × 최대 dt 0.05s = 42px → 7분할(≤8), 스텝당 6px 이하
  const maxStepPx = 560 * 1.5 * 0.05;
  const needSteps = Math.ceil(maxStepPx / 6);
  assert(needSteps <= 8, `서브스텝 상한 부족: 최고속에서 ${needSteps}분할 필요`);
  assert(maxStepPx / needSteps <= 6 + 1e-9, '스텝당 6px 초과');
  assert(html.includes('<span>소리</span><span>'), '소리 버튼 라벨(소리 ON/OFF) 없음');
  return '공 262→393(스테이지1)·471→706.5(스테이지20)·캡 560→840 px/s, 패들 380→570, 아이템 112→168, 최고속 저프레임 7분할(≤8)';
});

check('버전 1.0.2 (versionCode 3)', () => {
  const gradle = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
  assert(/versionCode\s+3\b/.test(gradle), 'versionCode 3 아님');
  assert(/versionName\s+["']1\.0\.2["']/.test(gradle), 'versionName 1.0.2 아님');
  const pkg = readJson('package.json');
  assert(pkg.version === '1.0.2', 'package.json version');
  const lock = readJson('package-lock.json');
  assert(lock.version === '1.0.2' && lock.packages[''].version === '1.0.2', 'package-lock.json version');
  return 'versionCode 3 · versionName 1.0.2';
});

check('android/ 프로젝트 생성됨', () => {
  const manifest = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  assert(fs.existsSync(manifest), 'android/app/src/main/AndroidManifest.xml 없음 — setup-android.sh 실행 필요');
  const text = fs.readFileSync(manifest, 'utf8');
  assert(text.includes('android.permission.INTERNET'), 'INTERNET 권한');
  assert(text.includes('android.permission.ACCESS_NETWORK_STATE'), 'ACCESS_NETWORK_STATE 권한');
  assert(text.includes('com.google.android.gms.permission.AD_ID'), 'AD_ID 권한');
  assert(text.includes('com.google.android.gms.ads.APPLICATION_ID'), 'AdMob APPLICATION_ID meta-data');
  assert(text.includes('ca-app-pub-3940256099942544~3347511713'), 'AdMob 테스트 앱 ID');
  return '매니페스트 권한 3종 + APPLICATION_ID 확인';
});

check('mipmap 아이콘 해상도 (mdpi 48 ~ xxxhdpi 192)', () => {
  const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const res = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
  const parts = [];
  for (const [d, px] of Object.entries(sizes)) {
    for (const name of ['ic_launcher.png', 'ic_launcher_round.png']) {
      const p = path.join(res, `mipmap-${d}`, name);
      assert(fs.existsSync(p), `누락: mipmap-${d}/${name}`);
      const { w, h } = pngSize(p);
      assert(w === px && h === px, `mipmap-${d}/${name} ${w}x${h} (기대 ${px}x${px})`);
    }
    parts.push(`${d} ${px}`);
  }
  return parts.join(' / ');
});

check('adaptive icon + 스플래시', () => {
  const res = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
  assert(fs.existsSync(path.join(res, 'mipmap-anydpi-v26', 'ic_launcher.xml')), 'adaptive ic_launcher.xml');
  assert(fs.existsSync(path.join(res, 'drawable-port-xxxhdpi', 'splash.png')), '스플래시 이미지');
  return 'anydpi-v26 + splash 포함';
});

check('docs/privacy-policy.html (GitHub Pages 배포용)', () => {
  const p = path.join(ROOT, 'docs', 'privacy-policy.html');
  assert(fs.existsSync(p), '누락');
  const text = fs.readFileSync(p, 'utf8');
  assert(text.includes('개인정보처리방침'), '방침 내용');
  return `${(text.length / 1024).toFixed(1)} KB`;
});

check('.github/workflows/build-android.yml 존재', () => {
  const p = path.join(ROOT, '.github', 'workflows', 'build-android.yml');
  assert(fs.existsSync(p), '누락');
  const text = fs.readFileSync(p, 'utf8');
  // 워크플로우는 scripts/ci-android-build.sh 를 호출하고, 그 안에서 assembleDebug / bundleRelease 를 실행한다.
  const buildScript = fs.readFileSync(path.join(ROOT, 'scripts', 'ci-android-build.sh'), 'utf8');
  assert(text.includes('ci-android-build.sh'), 'ci-android-build.sh 호출 없음');
  assert(text.includes('app-debug.apk'), 'debug APK 업로드 경로 없음');
  assert(buildScript.includes('assembleDebug'), 'assembleDebug 단계 없음');
  assert(buildScript.includes('bundleRelease'), 'bundleRelease 단계 없음');
  return 'debug APK + release AAB 워크플로우';
});

if (errors > 0) {
  console.error(`\n✗ 점검 실패 ${errors}건\n`);
  process.exit(1);
}
console.log('\n✓ 모든 점검 통과\n');
