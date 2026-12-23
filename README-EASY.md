# 프리즘 브레이커 안드로이드 앱 — 초간단 가이드 (개발 몰라도 OK)

> 이 폴더는 **Google Play에 올릴 수 있는 안드로이드 앱 프로젝트**입니다.
> 게임(HTML) · 아이콘 · 스플래시 · 광고(AdMob) 연동 · 클라우드 빌드 자동화까지 **미리 다 만들어 두었고**,
> 윤호님이 하실 일은 아래 **5줄**이 전부입니다.

---

## 한눈에: 해야 할 일 5줄

```
1. GitHub에 이 폴더를 올리기 (또는 PC에서 폴더 열기)
2. (완료됨) 실제 AdMob ID 3개 반영 + 디버그/릴리스 광고 자동 분기 — 아래 2단계 참고
3. GitHub Actions 탭에서 "Build Android App" 실행 → 완성된 APK/AAB 다운로드
4. (릴리스용) 서명 키스토어 만들고 Secrets에 4개 값 넣기
5. Google Play Console에 AAB 업로드 → 심사 제출 (방침 공개는 5단계의 GitHub Pages 설정)
```

> **광고는 자동으로 안전하게 분기됩니다** — 디버그 APK(테스트용)는 항상 **Google 테스트 광고**만 나오고,
> 정식 릴리스 AAB(Play 업로드용)만 **실제 광고**가 나옵니다. 테스트 중 실수로 실제 광고를 클릭해
> 불이익을 받을 걱정은 없습니다. (아래 2단계)
>
> 개인정보처리방침의 개발자명(`윤 팩토리`)·이메일(`hobangme@gmail.com`)·시행일(`2026-12-23`)도 채워져 있습니다.

---

## 1단계. GitHub에 올리기 (또는 PC에서 열기)

**방법 A — GitHub (추천, Android Studio 설치 불필요)**
1. github.com 에서 새 저장소(Repository)를 하나 만듭니다. 이름 예: `prism-breaker-android` (Private 가능).
2. 이 `prism-breaker-android` 폴더 **안의 내용 전부**를 저장소에 올립니다. (웹사이트에서 Add file → Upload files 로 폴더째 끌어다 놓으면 됩니다)
3. 저장소 위쪽 **Actions** 탭을 누르면 `Build Android App (APK / AAB)` 워크플로우가 보입니다.

**방법 B — 내 PC에서 열기**
1. [Node.js 22 이상](https://nodejs.org)과 [Android Studio](https://developer.android.com/studio)를 설치합니다.
2. 이 폴더에서 터미널을 열고 아래 한 줄을 실행합니다.
   ```bash
   bash scripts/setup-android.sh
   npm run cap:open
   ```
   → Android Studio가 열리면 메뉴의 **Build → Build App Bundle(s) / APK(s)** 를 누르면 끝입니다.

---

## 2단계. AdMob 실제 ID — 이미 반영 완료 (2026-12-23)

윤호님이 발급받은 실제 ID 3개가 이미 코드에 들어 있습니다. **따로 붙여넣을 것은 없습니다.**

| 구분 | ID | 반영된 곳 |
|---|---|---|
| AdMob 앱 ID | `ca-app-pub-7354027962185024~5300172833` | `android/app/src/main/AndroidManifest.xml` → `APPLICATION_ID` |
| 배너 광고 단위 (`banner_bottom`) | `ca-app-pub-7354027962185024/3231724333` | `www/index.html` → `ADMOB_CONFIG.bannerAdId` |
| 보상형 광고 단위 (`rewarded_continue`) | `ca-app-pub-7354027962185024/2632958535` | `www/index.html` → `ADMOB_CONFIG.rewardedAdId` |

**테스트/릴리스 자동 분기 (무효 트래픽·계정 정지 방지)**

| 빌드 | `isTesting` | 실제로 요청되는 광고 |
|---|---|---|
| 디버그 APK (GitHub Actions 기본 빌드 · `assembleDebug`) | `true` | **Google 공식 테스트 광고** (실제 광고 아님 → 클릭해도 무효 트래픽 없음) |
| 릴리스 AAB (`bundleRelease`) | `false` | 위 표의 **실제 광고 단위** (수익 발생) |

- 이 값은 `android/app/src/debug/assets/public/admob-build-mode.js`(true) 와
  `android/app/src/release/assets/public/admob-build-mode.js`(false) 가 빌드 타입에 따라 자동 선택합니다.
  (기본값 `www/admob-build-mode.js` 는 안전하게 테스트(true))
- AdMob 필수 `app-ads.txt` 도 `docs/app-ads.txt` 에 만들어 두었습니다:
  `google.com, pub-7354027962185024, DIRECT, f08c47fec0942fa0`
  (GitHub Pages 공개 시 `https://prism-breaker.github.io/prism-breaker/app-ads.txt` 로 접근 가능)
- 나중에 광고 단위를 새로 발급받아 바꿀 때만 `www/index.html` 의 `bannerAdId` / `rewardedAdId` (또는 `AndroidManifest.xml` 의 앱 ID)를 고치고 GitHub에 다시 올리면 됩니다.

> ⚠️ **주의**: 실제 릴리스 AAB로 테스트할 때는 본인이 광고를 절대 누르지 마세요. (AdMob 계정 정지 사유)
> 플레이스토어 출시 전 테스트는 디버그 APK(자동 테스트 광고)로 하시면 안전합니다.

---

## 3단계. 빌드하기 (클릭 몇 번)

**GitHub Actions 사용 시**
1. 저장소 → **Actions** 탭 → 왼쪽 `Build Android App (APK / AAB)` 선택 → **Run workflow** → 초록색 **Run workflow** 버튼.
2. 3~5분 기다리면 초록 체크가 뜹니다.
3. 실행 결과 페이지 맨 아래 **Artifacts** 에서
   - `prism-breaker-debug-apk` → **테스트용 APK** (폰에 바로 설치해 플레이해 보기)
   - `prism-breaker-release-aab` → **Play 업로드용 AAB** (4단계 시크릿을 넣은 경우에만)
   를 내려받습니다.

**스마트폰에 테스트 설치**: APK 파일을 폰으로 옮겨 탭 → "출처를 알 수 없는 앱 설치 허용" → 설치.

---

## 4단계. 릴리스 서명 키 만들기 (딱 한 번)

Play에 올리려면 **서명 키(키스토어)** 가 필요합니다. 한 번 만들면 계속 같은 키를 써야 하며, **분실하면 앱을 업데이트할 수 없습니다.** 파일과 비밀번호를 안전한 곳에 꼭 백업하세요.

**Android Studio에서 만드는 방법 (권장)**
1. `npm run cap:open` 으로 프로젝트를 엽니다.
2. 메뉴 **Build → Generate Signed Bundle / APK → Android App Bundle → Next**.
3. **Create new...** 를 눌러 키스토어 파일(예: `release.jks`), 비밀번호, 별칭(예: `prismbreaker`)을 정하고 저장합니다.
4. 마법사를 끝까지 진행하면 `android/app/release/` 안에 **서명된 AAB**가 생깁니다. → 이 파일을 5단계에서 Play Console에 올리면 끝.
   (이 방법은 GitHub Secrets 없이도 됩니다.)

**GitHub Actions에서 AAB까지 받고 싶다면** — 저장소 → Settings → Secrets and variables → Actions → New repository secret 로 아래 4개를 추가하고, Actions에서 `build_release_aab` 를 체크해 실행합니다.

| 시크릿 이름 | 값 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | 키스토어 파일을 base64로 바꾼 문자열 (Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.jks"))`) |
| `ANDROID_KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `ANDROID_KEY_ALIAS` | 키 별칭 (예: `prismbreaker`) |
| `ANDROID_KEY_PASSWORD` | 키 비밀번호 |

---

## 5단계. Google Play Console에 올리기

1. [Play Console](https://play.google.com/console) 가입 (**$25 1회 결제**) → 앱 만들기 (앱 이름 `프리즘 브레이커: 네온 벽돌깨기`, 무료, 게임 > 아케이드).
2. 스토어 등록정보는 기존 `prism-breaker-release/store-listing.md` 문구를 그대로 붙여넣습니다.
   - 아이콘: `prism-breaker-release/icon-512.png`
   - 피처 그래픽: `prism-breaker-release/feature-graphic-1024x500.png`
   - 스크린샷 4~8장은 폰에서 직접 캡처.
3. **개인정보처리방침 URL**: 이 프로젝트의 `docs/` 폴더를 GitHub Pages로 공개하면
   `https://prism-breaker.github.io/prism-breaker/privacy-policy.html` 주소가 생깁니다.
   (저장소 → Settings → Pages → Source: `main` 브랜치의 `/docs` 폴더 → Save)
   - 방침의 개발자명(`윤 팩토리`)·이메일(`hobangme@gmail.com`)·시행일(`2026-12-23`)은 이미 채워져 있습니다.
   - 같은 사이트에 `app-ads.txt` 도 함께 게시됩니다.
   - GitHub Pages 공개가 아직 안 되어 있다면 위 주소가 열릴 때까지 기다렸다가 Play Console·AdMob에 등록하세요.
4. **테스트 → 내부 테스트**에 AAB를 먼저 올려 본인 계정으로 설치·확인합니다.
5. **개인 개발자 계정**은 프로덕션 출시 전 **비공개 테스트 12명 × 14일** 조건이 있을 수 있습니다(Play Console 안내 확인).
6. 이상 없으면 **프로덕션 → 검토 제출**. 심사는 보통 며칠 걸립니다.

---

## 이미 다 되어 있는 것 (참고)

- 게임 본체 20개 스테이지 + 테마 3종 + `localStorage` 기록 저장 (기존 미니앱 그대로)
- 웹(브라우저)에서는 기존 모의 광고가 그대로, **안드로이드 앱에서만 실제 AdMob 광고**가 나오도록 자동 분기
- 앱 아이콘(48~192px 전 해상도 + 적응형 아이콘) · 스플래시 화면(가로/세로 전 해상도)
- AdMob 권한 3종 + 앱 ID + ProGuard 규칙
- GitHub Actions 클라우드 빌드 (디버그 APK 자동 / 릴리스 AAB 선택)
- 개인정보처리방침 HTML (GitHub Pages 공개 준비 완료)
- 자체 점검 스크립트: `npm run verify`

## 뭔가 잘 안 될 때

| 증상 | 해결 |
|---|---|
| Actions에서 빨간 X | 실행 페이지의 빨간 단계를 펼쳐 오류 메시지를 복사해 이글에게 보여주세요 |
| 배너가 안 보임 | 폰이 인터넷에 연결돼 있는지 확인. 테스트 ID로 처음 로드 시 수 초 걸릴 수 있음 |
| 보상형 "광고를 불러오지 못했어요" | 오프라인이거나 방금 전 연속 클릭한 경우. 잠시 후 다시 |
| `npm run cap:open` 이 안 됨 | `bash scripts/setup-android.sh` 를 먼저 실행 (Node 22+ 필요) |
| Play가 "target API" 오류 | 이 프로젝트는 이미 targetSdk 36(2026년 8월 이후 Play 필수)으로 설정됨. `android/variables.gradle` 확인 |

자세한 개발자용 내용은 같은 폴더의 `README.md` 를 보세요.
