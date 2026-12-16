# 데이터 형태와 교체 지점

화면은 사진·궁합·광고 풀이에 `src/services/compatibility.js`의 함수만 호출한다. 공유는 `src/services/share.js`(보내기)와 `shareCode.js`(받은 링크 읽기)를 호출한다.

| 함수 | 상태 | 하는 일 |
|---|---|---|
| `capturePhoto(slot, shot)` | 실제 | 촬영 화면(`useFaceCamera`)이 자동·수동 촬영한 `shot = { canvas, result, captureMetrics }`을 사진 객체로 만든다 |
| `pickPhoto(file, onStage?)` | 실제 | 고른 사진 한 장. 1280px 이하로 줄이고 얼굴 1개·정면·밝기·선명도·크기·측정 가능 여부를 확인. 안 되면 `PhotoError`(`code`: `not-image`, `no-face`, `many-faces`, `not-front`, `quality`, `too-small`, `unmeasurable`, `model`) |
| `findFaces(file, onStage?)` | 실제, 새로 추가 | 같이 찍은 사진. `{ image, aspect, faces: [{ index, box, issue, message, photo }] }`. 얼굴은 최대 4개까지 찾고 왼쪽부터 정렬. 쓸 수 없는 얼굴은 `photo`가 `null` |
| `measureFace(photo)` | 실제 | 사진 객체 → 한 사람 |
| `getCompatibility(a, b, category)` | 실제 | 궁합 결과. 같은 얼굴이면 `same-photo` 오류 |
| `unlockReadings()` | 실제 | 광고 뒤 풀이 열기. 열어도 되면 `true`. 인성측정의 `rewardGate` 방식: 스토어 앱에 광고 단위와 광고 플러그인이 있으면 보상형 광고가 먼저 나오고, 광고를 못 불러오면 바로 `true`, 끝까지 보지 않고 닫으면 `false`. 웹과 광고 없는 앱은 바로 `true` |
| `readingsHaveAd()` | 실제, 새로 추가 | 버튼에 "광고 보고"를 붙일지. 광고를 미리 불러 둔다 |

사진 객체는 `{ id, aspect, landmarks, captureMetrics, portrait }`이다. 사진 원본은 두지 않고, 얼굴 둘레를 256px로 자른 `portrait`(data URL)만 화면의 동그라미에 쓴다. 사진 객체와 사람 결과는 `session`(메모리)에만 있고, 처음 화면으로 가거나 다시 하기, 앱 종료 때 사라진다.

## 한 사람

`{ id, photoId, portrait, scores, values }`. `scores`는 모두의 인성측정 결과의 `readings`, `highlights`, `additional`, `fortune`, `caution`, `wealth`, `palaces`, `grade` 필드 이름을 따른다. `readings` 항목은 `{ key, part, title, band, bandLabel, measurement, reading, quote?, reference?, url?, strength }`로 원본 결과 형태와 맞는다. 이 앱의 두 사람 비교에 필요한 `traits`(15개 성향의 0~100 표시 점수)와 `fortunes`(`wealth`·`career`·`power`·`lateLuck`·`people`의 0~100 표시 점수)를 덧붙였다. 성향 점수는 인성측정의 화면 점수를 그대로 쓰고, 거짓말만 `50 + 50 × n`으로 바꾼다(1200±600회는 막대에 맞지 않음). 운은 `50 + 50 × 평균 위치`.

`values`는 궁합 계산에 쓰는 원래 값이다(규칙표 1.3절). 반올림하거나 자르지 않는다.

- `positions`: 부위 18곳의 위치(-1~1). 인성측정의 `position()`과 같은 값. 측정하지 못한 부위(좌우 균형)는 빠진다.
- `traits`: 성향 15개의 `n = Σ(위치 × 가중치) ÷ Σ|가중치|`(-1~1). 측정하지 못한 부위는 분자와 분모에서 함께 뺀다.
- `fortunes`: 운 5개의 관련 부위 위치 평균(-1~1).
- `metrics`: 측정값(비율·각도). 같은 얼굴 확인에만 쓰고 화면이나 공유 링크에는 넣지 않는다.

계산은 `src/services/faceValues.js`. `flirt`는 얼굴 부위에서 나오지 않으므로 넣지 않는다.

## 궁합 결과

`{ score, grade, gradeLevel, gradeDescription, summary, category, categoryLabel, best, caution, traits, fortunes, parts, locked }`. 계산은 `src/services/compatibilityEngine.js`(규칙 종류·점수), 결과 조립은 `compatibilityResult.js`, 규칙과 상수는 `src/data/compatibility-rules.json`, 풀이 글은 `src/data/compatibility-texts.json`이다.

- `score`: 20~100 정수. `grade`: 등급 이름. `gradeLevel`: 1~5(등급 배지 그림 번호).
- `gradeDescription`: 분야와 상관없는 등급 설명(공유 카드·공유 링크 화면용). `summary`: 분야별 총평(분야 × 등급). 둘 다 4단계에서 더한 필드이며 앱이 정한 놀이 규칙의 글이다.
- `best`, `caution`: `{ key, title, reading, basis }`. `key`는 규칙 번호(S01…, F01…) 또는 고르지 않았을 때 `none`(이때 `basis`는 `null`).
  `basis`는 `{ trait, part, a, b }`이고, 교차 규칙은 사람마다 성향이 달라 `traitA`, `traitB`를 덧붙인다. `a`, `b`는 0~100 점수, `part`는 각 사람에게 가장 크게 작용한 부위 이름(다르면 `첫 번째 / 두 번째`).
- `traits[]`: `{ key, label, a, b, relation, reading, rule }`. 관계는 `잘 맞음/부딪힘/채워줌`. 기준을 넘는 규칙이 붙은 성향만, 기여도 크기 순으로(최대 15개).
- `fortunes[]`: `{ key, label, a, b, reading, rule? }`. 다섯 운 모두.
- `parts[]`: `{ key, part, a, b }`. `a`, `b`는 각 사람의 `{ band, reading, quote?, quoteMeaning?, source?, sourceUrl? }`. 원문은 그 사람의 띠(넓은 편/좁은 편)에 맞는 구절이라 사람마다 따로 둔다. 고른 규칙(잘 맞는 점, 조심할 점, 상세 풀이)에서 나온 부위만.
- `locked[]`: `{ key, title, reading }`. 광고 뒤에 열리는 상세 풀이. 실제로 있는 만큼만(최대 4개). `reading`은 그 규칙의 분야별 짧은 글 뒤에 규칙·경우별 상세 글(`details`)을 이어 붙인 것이다.

같은 사진이거나 측정값이 모두 같으면 `getCompatibility`가 `same-photo` 오류를 낸다.

`src/mock/scenarios.json`에는 높은·중간·낮은 점수, 네 분야, 같은 사진, 긴 별명, 긴 풀이 경우가 있다. `scripts/build-mock.py`가 참조 프로젝트의 **원문 구절만** 가져와 fixture를 생성한다. 다른 풀이 문장은 생성하지 않고 모두 명시적인 임시 문구다. 이 fixture는 개발 서버의 미리보기에만 쓰이고, 배포 빌드에서는 `loadFixtures`가 `preview-disabled` 오류를 내어 열리지 않는다.

사람 객체에는 `mesh`가 더 붙는다: 얼굴 사진(`portrait`) 안에서의 특징점 위치(0~1) 478개. 분석 화면의 스캔 연출에만 쓰고, 사진·측정값과 같이 메모리에만 있다가 함께 지워진다. 개발용 미리보기 사람에게는 없다.

`pickPhoto`와 `findFaces`의 `onStage`는 선택 인자다. 지금 하는 단계(`open` 사진 열기, `convert` HEIC 변환, `model` 분석 모델 불러오기, `faces` 얼굴 찾기)를 알려 주고, 화면은 `photoStageLabel`의 문구로 `BusyOverlay`에 보여 준다. 반환 형태는 그대로다.

## 공유 링크

`<사이트>/s/<gradeLevel>.html?d=<코드>`. 코드는 6바이트를 base64url로 쓴 8글자다: `[버전 1, 분야 순번, 점수, 가장 잘 맞는 점의 규칙 순번, 조심할 점의 규칙 순번, 조심할 점의 경우(0 caution, 1 cautionLow)]`. 해당 점이 없으면 규칙 순번은 255. 얼굴 사진, 측정값, 성향 점수, 별명은 담지 않는다.

받는 쪽(`#/shared/<코드>`)의 `decodeShare`는 `{ score, grade, gradeLevel, gradeDescription, summary, category, categoryLabel, best, caution }`을 돌려준다. `best`·`caution`은 `{ key, title, reading }`이고, 등급·총평·풀이는 규칙 파일과 글 파일에서 다시 만든다. 그 분야에서 쓰지 않는 규칙, 그 종류가 낼 수 없는 경우, 범위 밖 점수, 다른 버전의 코드는 `null`(잘린 링크 화면)이다.
