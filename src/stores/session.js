import { reactive } from 'vue'
import { getMockPerson, getMockResult } from '../services/compatibility.js'

// Everything about the two people (cropped face images, landmarks, measurements, results) lives only here, in
// memory. Nothing is written to storage or sent anywhere; resetSession() drops it, and closing the app ends it.
// consent: whether the user confirmed, once per session, that everyone photographed agreed.
// group: a chosen photo of several people while two faces are being picked from it.
export const session = reactive({ category: 'love', scenario: 'high', names: { a: '', b: '' }, people: { a: null, b: null }, result: null, unlocked: false, error: '', consent: false, group: null })
export const displayName = slot => session.names[slot].trim() || (slot === 'a' ? '첫 번째' : '두 번째')
export function resetSession() {
  session.people.a = null; session.people.b = null; session.result = null; session.unlocked = false; session.error = ''
  session.names.a = ''; session.names.b = ''; session.consent = false; session.group = null
}
// A new face for one slot. Any result for the earlier pair no longer applies.
export function setPerson(slot, person) { session.people[slot] = person; session.result = null; session.unlocked = false; session.error = '' }
export async function fillSlot(slot, personId) { session.people[slot] = await getMockPerson(personId); session.result = null; session.error = '' }
// Direct preview links let a developer inspect every result screen without a camera or calculation.
export async function loadPreview(preview) {
  if (!['high','middle','low','long'].includes(preview)) return
  session.scenario = preview
  session.names.a = ''
  session.names.b = ''
  session.people.a = await getMockPerson(preview === 'low' ? 'c' : 'a')
  session.people.b = await getMockPerson(preview === 'low' ? 'd' : preview === 'middle' ? 'c' : 'b')
  session.result = await getMockResult(preview)
  if (preview === 'long') { session.names.a = '무지개처럼 긴 첫 번째 별명입니다'; session.names.b = '두 번째 사람의 긴 별명입니다' }
}
