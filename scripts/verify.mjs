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
  assert(html.includes('ca-app-pub-7354027962185024/3231724333'), '실제 배너 광고 단위 ID 없음');
  assert(html.includes('ca-app-pub-7354027962185024/2632958535'), '실제 보상형 광고 단위 ID 없음');
  assert(!html.includes('ca-app-pub-3940256099942544/6300978111'), '배너 테스트 ID 잔존');
  assert(!html.includes('ca-app-pub-3940256099942544/5224354917'), '보상형 테스트 ID 잔존');
  assert(!html.includes('TODO_REAL_AD_ID'), 'TODO_REAL_AD_ID 잔존');
  return `${(html.length / 1024).toFixed(1)} KB`;
});

check('AdMob 실제 ID · 테스트/릴리스 자동 분기(admob-build-mode.js)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  // 실제 광고 단위 ID 2종 + 앱 ID 참고 주석
  assert(html.includes("bannerAdId: 'ca-app-pub-7354027962185024/3231724333'"), 'bannerAdId 실제 ID 아님');
  assert(html.includes("rewardedAdId: 'ca-app-pub-7354027962185024/2632958535'"), 'rewardedAdId 실제 ID 아님');
  assert(html.includes('ca-app-pub-7354027962185024~5300172833'), '앱 ID 참고 주석 없음');
  // isTesting 은 빌드 타입 오버레이가 정의한 window.PRISM_ADMOB_IS_TESTING 을 따르고, 없으면 안전하게 true
  assert(html.includes('<script src="admob-build-mode.js"></script>'), 'admob-build-mode.js 로드 없음');
  assert(
    html.indexOf('<script src="admob-build-mode.js"></script>') < html.indexOf('<script id="prism-admob-native">'),
    'admob-build-mode.js 가 네이티브 브리지보다 먼저 로드되지 않음'
  );
  assert(
    html.includes("isTesting: (typeof window.PRISM_ADMOB_IS_TESTING === 'boolean') ? window.PRISM_ADMOB_IS_TESTING : true,"),
    'isTesting 분기식 없음'
  );
  assert(html.includes('await AdMob.initialize({ initializeForTesting: !!ADMOB_CONFIG.isTesting });'), 'initialize(initializeForTesting) 연결 없음');
  assert(html.includes('isTesting: !!ADMOB_CONFIG.isTesting'), 'showBanner/prepareRewardVideoAd isTesting 연결 없음');
  // 기본(www = main assets)은 안전하게 테스트, debug 오버레이 true, release 오버레이 false
  const modeOf = (rel) => {
    const p = path.join(ROOT, rel);
    assert(fs.existsSync(p), `누락: ${rel}`);
    const t = fs.readFileSync(p, 'utf8');
    const m = t.match(/window\.PRISM_ADMOB_IS_TESTING\s*=\s*(true|false)\s*;/);
    assert(m, `${rel}: window.PRISM_ADMOB_IS_TESTING 정의 없음`);
    return m[1];
  };
  const def = modeOf('www/admob-build-mode.js');
  const dbg = modeOf('android/app/src/debug/assets/public/admob-build-mode.js');
  const rel = modeOf('android/app/src/release/assets/public/admob-build-mode.js');
  assert(def === 'true', 'www 기본값은 true(테스트)여야 안전');
  assert(dbg === 'true', 'debug 오버레이가 true가 아님 — 디버그 APK에서 실제 광고 위험');
  assert(rel === 'false', 'release 오버레이가 false가 아님 — 릴리스 AAB에서 실제 광고 미노출');
  return 'banner_bottom / rewarded_continue / app ID · debug=true · release=false';
});

check('하단 배너 — BANNER(320×50) + 동적 배너 높이(--ad-banner-h, fallback 76px)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  assert(html.includes("adSize: 'BANNER'"), "adSize: 'BANNER' 없음");
  assert(!html.includes("adSize: 'ADAPTIVE_BANNER'"), 'ADAPTIVE_BANNER 잔존');
  assert(html.includes("'bannerAdSizeChanged'"), 'bannerAdSizeChanged(SizeChanged) 리스너 없음');
  assert(html.includes("'bannerAdLoaded'"), 'bannerAdLoaded(Loaded) 리스너 없음');
  assert(html.includes('--ad-banner-h, 76px'), 'CSS fallback var(--ad-banner-h, 76px) 없음');
  assert(html.includes('calc(var(--ad-banner-h, 76px) + var(--safe-b) + 4px)'), '하단 여백 calc 공식(+4px) 없음');
  assert(html.includes('bannerFallbackHeightPx: 76'), '기본 안전 여백 76px 설정 없음');
  assert(html.includes("position: 'BOTTOM_CENTER'"), 'BOTTOM_CENTER 위치 없음');
  return 'BANNER · SizeChanged/Loaded · 76px fallback + safe-area + 4px';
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

check('v4 레이아웃 — 가로 꽉 찬 게임판(가변 논리 높이 LH) + 슬림 HUD/조작 바', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  // --- CSS: 좌우 여백 0 + 컴팩트 HUD/조작 바 + 배너 위 4px ---
  assert(/\.layout \{[^}]*padding: 4px 0 0;/.test(html), '.layout 좌우 패딩 0 (padding: 4px 0 0) 아님');
  assert(/\.cabinet \{[^}]*border-left: 0;\s*border-right: 0;/.test(html), '.cabinet 모바일 좌우 테두리 제거 없음');
  assert(/\.hud \{[^}]*padding: 2px 8px;/.test(html), '.hud 슬림 패딩(2px 8px) 없음');
  assert(/\.stage-col \{[^}]*gap: 4px;/.test(html), '.stage-col gap 4px 아님');
  assert(/\.pad-btn \{[^}]*min-height: 44px;/.test(html), '.pad-btn 44px 아님');
  assert(/\.launch-btn \{[^}]*min-height: 44px;/.test(html), '.launch-btn 44px 아님');
  // --- JS: 동적 논리 높이 ---
  assert(html.includes('const VW = 360;'), 'VW=360 없음');
  assert(!html.includes('const VH = 560;'), '고정 VH=560 잔존');
  assert(html.includes('const VH_MIN = 420;') && html.includes('const VH_MAX = 720;'), 'LH clamp(420,720) 없음');
  assert(html.includes('const PADDLE_GAP = 36;'), 'PADDLE_GAP=36 없음');
  assert(html.includes('LH = Math.max(VH_MIN, Math.min(VH_MAX, Math.round(VW * rh / rw)));'), 'LH 동적 계산식 없음');
  assert(html.includes('paddle.y = LH - PADDLE_GAP;'), '패들 y = LH - 36 동기화 없음');
  assert(html.includes('const sy = ch / LH;') && html.includes('const oy = (ch - LH * scale) / 2;'), 'render 등비 스케일(LH) 아님');
  assert(html.includes('if (b.y - b.r > LH + 10)'), '바닥 아웃 LH 기준 아님');
  assert(html.includes('if (d.y > LH + 24)'), '아이템 제거 LH 기준 아님');
  assert(html.includes('const scale = Math.min(rect.width / VW, rect.height / LH);'), '드래그 좌표 LH 기준 아님');
  // v3 의 등비(균일) 스케일 유지: sx/sy 를 따로 곱하는 비등비 스케일 금지
  assert(!/ctx\.scale\(sx,\s*sy\)/.test(html), '비등비 스케일(찌그러짐) 발견');
  assert(html.includes('ctx.scale(scale, scale);'), '균일 스케일 없음');

  // --- 3가지 비율에서 실제 레이아웃 수치 검증 (CSS 수치를 읽어 계산) ---
  const px = (re, name) => { const m = html.match(re); assert(m, name + ' 파싱 실패'); return parseFloat(m[1]); };
  const layoutPadTop = px(/\.layout \{[^}]*padding: (\d+)px 0 0;/, '.layout padding-top');
  const hudPadY = px(/\.hud \{[^}]*padding: (\d+)px \d+px;/, '.hud padding-y');
  const iconBtn = px(/\.icon-btn \{[^}]*height: (\d+)px;/, '.icon-btn height');
  const padBtn = px(/\.pad-btn \{[^}]*min-height: (\d+)px;/, '.pad-btn min-height');
  const launchBtn = px(/\.launch-btn \{[^}]*min-height: (\d+)px;/, '.launch-btn min-height');
  const gapStage = px(/\.stage-col \{[^}]*gap: (\d+)px;/, '.stage-col gap');
  const bannerSlotH = px(/\.banner-slot \{[^}]*height: (\d+)px;/, '.banner-slot height');
  const hudH = Math.max(iconBtn, 30) + hudPadY * 2 + 2;      // 내용 + 상하 패딩 + 테두리 1px×2
  const controlsH = Math.max(padBtn, launchBtn);
  assert(hudH <= 50, `HUD 높이 ${hudH}px > 50px`);
  assert(controlsH >= 44 && controlsH <= 46, `조작 바 높이 ${controlsH}px (44~46 기대)`);
  const VW = 360, LH_MIN = 420, LH_MAX = 720;
  const clampLH = (w, h) => Math.max(LH_MIN, Math.min(LH_MAX, Math.round(VW * h / w)));
  const calc = (w, h, native) => {
    const safeT = native ? 28 : 0, safeB = native ? 16 : 0, adH = native ? 50 : 0;
    // 캔버스 높이: 화면 높이 − (세이프영역 + 배너 여백 + 레이아웃 패딩 + HUD + 조작바 + 간격 + [웹 미리보기 배너 자리]) − cabinet 상하 테두리 3px
    const stageGaps = native ? 2 : 3; // hud / cabinet / controls [/ bannerSlot]
    const fixed = safeT + layoutPadTop + hudH + controlsH + gapStage * stageGaps + (native ? (adH + safeB + 4) : bannerSlotH) + 3;
    const ch = h - fixed;
    const lh = clampLH(w, ch);
    return { w, h, ch, lh, scale: Math.min(w / VW, ch / lh) };
  };
  const web = [[1080, 1920], [600, 960], [412, 915]].map(([w, h]) => calc(w, h, false));
  const native = [[1080, 1920], [600, 960], [412, 915]].map(([w, h]) => calc(w, h, true));
  for (const r of web.concat(native)) {
    assert(r.ch >= 400, `${r.w}×${r.h}: 게임판 높이 ${r.ch}px 너무 작음`);
    assert(r.lh >= LH_MIN && r.lh <= LH_MAX, `${r.w}×${r.h}: LH ${r.lh} 범위 밖`);
    const drawnW = VW * r.scale;
    assert(Math.abs(drawnW - r.w) <= 1.5, `${r.w}×${r.h}: 좌우 여백 ${(r.w - drawnW).toFixed(1)}px (0 기대)`);
    assert(Math.abs(r.lh * r.scale - r.ch) <= 3, `${r.w}×${r.h}: 상하 여백 ${(r.ch - r.lh * r.scale).toFixed(1)}px`);
  }
  const fmt = (r) => `${r.w}×${r.h}→LH ${r.lh}(여백 ${(r.w - VW * r.scale).toFixed(1)}px)`;
  // 네이티브: 조작 바가 배너에 가려지지 않는지 — controls bottom ≤ banner top
  for (const [w, h] of [[1080, 1920], [600, 960], [412, 915]]) {
    const safeT = 28, safeB = 16, adH = 50;
    const controlsBottom = h - (adH + safeB + 4);         // .app padding-bottom 공식
    const bannerTop = h - safeB - adH;                     // 배너가 내비게이션 바 위에 붙는 최악의 경우
    assert(controlsBottom <= bannerTop - 3, `${w}×${h}: 조작 바(${controlsBottom})가 배너(${bannerTop})에 가려짐`);
  }
  return `HUD ${hudH}px · 조작 바 ${controlsH}px · 웹 ${web.map(fmt).join(' / ')} · 네이티브 ${native.map(fmt).join(' / ')}`;
});

check('버전 1.0.4 (versionCode 5)', () => {
  const gradle = fs.readFileSync(path.join(ROOT, 'android', 'app', 'build.gradle'), 'utf8');
  assert(/versionCode\s+5\b/.test(gradle), 'versionCode 5 아님');
  assert(/versionName\s+["']1\.0\.4["']/.test(gradle), 'versionName 1.0.4 아님');
  const pkg = readJson('package.json');
  assert(pkg.version === '1.0.4', 'package.json version');
  const lock = readJson('package-lock.json');
  assert(lock.version === '1.0.4' && lock.packages[''].version === '1.0.4', 'package-lock.json version');
  return 'versionCode 5 · versionName 1.0.4';
});

check('android/ 프로젝트 생성됨', () => {
  const manifest = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  assert(fs.existsSync(manifest), 'android/app/src/main/AndroidManifest.xml 없음 — setup-android.sh 실행 필요');
  const text = fs.readFileSync(manifest, 'utf8');
  assert(text.includes('android.permission.INTERNET'), 'INTERNET 권한');
  assert(text.includes('android.permission.ACCESS_NETWORK_STATE'), 'ACCESS_NETWORK_STATE 권한');
  assert(text.includes('com.google.android.gms.permission.AD_ID'), 'AD_ID 권한');
  assert(text.includes('com.google.android.gms.ads.APPLICATION_ID'), 'AdMob APPLICATION_ID meta-data');
  assert(text.includes('ca-app-pub-7354027962185024~5300172833'), 'AdMob 실제 앱 ID 아님');
  assert(!text.includes('ca-app-pub-3940256099942544~3347511713'), 'AdMob 테스트 앱 ID 잔존');
  assert(!text.includes('TODO_REAL_AD_ID'), 'TODO_REAL_AD_ID 잔존');
  return '매니페스트 권한 3종 + APPLICATION_ID(실제 앱 ID) 확인';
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

check('개인정보처리방침 — 개발자 윤 팩토리 · 이메일 · 시행일 2026-12-23 (빈칸 0)', () => {
  const text = fs.readFileSync(path.join(ROOT, 'docs', 'privacy-policy.html'), 'utf8');
  for (const ph of ['[개발자명]', '[이메일 주소]', '[시행일', 'fill in developer name', 'fill in contact email']) {
    assert(!text.includes(ph), `플레이스홀더 잔존: ${ph}`);
  }
  assert(text.includes('윤 팩토리'), '개발자명 윤 팩토리 없음');
  assert(text.includes('hobangme@gmail.com'), '이메일 hobangme@gmail.com 없음');
  assert((text.match(/2026-12-23/g) || []).length >= 4, '시행일/최종수정일 2026-12-23 반영 부족');
  return '개발자 윤 팩토리 · hobangme@gmail.com · 2026-12-23';
});

check('docs/app-ads.txt (AdMob 필수 — google.com, pub-7354027962185024)', () => {
  const p = path.join(ROOT, 'docs', 'app-ads.txt');
  assert(fs.existsSync(p), '누락');
  const line = fs.readFileSync(p, 'utf8').trim();
  assert(line === 'google.com, pub-7354027962185024, DIRECT, f08c47fec0942fa0', `내용 불일치: ${line}`);
  return line;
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
