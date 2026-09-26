import { useState } from 'react'
import { dogImg, icon } from '../data.js'
import { HomeButton } from '../components/ui.jsx'
import { usePupStyle } from '../components/Pup.jsx'

const TILES = [
  { id: 'books', label: 'Books', icon: 'notebook', tint: 'pink' },
  { id: 'widgets', label: 'Widgets', icon: 'phone', tint: 'blue' },
  { id: 'style', label: 'Personalize', icon: 'beauty', tint: 'butter' },
]

const TOOLS = [
  { label: 'Recurring', icon: 'refund' },
  { label: 'Passcode', icon: 'rent' },
  { label: 'Export', icon: 'travel' },
  { label: 'Import', icon: 'freelance' },
  { label: 'Shopping list', icon: 'groceries' },
  { label: 'Reminders', icon: 'calendar' },
  { label: 'Currency', icon: 'salary' },
  { label: 'Achievements', icon: 'bonus' },
]

const ROWS = [
  { label: '365-day logging streak', icon: 'gift', badge: 'Day 128' },
  { label: 'Daily check-in', icon: 'biscuit' },
  { label: 'iCloud sync', icon: 'doghouse', badge: 'On' },
  { label: 'Feedback', icon: 'other' },
  { label: 'About Pawket', icon: 'pupface' },
]

export default function Me({ txs, goHome, flash }) {
  const style = usePupStyle()
  const [name] = useState('Pawket Pal')
  const days = new Set(txs.map((t) => t.date.slice(0, 10))).size
  const soon = (l) => () => flash(`${l} — coming soon`)

  return (
    <div className="page me">
      <div className="me-head">
        <div className="me-top">
          <HomeButton onClick={goHome} />
          <button className="icon-btn" onClick={soon('Settings')} aria-label="Settings">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
              <circle cx="12" cy="12" r="3.2" fill="none" stroke="var(--ink)" strokeWidth="2" />
              <path
                d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"
                stroke="var(--ink)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <div className="avatar">
          <img src={dogImg('samoyed', style)} alt="" />
        </div>
        <div className="me-name">{name} ✎</div>
        <div className="me-stats">
          <span>
            Days logged <b>{days + 110}</b>
          </span>
          <i />
          <span>
            Entries <b>{txs.length + 309}</b>
          </span>
        </div>
      </div>

      <div className="page-body me-body">
        <section className="card premium">
          <img src={icon('bonus')} alt="" />
          <div>
            <b>Pawket Plus</b>
            <span>Lifetime · 50% off this week</span>
          </div>
          <button className="btn-pink small" onClick={soon('Pawket Plus')}>
            Upgrade
          </button>
        </section>

        <div className="sync-note">
          <span>!</span> Sign in with Apple to sync across your devices.
        </div>

        <div className="tiles">
          {TILES.map((t) => (
            <button key={t.id} className={`tile tint-${t.tint}`} onClick={soon(t.label)}>
              <img src={icon(t.icon)} alt="" />
              {t.label}
            </button>
          ))}
        </div>

        <section className="card tools">
          {TOOLS.map((t) => (
            <button key={t.label} onClick={soon(t.label)}>
              <img src={icon(t.icon)} alt="" />
              <span>{t.label}</span>
            </button>
          ))}
        </section>

        <section className="card rows">
          {ROWS.map((r) => (
            <button key={r.label} className="row" onClick={soon(r.label)}>
              <img src={icon(r.icon)} alt="" />
              <span>{r.label}</span>
              {r.badge && <em>{r.badge}</em>}
              <i className="chev">›</i>
            </button>
          ))}
        </section>
      </div>
    </div>
  )
}
