# 프리즘 브레이커 (Prism Breaker) — Android 앱 프로젝트 (Capacitor + AdMob)

Google Play 출시용 **Capacitor + AdMob Android 프로젝트**입니다.
게임은 단일 HTML(`www/index.html`)이며, Android WebView(Capacitor) 안에서 돌고,
광고는 `@capacitor-community/admob` 로 네이티브 AdMob 을 호출합니다.
브라우저(미니앱)에서 열면 기존 **모의 광고 오버레이**가 그대로 동작합니다.

> 처음이시면 **README-EASY.md** 부터 보세요. 이 문서는 개발자/빌드 담당용 상세 설명입니다.

---

## 1. 구성 요약

```
prism-breaker-android/
├── package.json                     # Capacitor 8 + admob 8, 편의 스크립트
├── capacitor.config.json            # appId com.yunho.prismbreaker / appName 프리즘 브레이커 / webDir www
├── www/
│   ├── index.html                   # 게임 본체 + 네이티브 AdMob 브리지 (모의 광고 fallback 포함)
│   └── admob-build-mode.js          # AdMob 테스트/릴리스 기본 플래그 (true=테스트·안전)
├── android/                         # `npx cap add android` 로 생성 후 템플릿 적용 완료 (바로 빌드 가능)
│   ├── app/src/main/AndroidManifest.xml   # 권한 3종 + AdMob APPLICATION_ID (실제 앱 ID)
│   ├── app/src/debug/assets/public/admob-build-mode.js     # 디버그 APK → 테스트 광고 (isTesting=true)
│   ├── app/src/release/assets/public/admob-build-mode.js   # 릴리스 AAB → 실제 광고 (isTesting=false)
│   ├── app/src/main/res/mipmap-*/         # ic_launcher(.png/_round/_foreground) 5해상도
│   ├── app/src/main/res/drawable*/splash.png
│   ├── app/src/main/assets/public/index.html   # www 복사본 (cap sync 산출물)
│   └── gradlew / gradle/wrapper/…         # Gradle 8.14.3 wrapper 포함
├── android-templates/               # android/ 에 적용할 원본 템플릿 (재적용용)
│   ├── AndroidManifest.xml.snippet  # 매니페스트 참고 스니펫 (방향/풀스크린 안내 주석)
│   ├── proguard-rules.pro           # AdMob + Capacitor 호환 ProGuard 규칙
│   ├── key.properties.example       # 릴리스 서명 예시
│   └── res/                         # 아이콘·스플래시·adaptive icon 원본
├── scripts/
│   ├── setup-android.sh             # npm install → cap add → 템플릿 적용 → cap sync (원클릭)
│   ├── apply-android-templates.mjs  # 아이콘·매니페스트·ProGuard·버전 적용 (반복 실행 안전)
│   └── verify.mjs                   # 빌드 없이 프로젝트 자체 점검 (`npm run verify`)
├── docs/
│   ├── privacy-policy.html          # 개인정보처리방침 사본 (GitHub Pages 공개용 — 개발자 윤 팩토리·hobangme@gmail.com·2026-12-23)
│   ├── app-ads.txt                  # AdMob app-ads.txt (google.com, pub-7354027962185024, DIRECT, f08c47fec0942fa0)
│   ├── index.html                   # 방침 링크 페이지
│   └── .nojekyll
├── .github/workflows/build-android.yml   # 클라우드 빌드 (debug APK + 선택 release AAB)
├── README-EASY.md                   # 초간단 5줄 가이드
└── README.md                        # 이 문서
```

### 버전 선택에 대한 메모 (중요)

- 요청서에는 "Capacitor 6/7 계열"로 적혀 있었지만, **2026-08-31부터 Google Play 신규 앱은 targetSdk 36(Android 16) 이상이 필수**입니다.
  Capacitor 7 템플릿의 기본 targetSdk 는 35라 그대로는 Play 심사 제출이 거부됩니다.
  따라서 같은 계열의 상위 안정판인 **Capacitor 8 (`^8.0.0` → 8.7.x)** 과 **@capacitor-community/admob 8 (`^8.0.0` → 8.5.1)** 로 구성했습니다.
  - `compileSdkVersion = 36`, `targetSdkVersion = 36`, `minSdkVersion = 24` (`android/variables.gradle`)
  - AGP 8.13.0 / Gradle 8.14.3 / JDK 21 / Node 22+ / admob 의 Google Mobile Ads SDK 25.4.x
- AdMob 플러그인 API(`showBanner`, `hideBanner`, `prepareRewardVideoAd`, `showRewardVideoAd`, `RewardAdPluginEvents`)는 7.x 와 동일합니다.
- 최신 Capacitor 9(compileSdk 37, AGP 9.x, Node 24+)도 존재하나, 요청 범위(6/7 계열)에서 너무 멀고 AGP 9 전환 리스크가 있어 8 계열로 맞췄습니다.
  나중에 올릴 때는 `npm i @capacitor/core@latest @capacitor/cli@latest @capacitor/android@latest @capacitor-community/admob@latest` 후 `npm run build:prep` 으로 마이그레이션할 수 있습니다.

---

## 2. 빠른 시작

```bash
# 1) 의존성 + 안드로이드 준비 (android/ 가 이미 있으므로 sync 만 수행)
npm install
bash scripts/setup-android.sh        # 또는: npm run build:prep

# 2) 자체 점검
npm run verify

# 3) Android Studio 열기 (PC)
npm run cap:open

# 4) CLI 빌드 (Android SDK + JDK 21 설치된 PC)
npm run android:apk                  # 디버그 APK: android/app/build/outputs/apk/debug/app-debug.apk
npm run android:aab                  # 릴리스 AAB: (서명은 Android Studio 마법사 또는 CI 주입 서명 사용)
```

GitHub Actions 로 빌드: 저장소 push → **Actions → Build Android App (APK / AAB) → Run workflow** → Artifacts 다운로드.

---

## 3. 게임 ↔ AdMob 연동 구조

`www/index.html` 끝에 `<script id="prism-admob-native">` 가 추가되어 있습니다.

```
┌──────────────────────────────────────────────────────────────┐
│ 게임 코드(원본 그대로)                                        │
│   PrismAdBridge.showBanner() / hideBanner() / showRewarded()  │
└───────────────────────────┬──────────────────────────────────┘
                            │ 같은 객체(window.PrismAdBridge)의 메서드만 교체
        ┌───────────────────┴────────────────────┐
        │ 브라우저 / 미니앱                         │ Capacitor Android 앱
        │ window.Capacitor 없음 또는               │ isNativePlatform() === true
        │ isNativePlatform() === false             │ → window.Capacitor.Plugins.AdMob
        ▼                                          ▼
  기존 '모의 광고 오버레이'                 진짜 AdMob 네이티브 광고
  (3초 카운트다운, ovAd)                    showBanner / prepareRewardVideoAd …
```

### 네이티브 브리지가 하는 일

| 메서드 | 동작 |
|---|---|
| `showBanner()` | `AdMob.showBanner({ adId, adSize: 'BANNER'(320×50dp), position: 'BOTTOM_CENTER', margin: 0, isTesting })`. 게임이 `syncUI()` 마다 호출하므로 **중복 호출 방지(상태 머신)** 가 들어 있음. 배너가 표시되면 `html.pb-banner-on` 클래스 + `--ad-banner-h` 로 하단 여백을 `calc(var(--ad-banner-h, 76px) + safe-area-inset-bottom + 4px)` 만큼 확보하고 `resize` 이벤트를 보내 캔버스 크기를 다시 잡음. `bannerAdSizeChanged`(SizeChanged) 리스너가 실제 배너 높이(`info.height`, dp=CSS px)를 받아 `--ad-banner-h` 를 갱신하므로 큰 배너가 떠도 조작 바를 가리지 않음. `bannerAdLoaded` 직후에도 `getBannerSize()` 로 한 번 더 보정하고 resize 재발행. |
| `hideBanner()` | `AdMob.hideBanner()` 후 여백/클래스 해제. 다시 보일 때는 `AdMob.resumeBanner()` 로 복원. 배너 로드 중에 숨김 요청이 오면 로드 완료 후 바로 내림. |
| `showRewarded(placement, onReward)` | `AdMob.prepareRewardVideoAd()` → `AdMob.addListener('onRewardedVideoAdReward')` → `AdMob.showRewardVideoAd()`. 보상은 **정확히 한 번** 지급(`granted` 가드: 리스너 + promise resolve 중 먼저 오는 쪽). 광고를 중간에 닫으면(`REWARDED_AD_CANCELLED`) 보상 없음. 로드 실패 시 토스트 안내. |
| 초기화 | `requestConsentInfo()`(UMP) → 필요 시 `showConsentForm()` → `AdMob.initialize({ initializeForTesting })`. 모든 실패는 경고만 남기고 게임은 계속 진행. |
| 네이티브 문구 정리 | 웹 미리보기 문구("모의 광고 시청", "배너 자리 숨기기/보기", "수익화 미리보기")를 실제 앱 문구로 치환하고 개발자용 패널 설명을 사용자용 안내로 교체. |

### AdMob ID (2026-12-23 실제 발급값 반영 완료) · 테스트/릴리스 자동 분기

| 위치 | 값 |
|---|---|
| `www/index.html` → `ADMOB_CONFIG.bannerAdId` | `ca-app-pub-7354027962185024/3231724333` (`banner_bottom`) |
| `www/index.html` → `ADMOB_CONFIG.rewardedAdId` | `ca-app-pub-7354027962185024/2632958535` (`rewarded_continue`) |
| `android/app/src/main/AndroidManifest.xml` → `APPLICATION_ID` | `ca-app-pub-7354027962185024~5300172833` |
| `docs/app-ads.txt` | `google.com, pub-7354027962185024, DIRECT, f08c47fec0942fa0` |

**테스트/릴리스 분기 (AdMob 무효 트래픽·계정 정지 방지)** — `ADMOB_CONFIG.isTesting` 은 `window.PRISM_ADMOB_IS_TESTING` 을 따르며, 값은 Gradle **빌드 타입별 에셋 오버레이**가 자동으로 정합니다.

| 빌드 | 사용 파일 | `isTesting` | 동작 |
|---|---|---|---|
| 디버그 APK (`./gradlew assembleDebug` / Actions 기본 빌드) | `android/app/src/debug/assets/public/admob-build-mode.js` | `true` | `@capacitor-community/admob` 8.5.1 `AdViewIdHelper.getFinalAdId` 가 실제 광고 단위 대신 **Google 공식 테스트 광고 단위**(`ca-app-pub-3940256099942544/…`)로 요청 → 실제 광고 노출·클릭 없음 |
| 릴리스 AAB (`./gradlew bundleRelease`) | `android/app/src/release/assets/public/admob-build-mode.js` | `false` | 위 표의 **실제 광고 단위 ID** 로 요청 |
| 웹 미리보기 / 오버레이 파일 없음 (`www/admob-build-mode.js` 기본값) | `www/admob-build-mode.js` | `true` | 안전하게 테스트 광고 (브라우저에서는 애초에 모의 광고) |

- 두 빌드가 섞이지 않도록 `scripts/apply-android-templates.mjs` 가 디버그/릴리스 오버레이 파일을 항상 같은 내용으로 유지하고, `scripts/verify.mjs` 가 `debug=true · release=false` 를 점검합니다.
- **주의**: 디버그 APK(`app-debug.apk`)로 테스트할 때는 절대 실제 광고를 클릭하지 마세요. 디버그 APK는 테스트 광고 단위만 요청합니다.
- `initialize({ initializeForTesting: isTesting })` 에는 `testingDevices` 를 넘기지 않으므로(빈 목록) 테스트 기기 등록 없이도 테스트 광고 단위로 요청됩니다.

보상형 `placement` 값은 게임에서 `continue`, `double_bonus`, `theme_sunset`, `theme_emerald` 4곳이며 광고 단위 1개를 공용으로 씁니다(구분 통계가 필요하면 `ADMOB_CONFIG` 에 단위별 ID를 추가해 `placement` 로 분기).

### UMP 동의 (EEA/UK)

AdMob 콘솔 → **개인정보 보호 및 메시지** 에서 GDPR 메시지를 만들면, 앱 시작 시 자동으로 동의 폼을 띄웁니다(`enableUmpConsent: true`).
메시지를 만들지 않았어도 흐름은 조용히 통과합니다.

---

## 4. Android 매니페스트 / 권한 / 아이콘

`android/app/src/main/AndroidManifest.xml` (자동 적용됨):

- 권한: `INTERNET`, `ACCESS_NETWORK_STATE`, `com.google.android.gms.permission.AD_ID`
  (그 외 위치·연락처·카메라 등 요청 없음)
- `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" …>` — AdMob 앱 ID (실제 앱 ID `ca-app-pub-7354027962185024~5300172833`)
- `android:screenOrientation` 은 **지정하지 않음** = 기기 방향을 따름(접힘 세로 / 펼침 가로·와이드 모두 지원).
  세로 고정이 필요하면 `<activity>` 에 `android:screenOrientation="portrait"` 한 줄 추가.
- 테마 `AppTheme.NoActionBarLaunch` (Theme.SplashScreen + `@drawable/splash`), 게임은 `viewport-fit=cover` + `env(safe-area-inset-*)` 로 노치·제스처바 대응.

리소스 (`android/app/src/main/res`, `android-templates/res` 에 원본):

| 파일 | 크기 |
|---|---|
| `mipmap-mdpi/ic_launcher.png`, `ic_launcher_round.png` | 48×48 |
| `mipmap-hdpi/…` | 72×72 |
| `mipmap-xhdpi/…` | 96×96 |
| `mipmap-xxhdpi/…` | 144×144 |
| `mipmap-xxxhdpi/…` | 192×192 |
| `mipmap-*/ic_launcher_foreground.png` (adaptive) | 108 / 162 / 216 / 324 / 432 |
| `mipmap-anydpi-v26/ic_launcher(.xml, _round.xml)` | adaptive-icon, 배경 `#0C1020` |
| `drawable*/splash.png` | 11종 (port/land mdpi~xxxhdpi + drawable) — `#0c1020` + 중앙 아이콘 |

아이콘은 `prism-breaker-release/icon-512.png` 에서 생성했습니다. `ic_launcher_round` 는 원형 마스크, adaptive foreground 는 108dp 캔버스에 60% 크기로 배치했습니다.

`android/variables.gradle`: `minSdkVersion 24`, `compileSdkVersion 36`, `targetSdkVersion 36`.
`android/app/build.gradle`: `versionCode 5`, `versionName "1.0.4"` (v1.0.4: 실제 AdMob ID 3종 반영 + 디버그/릴리스 isTesting 자동 분기 + `docs/app-ads.txt` + 개인정보처리방침 확정[개발자 윤 팩토리·hobangme@gmail.com·2026-12-23]. v1.0.3: 게임판 가로 꽉 채우기 — 논리 너비 `VW=360` 고정, 논리 높이 `LH=clamp(round(VW*realH/realW), 420, 720)` 를 캔버스 실비율에 맞춰 매 resize 마다 재계산해 등비 스케일로 렌더(좌우 여백 0px, 공·벽돌 왜곡 0%). `.layout` 좌우 패딩 0 + `.cabinet` 모바일 좌우 테두리 제거, HUD 약 50px(패딩 2px·44px 버튼 유지), 조작 바 44px, 배너 위 여백 14→4px. 미니앱 원본에도 동일 반영. v1.0.2: 게임 템포 1.5배속(`GAME_SPEED = 1.5`, 공 스테이지1 393 / 스테이지20 706.5 / 캡 840 px/s, 패들 570 px/s, 서브스텝 최대 7분할).)
ProGuard 규칙은 `android-templates/proguard-rules.pro` → `android/app/proguard-rules.pro` (release `minifyEnabled false` 기본, 켤 때 대비 AdMob/Capacitor keep 규칙 포함).

---

## 5. GitHub Actions 클라우드 빌드

`.github/workflows/build-android.yml`

- 트리거: `workflow_dispatch`(수동, `build_release_aab` 체크박스) + `main`/`master` push(관련 경로 변경 시)
- 환경: ubuntu-latest / Node 22 / Temurin JDK 21 / android-actions/setup-android@v3 / Gradle 캐시
- 단계: checkout → setup → `npm install` → (없으면 `cap add android`) → `apply-android-templates.mjs` → `cap sync android` → `./gradlew assembleDebug` → APK 업로드 → (조건부) 서명 AAB 빌드 → AAB 업로드
- 릴리스 서명은 `-Pandroid.injected.signing.store.file=…` 주입 방식이라 `build.gradle` 수정이 필요 없습니다.
  Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
- Artifacts: `prism-breaker-debug-apk` (`app-debug.apk`), `prism-breaker-release-aab` (`app-release.aab`)

---

## 6. 개인정보처리방침 호스팅 (GitHub Pages)

`docs/privacy-policy.html` 은 `prism-breaker-release/privacy-policy.html` 사본입니다.

1. 방침의 빈칸은 확정되었습니다 — 개발자 `윤 팩토리`, 연락처 `hobangme@gmail.com`, 시행일·최종 수정일 `2026-12-23` (한국어·영어 동일). `docs/app-ads.txt` 도 함께 들어 있습니다.
2. 저장소 → Settings → Pages → Source: `main` 브랜치 / `/docs` 폴더 → Save.
3. 잠시 후 `https://prism-breaker.github.io/prism-breaker/privacy-policy.html` 이 공개됩니다 (`docs/index.html` 은 링크 페이지, `app-ads.txt` 는 같은 사이트 루트에 게시).
4. 이 URL 을 Play Console(앱 콘텐츠 → 개인정보처리방침) · AdMob 앱 메타데이터 · `store-listing.md` 에 등록합니다. AdMob 앱 메타데이터의 개발자 웹사이트에도 `https://prism-breaker.github.io/prism-breaker/` 를 등록하면 `app-ads.txt` 자동 검증에 쓰입니다.

---

## 7. 앱ID / 패키지명 변경 시

`capacitor.config.json` 의 `appId` 는 `com.yunho.prismbreaker` (요청서의 임시 값)입니다. **Play Console 에 앱을 처음 만들 때 확정되며 나중에 바꿀 수 없습니다.**
출시 전에 바꾸려면:

```bash
# 예: com.ableasset.prismbreaker 로 바꾸는 경우
# 1) capacitor.config.json 의 appId 수정
# 2) android/ 폴더를 지우고 다시 생성
rm -rf android
npx cap add android
node scripts/apply-android-templates.mjs
npx cap sync android
```

`android/app/src/main/java/.../MainActivity.java` 와 `applicationId` 도 함께 새 패키지로 생성됩니다.

---

## 8. 업데이트 루틴 (출시 후)

1. `www/index.html` 수정 (또는 새 `mini-apps/prism-breaker/index.html` 을 복사 후 네이티브 브리지 스크립트 재삽입)
2. `android/app/build.gradle` 의 `versionCode` 를 1 올리기 (예: 2, 3 …), `versionName` 도 갱신
3. `npm run build:prep` 실행 (`apply-android-templates.mjs` 는 템플릿 기본값 `versionName "1.0"` 일 때만 `"1.0.0"` 으로 바꾸므로, 이미 올린 버전 번호는 건드리지 않음)
4. APK/AAB 다시 빌드 → Play Console 업로드

> 참고: `scripts/apply-android-templates.mjs` 는 반복 실행해도 안전하며, 권한·AdMob meta-data·아이콘은 항상 같은 상태로 유지됩니다.

---

## 9. 검증 상태 (이 패키지를 만들 때 실제로 확인한 것)

- `node --check` + `esprima.parseScript` 로 `www/index.html` 인라인 스크립트 2개(게임 본체 / 네이티브 브리지) 문법 검사 통과
- jsdom 실제 페이지 로드 테스트 2종 통과
  - 브라우저 모드: `PrismAdBridge` 모의 광고(배너 토글, 보상형 오버레이) 그대로 동작, 네이티브 코드 미실행
  - 네이티브 모드(가짜 AdMob 플러그인): `initialize`/`requestConsentInfo` → `showBanner` 1회(중복 호출 무시) → `hideBanner` → `prepareRewardVideoAd`/`showRewardVideoAd` 보상 1회 지급 → 리스너 정리, 실패·취소 시 보상 없음 + 토스트
- JSON(`package.json`, `capacitor.config.json`, `assets/capacitor.config.json`) 파싱 OK
- YAML(`.github/workflows/build-android.yml`) 파싱 OK (13 steps, `"on"` 키)
- XML(`AndroidManifest.xml`, 스니펫, adaptive icon, strings/styles/colors) 파싱 OK
- 아이콘 해상도 5종 × (ic_launcher / round) + foreground 5종 + 스플래시 11종 실제 PNG 크기 확인
- `npm install` 실제 실행: `@capacitor/core 8.7.2`, `@capacitor/cli 8.7.2`, `@capacitor/android 8.7.2`, `@capacitor-community/admob 8.5.1`
- `npx cap add android` → `node scripts/apply-android-templates.mjs` → `npx cap sync android` 실제 실행 성공 (플러그인 1개 `@capacitor-community/admob` 등록 확인)
- `npm run verify` 전 항목 통과

**이 환경에서 하지 못한 것**: JDK / Android SDK 가 없어 **실제 Gradle 빌드(assembleDebug / bundleRelease)와 실기기·에뮬레이터 실행은 미검증**입니다. 첫 빌드는 GitHub Actions 또는 Android Studio 에서 실행해 확인해 주세요.
