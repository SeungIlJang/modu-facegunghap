# 사용 자료와 라이선스

| 자료 | 출처 | 라이선스 / 상태 | 용도 |
|---|---|---|---|
| Noto Sans KR | https://github.com/google/fonts/tree/main/ofl/notosanskr | SIL OFL 1.1 | 내장 본문 글꼴. 원문은 `licenses/Noto-Sans-KR-OFL.txt`와 `public/licenses/`에 포함 |
| Noto Serif KR | https://github.com/google/fonts/tree/main/ofl/notoserifkr | SIL OFL 1.1 | 내장 제목·원문 글꼴. 원문은 `licenses/Noto-Serif-KR-OFL.txt`와 `public/licenses/`에 포함 |
| 《신상전편》 원문 구절 | 모두의 인성측정 `src/data/physiognomy-rules.json`을 `src/data/`에 복사. 원문은 위키문헌 《고금도서집성》 예술전 상술부 수록본 | 저작권 만료 고전 원문 | 부위별 원문 자리만 사용. 다른 원문은 쓰지 않음 |
| 부위별 풀이·점수 환산 규칙 | 모두의 인성측정(같은 운영자)의 `physiognomy-rules.json`, `score-config.json`, `physiognomy-sources.json` | 같은 운영자의 자체 자료 | 한 사람의 측정 결과. 이 앱의 복사본에서는 입술 두께 풀이 두 문장의 "거짓말" 표현만 바꿈(원문 구절은 그대로) |
| 얼굴 측정·촬영 코드 | 모두의 인성측정(같은 운영자) `faceDetector`, `faceMeasurements`, `faceShapeScore`, `physiognomyScore`, `cameraService`, `autoCapture`, `captureQuality`, `faceProjection`, `FaceMesh.vue`, 분석 화면의 스캔 연출(`ScanAnimation.vue` → `ScanFace.vue`), `platform`, `sw.js` | 같은 운영자의 자체 코드 | 각 파일 머리에 출처와 바꾼 점을 적음 |
| @mediapipe/tasks-vision 1.2.3 | https://github.com/google-ai-edge/mediapipe | Apache-2.0. 원문은 `licenses/MEDIAPIPE-APACHE-LICENSE.txt`, `public/licenses/` | 얼굴 특징점 검출. `public/wasm/`은 같은 버전 패키지의 WASM 사본 |
| Face Landmarker 모델 `face_landmarker.task` | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task (SHA-256 `64184e22…0bc9ff`, 인성측정과 같은 파일) | 모델 카드에 Apache-2.0 표기. 이 `.task` 번들 전체의 상업 재배포 조건은 출시 전 Google 고지 요건으로 다시 확인 필요 | `public/models/`에 내장 |
| heic-to 1.6.7 (libheif 1.23.7 포함) | https://github.com/hoppergee/heic-to, https://github.com/strukturag/libheif | LGPL-3.0. 상업 이용 가능. 원문은 `licenses/HEIC-TO-LGPL-3.0.txt`, `public/licenses/` | 브라우저와 Android 앱이 직접 열지 못하는 HEIC/HEIF 사진을 기기 안에서 JPEG로 바꿈. 고치지 않은 패키지를 별도 파일(지연 로드 청크)로 두어 LGPL의 교체 가능 요건을 지킴 |
| Vue 3, vue-router | https://github.com/vuejs/core, https://github.com/vuejs/router | MIT | UI와 라우팅 |
| Vite, @vitejs/plugin-vue | https://github.com/vitejs/vite, https://github.com/vitejs/vite-plugin-vue | MIT | 빌드 |
| Capacitor, @capacitor/assets, @capacitor/share, @capacitor/filesystem | https://github.com/ionic-team/capacitor, https://github.com/ionic-team/capacitor-assets, https://github.com/ionic-team/capacitor-plugins | MIT | 앱 셸, 에셋 원본, 앱 안 공유 |
| @capgo/capacitor-updater | https://github.com/Cap-go/capacitor-updater | MPL-2.0 | 앱의 라이브 업데이트. 수정 없이 패키지로만 쓰므로 상업 배포에 추가 공개 의무 없음(MPL은 그 파일을 고쳐 배포할 때만 공개 의무) |
| sharp | https://github.com/lovell/sharp | Apache-2.0 | 개발용. `scripts/build-app-assets.mjs`가 아이콘·스플래시 원본 PNG를 만듦(@capacitor/assets와 함께 설치됨) |
| 모두의 인성측정의 라이브 업데이트 코드 | 형제 프로젝트 `ai-human-scanner` | 같은 운영자의 코드 | `services/liveUpdate.js`, `utils/liveUpdate.js`, `stores/update.js`, `UpdateBanner.vue`, `VersionLine.vue`, `scripts/ota-publish.mjs`와 그 테스트, 배포 워크플로를 옮김 |
| @capacitor-community/admob | https://github.com/capacitor-community/admob | MIT | 앱의 보상형 광고(광고 앱 ID가 생길 때까지 `capacitor.config.ts`의 `includePlugins`로 앱에서 뺌) |
| 모두의 인성측정의 광고·공유 코드 | 형제 프로젝트 `ai-human-scanner` | 같은 운영자의 코드 | `rewardGate.js`, `rewardedAd.js`, `utils/reward.js`, `utils/shareMethod.js`, `nativeShare.js`와 그 테스트를 옮김. `public/privacy.html`은 그 방침을 바탕으로 새로 씀 |

앱 아이콘·스플래시·분야 그림·등급 배지·얼굴 가이드·빈 상태·임시 얼굴·공유 배경은 이 프로젝트에서 직접 만든 SVG다. 실제 사람 사진과 외부 이미지·아이콘 세트는 사용하지 않았다. 궁합 풀이 문장(`src/data/compatibility-texts.json`)은 이 프로젝트에서 새로 썼고, 다른 앱·책·웹의 문장을 옮기지 않았다. 원문 구절의 쉬운 뜻(`quoteMeanings`)도 새로 쓴 풀이다.
