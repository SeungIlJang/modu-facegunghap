# 실행 화면 캡처

> 이 캡처는 실제 기능을 연결하기 전 퍼블리싱 단계(mock 데이터)의 화면이다. 지금 화면과 문구·등급 이름·점수가 다르다. 스토어용 캡처는 실제 앱에서 동의받은 사진이나 그림으로 새로 찍는다(`docs/RELEASE.md`).

로컬 Vite 서버를 Chrome에서 열고 브라우저 뷰포트를 360×800 및 430×900으로 설정해 캡처했다. 화면별 맨 위 뷰포트와 긴 별명·낮은 점수·중복 사진 상태를 `screenshots/`에 저장했다. 세로 스크롤이 있는 상세 화면은 첫 뷰포트이며 잠금 해제 후 상태도 별도로 캡처했다.

- 360px 라이트: `home`, `prepare`, `capture`, `pair-select`, `analysis`, `result`, `detail`, `share-card`, `shared`, `settings`.
- 430px 다크: 같은 10개 화면. 촬영 파일명은 `capture-a-430-dark.jpg`.
- 추가: `result-long-360-light.jpg`, `result-low-360-light.jpg`, `duplicate-360-light.jpg`, `detail-unlocked-430-dark.jpg`, `share-card-export.png`.
- 나머지 두 조합: `home-360-dark.jpg`, `result-360-dark.jpg`, `home-430-light.jpg`, `result-430-light.jpg`.
- 한눈에 보기: `overview-360-light.jpg`, `overview-430-dark.jpg`.

360px 다크와 430px 라이트에서는 10개 화면 모두 문서 가로 폭이 뷰포트 이하였다. 결과 화면의 문서 폭은 각각 345px/360px, 415px/430px였다. 360px 라이트와 430px 다크에서도 결과 화면의 같은 폭을 확인하고 화면별 캡처를 시각적으로 점검했다. 네 분야 전환, 같은 사진 안내, 상세 잠금 해제, 1080×1350 PNG 저장을 실행해 확인했다.
