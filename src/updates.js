// App updates: notice when a new release has downloaded, and let the person switch to it.
//
// How a release reaches a phone:
//   1. The browser downloads the new service worker (src/sw.js) in the background.
//   2. The worker asks any open page "can you show an Update button?" (CAN_PROMPT).
//      A page running this file answers yes, so the worker waits and the button appears.
//      A page from an older release can't answer, so the worker takes over by itself.
//   3. Tapping Update now tells the waiting worker to take over (SKIP_WAITING); the page then
//      reloads once so the screen and the cached files are from the same release.

const listeners = new Set()
let state = { ready: false, checking: false }
let registration = null

const set = (patch) => {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn(state))
}

export function subscribeUpdates(fn) {
  listeners.add(fn)
  fn(state)
  return () => listeners.delete(fn)
}

function watch(reg) {
  registration = reg
  // "waiting" with a controller means a newer release is sitting ready behind the one on screen.
  const mark = () => { if (reg.waiting && navigator.serviceWorker.controller) set({ ready: true }) }
  mark()
  reg.addEventListener('updatefound', () => {
    const next = reg.installing
    if (next) next.addEventListener('statechange', () => { if (next.state === 'installed') mark() })
  })
}

/** Ask the server whether there is a newer release. Resolves true when one is ready or on its way. */
export async function checkForUpdate() {
  if (!('serviceWorker' in navigator)) return false
  const reg = registration || (await navigator.serviceWorker.getRegistration())
  if (!reg) return false
  set({ checking: true })
  try { await reg.update() } catch { /* offline: nothing new to find */ }
  set({ checking: false })
  if (reg.waiting && navigator.serviceWorker.controller) set({ ready: true })
  return Boolean(reg.waiting || reg.installing)
}

/** Switch to the release that is waiting. The page reloads when it has taken over. */
export function applyUpdate() {
  if (registration?.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
  else window.location.reload()
}

export function startUpdates() {
  if (!('serviceWorker' in navigator)) return
  const hadVersion = Boolean(navigator.serviceWorker.controller)
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadVersion || reloaded) return // first visit: there was no earlier release to replace
    reloaded = true
    window.location.reload()
  })
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'CAN_PROMPT') event.ports[0]?.postMessage(true)
  })
  navigator.serviceWorker.ready.then(watch).catch(() => {})
  // A home-screen app is rarely "opened" fresh; check each time it comes back to the front.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  })
}
