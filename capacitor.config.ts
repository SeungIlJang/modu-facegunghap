import type { CapacitorConfig } from '@capacitor/cli'

// The same guard as ai-human-scanner. An app built with the ad plugin (@capacitor-community/admob) but without an
// AdMob app ID crashes on launch: Android needs it in AndroidManifest.xml, iOS as GADApplicationIdentifier in
// Info.plist. Until this app has its own AdMob app ID, both platforms list their plugins and leave the ad plugin out.
// The web code calls the plugin by name and checks that it exists first, so without it the readings just open.
// When the app ID is set on a platform, remove that platform's includePlugins (docs/RELEASE.md).
const withoutAds = ['@capacitor/filesystem', '@capacitor/share', '@capgo/capacitor-updater']

const config: CapacitorConfig = {
  appId: 'com.moduseries.facegunghap',
  appName: '모두의 관상궁합',
  webDir: 'dist',
  backgroundColor: '#F2F5F3',
  server: { androidScheme: 'https' },
  android: { includePlugins: withoutAds },
  ios: { includePlugins: withoutAds },
  // Over-the-air updates are checked and applied by src/services/liveUpdate.js, never by the plugin on its own.
  // statsUrl and channelUrl are empty so the plugin never reports launches or devices to its maker's servers
  // (its defaults are plugin.capgo.app). The only update traffic is our own ota/latest.json and the bundle zip.
  plugins: { CapacitorUpdater: { autoUpdate: false, statsUrl: '', channelUrl: '' } }
}

export default config
