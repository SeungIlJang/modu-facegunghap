# 모두의 관상궁합

두 사람의 얼굴 특징으로 궁합을 **재미로** 보는 모바일 앱. 서버와 로그인이 없고, 얼굴 측정(MediaPipe)과 궁합 계산은 모두 기기 안에서 한다. 사진과 측정값은 메모리에만 둔다.

```bash
npm install
npm run dev
npm run build
```

Node.js 22.12 이상을 권장한다. 앱 ID는 `com.moduseries.facegunghap`이며 Capacitor 설정은 `capacitor.config.ts`에 있다.

시작 화면에서 분야를 고르고, 준비 화면의 촬영·사진 선택 또는 `개발용 미리보기 경우`로 두 자리를 채우면 전체 흐름을 볼 수 있다. 결과와 상세를 곧장 확인할 때는 `#/result?demo=high`, `#/detail?demo=middle`, `#/result?demo=low`, `#/result?demo=long`을 사용한다. 이 URL과 준비 화면의 mock 경우 선택은 개발용 fixture 미리보기이며 `npm run dev`에서만 동작한다. 검토용 빌드에 남기려면 `VITE_ENABLE_MOCK_PREVIEW=true`로 빌드한다.

공유 링크는 인성측정과 같은 방식이다. 링크는 공개 웹 주소 `<사이트>/s/<등급>.html?d=<코드>`이고, 코드에는 분야·점수·가장 잘 맞는 점·조심할 점(규칙 키와 경우)만 들어간다(`src/services/shareCode.js`). 그 페이지가 미리보기 제목을 주고 `#/shared/<코드>`로 넘기면, 받는 쪽이 규칙·글 파일로 요약을 다시 만든다. 사이트 주소는 `package.json`의 `homepage`, GitHub Actions에서는 `https://<owner>.github.io/<repo>/`, 바꿀 때는 `SITE_URL` 환경 변수로 정한다. 사이트는 `.github/workflows/deploy.yml`이 GitHub Pages에 올린다. 앱 안에서는 네이티브 공유 창(`@capacitor/share`), 웹에서는 브라우저 공유 창을 쓰고 없으면 복사·내려받기로 넘어간다.

자세한 풀이는 인성측정의 `rewardGate` 방식으로 보상형 광고 뒤에 연다. 광고는 스토어 앱에서 AdMob 광고 단위(`package.json`의 `ads`)가 있고 광고 플러그인이 들어 있을 때만 나오며, 광고를 불러오지 못하면 바로 열리고, 한 번 연 풀이는 같은 두 사람에 대해 광고 없이 다시 열린다. 배포 전에 할 일은 [docs/RELEASE.md](docs/RELEASE.md)에 있다. 개인정보처리방침은 `public/privacy.html`(스토어 등록 주소는 `<사이트>/privacy.html`)이다.

화면 데이터의 교체 계약은 [docs/DATA_SHAPE.md](docs/DATA_SHAPE.md), 디자인과 구현 상태는 [docs/DESIGN.md](docs/DESIGN.md), 외부 자료는 [docs/LICENSES.md](docs/LICENSES.md)에 있다. SVG 원본 생성은 `scripts/build-art.py`, fixture 재생성은 `scripts/build-mock.py`, 글꼴 부분집합 재생성은 `scripts/subset-fonts.py`를 사용한다. 이 스크립트들은 형제 폴더의 참조 프로젝트를 읽으므로, 이후 독립 개발 시 원본 데이터 경로를 옮겨야 한다.

## 휴대폰에서 카메라 확인하기

카메라는 `localhost` 또는 HTTPS 주소에서만 켜진다.

- **Android + USB**: 휴대폰의 USB 디버깅을 켜고 연결한 뒤 `npm run dev -- --port 5173`과 `adb reverse tcp:5173 tcp:5173`을 실행한다. 휴대폰 Chrome에서 `http://localhost:5173`을 연다. PC의 `chrome://inspect`에서 휴대폰 화면의 콘솔을 볼 수 있다.
- **iPhone 또는 USB 없이**: `npm run dev -- --port 5173` 뒤 `npx cloudflared tunnel --url http://localhost:5173`처럼 무료 HTTPS 터널을 열고, 나온 `https://…trycloudflare.com` 주소를 휴대폰에서 연다. 터널은 확인이 끝나면 닫는다.

## 앱(Android·iOS)

`android/`, `ios/`는 Capacitor 8 셸이다. Capacitor CLI는 Node 22 이상이 필요하다.

```bash
npm run build            # 앱에 들어갈 웹 번들(dist). GITHUB_REPOSITORY 없이 빌드해 base가 / 가 되게 한다
npx cap sync             # dist와 플러그인을 두 셸에 복사
npx cap open android     # Android Studio에서 빌드·실행 (Android SDK 필요)
npx cap open ios         # Xcode에서 빌드·실행 (Mac 필요)
```

- **권한**: 카메라만 쓴다. Android는 `AndroidManifest.xml`의 `CAMERA`(카메라 없는 기기도 설치 가능), iOS는 `Info.plist`의 `NSCameraUsageDescription`. 사진 선택은 시스템 선택기를 쓰므로 사진 보관함 권한을 받지 않는다.
- **아이콘·스플래시**: 원본은 `resources/icon.svg`(앱 마크). `node scripts/build-app-assets.mjs`가 `assets/`에 PNG를 만들고, `npx capacitor-assets generate --iconBackgroundColor '#165665' --iconBackgroundColorDark '#165665' --splashBackgroundColor '#F2F5F3' --splashBackgroundColorDark '#13252B'`가 두 셸의 모든 크기와 웹 아이콘(`public/icons/`, `public/manifest.webmanifest`)을 만든다. 웹 아이콘이 프로젝트 맨 위 `icons/`에 생기면 `public/icons/`로 옮긴다.
- **광고 플러그인**: AdMob 앱 ID가 생길 때까지 `capacitor.config.ts`의 `includePlugins`로 두 셸에서 뺀다([docs/RELEASE.md](docs/RELEASE.md)).

## 앱의 라이브 업데이트

인성측정과 같은 방식이다. 서버 없이 GitHub Pages만 쓴다.

- **배포 쪽**: `main`에 올리면 워크플로가 앱용 번들을 따로 빌드해(`base`가 `/`) `ota/bundle-<버전>.zip`과 `ota/latest.json`을 사이트에 올린다. `latest.json`에는 zip의 SHA-256이 들어간다. 버전은 번들 내용의 해시(`ota-version.json`)라서 내용이 같으면 버전도 같다.
- **앱 쪽**: 앱 안에서만 `src/services/liveUpdate.js`가 돈다. 시작할 때 자기 `ota-version.json`과 사이트의 `ota/latest.json`을 비교해 다르면 받는다. 받는 동안 홈 화면 위에 진행 표시가 나온다. 다 받았을 때 홈 화면에 있고 메모리에 얼굴이 없으면 바로 적용하고, 아니면 다음 실행 때 적용한다. 새 번들이 시작에 실패하면 플러그인이 이전 번들로 되돌린다.
- **버전 표시**: 설정 화면 맨 아래에 실행 중인 번들 버전, 빌드 시각, 앱 버전과 업데이트 상태가 나온다.
- **호환성 잠금**: `package.json`의 `liveUpdate.nativeApi`가 앱에 든 값과 같을 때만 업데이트한다. 웹 코드가 새 네이티브 플러그인(예: 광고 플러그인을 넣은 앱)을 요구하게 되면 이 숫자를 올리고 새 앱을 스토어에 올린다.
- OTA로 바꿀 수 있는 것은 화면 코드와 데이터(JS, CSS, 모델, 규칙, 풀이 글)뿐이다. 권한, 네이티브 플러그인, 아이콘, 앱 버전 번호는 스토어 업데이트가 필요하다.
