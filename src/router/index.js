import { createRouter, createWebHashHistory } from 'vue-router'
import { loadPreview, resetSession, session } from '../stores/session.js'
import { previewEnabled } from '../services/compatibility.js'
const routes = [
  ['/', 'HomeView'], ['/prepare', 'PrepareView'], ['/capture/:slot', 'CaptureView'],
  ['/pair-select', 'PairSelectView'], ['/analysis', 'AnalysisView'], ['/result', 'ResultView'],
  ['/detail', 'DetailView'], ['/share-card', 'ShareCardView'], ['/shared/:code?', 'SharedView'], ['/settings', 'SettingsView'], ['/guide', 'GuideView']
].map(([path, view]) => ({ path, component: () => import(`../views/${view}.vue`) }))
const router = createRouter({ history: createWebHashHistory(), routes, scrollBehavior: () => ({ top: 0 }) })
router.beforeEach(async to => {
  // Back at the start, the faces and results of the last pair are dropped from memory.
  if (to.path === '/') resetSession()
  // The group photo is needed only while its two faces are being picked.
  if (to.path !== '/pair-select') session.group = null
  if (previewEnabled && to.query.demo) await loadPreview(to.query.demo)
})
export default router
