# 배포 전에 운영자가 할 일

코드로 대신할 수 없는, 계정과 스토어에서 직접 해야 하는 일이다. 앱 셸과 빌드 명령은 README의 "앱(Android·iOS)"에 있다.

## 1. 웹 사이트(GitHub Pages)

공유 링크와 개인정보처리방침은 공개 웹 주소가 있어야 열린다.

1. GitHub에 `modu-facegunghap` 저장소를 만들고 이 폴더를 `main` 브랜치로 올린다.
2. 저장소 Settings → Pages → Build and deployment → Source를 **GitHub Actions**로 고른다.
3. `main`에 올릴 때마다 `.github/workflows/deploy.yml`이 테스트와 빌드를 거쳐 `https://<owner>.github.io/modu-facegunghap/`에 올린다.
4. 저장소 주인이 `SeungIlJang`이 아니거나 이름이 다르면 다음 세 곳을 함께 고친다.
   - `package.json`의 `homepage`(로컬과 앱 빌드가 공유 링크에 쓰는 주소)
   - `public/privacy.html`의 사이트 주소와 문의 링크
   - 사용자 지정 도메인을 쓰면 빌드할 때 `SITE_URL`

확인: 배포 뒤 `<사이트>/privacy.html`과 `<사이트>/s/3.html`이 열리는지, 앱에서 공유한 링크를 다른 기기에서 열어 요약이 나오는지 본다.

## 2. 보상형 광고(AdMob)

광고 플러그인이 들어 있는데 AdMob 앱 ID가 없으면 앱이 켜지자마자 꺼진다. 그래서 지금은 `capacitor.config.ts`의 `includePlugins`로 두 플랫폼 모두 광고 플러그인을 빼 두었고, 광고 없이 풀이가 바로 열린다.

1. AdMob에서 Android 앱과 iOS 앱을 각각 등록하고, 앱마다 **앱 ID**(`ca-app-pub-…~…`)와 **보상형 광고 단위 ID**(`ca-app-pub-…/…`)를 받는다.
2. 광고 단위 ID를 `package.json`의 `ads.android.rewarded`, `ads.ios.rewarded`에 넣는다.
3. 앱 ID를 넣는다.
   - Android: `android/app/src/main/AndroidManifest.xml`의 `<application>` 안에 `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="앱 ID"/>`
   - iOS: `ios/App/App/Info.plist`에 `GADApplicationIdentifier` = 앱 ID, AdMob 안내의 `SKAdNetworkItems`
4. 앱 ID를 넣은 플랫폼만 `capacitor.config.ts`에서 그 플랫폼의 `includePlugins`를 지우고 `npx cap sync`.
   광고 플러그인이 든 앱은 새 네이티브 셸이므로 `package.json`의 `liveUpdate.nativeApi`를 1 올리고 그 앱을 스토어에 올린다. 플러그인이 없는 예전 앱도 웹 코드가 플러그인 유무를 확인하므로 그대로 동작한다.
5. 처음에는 `ads.testing`을 `true`로 두고 기기에서 시험 광고가 뜨고, 끝까지 보면 열리고, 중간에 닫으면 안 열리고, 비행기 모드에서는 광고 없이 열리는지 본다. 확인 뒤 `false`로 되돌린다.

## 3. 스토어 등록

- 개인정보처리방침 주소: `<사이트>/privacy.html`
- 데이터 보안(Google Play)·앱 개인정보(App Store) 설문: 운영자가 수집하는 데이터는 없음. 광고를 켜면 AdMob이 광고 식별자·기기 정보를 수집한다고 적는다. 사진은 기기에서만 처리하고 전송하지 않는다.
- 스토어 목록이 공개되면 `package.json`의 `playStore.live`, `appStore.live`(와 `appStore.id`)를 `true`로 바꾼다. 그때부터 공유받은 화면에 스토어 버튼이 나온다.
- 앱 버전: Android는 `android/app/build.gradle`의 `versionCode`·`versionName`, iOS는 Xcode의 Version·Build. 스토어에 올릴 때마다 올린다.
- 앱을 빌드하기 직전에 항상 `npm run build` 뒤 `npx cap sync`를 한다. `android/`·`ios/` 안의 웹 파일은 저장소에 없고 이때 만들어진다.
- Android: Android Studio에서 서명 키를 만들고 AAB를 빌드한다. 서명 키는 잃어버리지 않게 따로 보관한다. 이 저장소는 공개이므로 서명 키(`*.jks`, `*.keystore`)와 `keystore.properties`는 올리지 않는다(`android/.gitignore`).
- 업데이트 플러그인은 `capacitor.config.ts`에서 `statsUrl`·`channelUrl`을 비워 두어 플러그인 제작사 서버로 아무것도 보내지 않는다. 이 두 값을 지우지 않는다.
- iOS 빌드와 제출에는 Mac(Xcode)과 Apple Developer 계정이 필요하다. 이 PC(Windows)에서는 `ios/` 폴더만 만들어 두었다.
- 스토어 스크린샷은 실제 사람 사진 대신 동의받은 사진이나 그림으로 찍는다. Google Play용 아이콘(512px), 그래픽 이미지(1024×500), 휴대폰 스크린샷(1080×1920) 5장은 `store/android/`에 있다. 앱 화면이 바뀌면 개발 서버를 켠 채 `node scripts/store-assets.mjs`로 다시 만든다(Edge나 Chrome 필요). 스크린샷은 앱의 얼굴 그림과, 지어낸 측정값을 실제 궁합 규칙에 넣은 결과로 찍는다.
