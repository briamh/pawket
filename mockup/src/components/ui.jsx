import { ALL_CATS, dogImg, icon } from '../data.js'
import { usePupStyle } from './Pup.jsx'

// Dog-house button: the "go back to the yard" control on every sub-screen.
export function HomeButton({ onClick }) {
  return (
    <button className="home-btn" onClick={onClick} aria-label="Back to the yard">
      <img src={icon('doghouse')} alt="" />
    </button>
  )
}

export function ScreenHeader({ onHome, title, right }) {
  return (
    <header className="screen-header">
      <HomeButton onClick={onHome} />
      <div className="screen-title">{title}</div>
      <div className="screen-right">{right}</div>
    </header>
  )
}

export function Segmented({ options, value, onChange, small }) {
  return (
    <div className={`segmented ${small ? 'small' : ''}`}>
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

// Hand-drawn-looking underline tabs (used for Expense / Income).
export function ScribbleTabs({ options, value, onChange }) {
  return (
    <div className="scribble-tabs">
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
          {value === o.value && (
            <svg viewBox="0 0 80 14" preserveAspectRatio="none" aria-hidden>
              <path
                d="M3 9 C18 3 30 12 44 7 S70 4 77 8"
                fill="none"
                stroke="var(--pink-deep)"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
      ))}
    </div>
  )
}

export function CatBadge({ cat, size = 44 }) {
  const c = ALL_CATS[cat]
  return (
    <span className={`cat-badge tint-${c?.tint ?? 'cream'}`} style={{ width: size, height: size }}>
      <img src={icon(cat)} alt="" />
    </span>
  )
}

export function Bar({ value, max, color = 'var(--butter)' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <span className="bar">
      <span style={{ width: `${pct}%`, background: color }} />
    </span>
  )
}

export function EmptyState({ text, cta, onCta }) {
  const style = usePupStyle()
  return (
    <div className="empty">
      <img src={dogImg('pug', style)} alt="" />
      <p>{text}</p>
      {cta && (
        <button className="btn-pink" onClick={onCta}>
          {cta}
        </button>
      )}
    </div>
  )
}
