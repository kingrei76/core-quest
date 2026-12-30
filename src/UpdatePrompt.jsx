import { useEffect, useState } from 'react'
import { applyUpdate, subscribeUpdates } from './updates'

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

// A small bar that appears when a newer release has downloaded. Self-styled so it works on every
// screen of both apps: mint on the Team MLP board, dark everywhere else.
export default function UpdatePrompt() {
  const [ready, setReady] = useState(false)
  const [going, setGoing] = useState(false)
  useEffect(() => subscribeUpdates((s) => setReady(s.ready)), [])
  if (!ready) return null
  const mint = window.__HOUSEHOLD__ === true || window.location.pathname.startsWith('/household')
  const bar = {
    position: 'fixed', left: 16, right: 16, bottom: 'calc(max(16px, env(safe-area-inset-bottom)) + 76px)', zIndex: 1000,
    maxWidth: 488, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 10px 10px 16px',
    borderRadius: 16, fontFamily: FONT, fontSize: 14, fontWeight: 600, boxShadow: '0 8px 24px rgba(17, 24, 39, 0.18)',
    background: mint ? '#a7f3d0' : '#1a1a2e', color: mint ? '#05281f' : '#fff', border: mint ? 'none' : '1px solid rgba(255,255,255,0.18)',
  }
  const btn = {
    marginLeft: 'auto', minHeight: 40, fontFamily: FONT, padding: '0 16px', borderRadius: 12, border: 0, fontSize: 14, fontWeight: 700,
    background: mint ? '#05281f' : '#fff', color: mint ? '#a7f3d0' : '#1a1a2e', whiteSpace: 'nowrap',
  }
  return (
    <div style={bar} role="status">
      <span>A new version is ready</span>
      <button type="button" style={btn} disabled={going} onClick={() => { setGoing(true); applyUpdate() }}>
        {going ? 'Updating…' : 'Update now'}
      </button>
    </div>
  )
}
