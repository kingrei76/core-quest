// Small shared pieces for the household screens.

export function Icon({ name, size = 22 }) {
  const paths = {
    home: <><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></>,
    overview: <path d="M4 11l8-7 8 7v9H4z" />,
    recurring: <><path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M20 4v4h-4M4 20v-4h4" /></>,
    categorize: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.5" /></>,
    goals: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></>,
    settings: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
    lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

export function Tag({ tone = 'gray', children }) {
  return <span className={`hh-tag ${tone}`}>{children}</span>
}

export function Bar({ pct, className = '' }) {
  return (
    <div className={`hh-bar ${className}`}>
      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  )
}

/** Bottom sheet. Tapping the dark area closes it. */
export function Sheet({ title, onClose, children }) {
  return (
    <div className="hh-scrim" onClick={onClose}>
      <div className="hh-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="hh-between">
          <h2>{title}</h2>
          <button type="button" className="hh-pill" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, children }) {
  return (
    <label className="hh-field">
      {label}
      {children}
    </label>
  )
}
