import { icon } from '../data.js'

const TABS = [
  { id: 'ledger', label: 'Ledger', icon: 'notebook' },
  { id: 'bills', label: 'Bills', icon: 'receipt' },
  null, // center + button
  { id: 'savings', label: 'Savings', icon: 'savings' },
  { id: 'me', label: 'Me', icon: 'pupface' },
]

export default function TabBar({ screen, onNav, onAdd }) {
  return (
    <nav className="tabbar">
      <svg className="tabbar-bg" viewBox="0 0 393 92" preserveAspectRatio="none" aria-hidden>
        <path
          d="M0 14 Q0 4 10 4 H146 C160 4 162 26 196.5 26 C231 26 233 4 247 4 H383 Q393 4 393 14 V92 H0 Z"
          fill="var(--paper)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
      </svg>
      {TABS.map((t, i) =>
        t ? (
          <button
            key={t.id}
            className={`tab ${screen === t.id ? 'on' : ''}`}
            onClick={() => onNav(screen === t.id ? 'home' : t.id)}
          >
            <img src={icon(t.icon)} alt="" />
            <span>{t.label}</span>
          </button>
        ) : (
          <button key={i} className="tab-add" onClick={onAdd} aria-label="Add transaction">
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden>
              <path d="M12 4.5v15M4.5 12h15" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </button>
        ),
      )}
    </nav>
  )
}
