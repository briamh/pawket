import { useState } from 'react'
import { dogImg, icon } from '../data.js'
import { money } from '../utils.js'
import { ScreenHeader } from '../components/ui.jsx'
import { usePupStyle } from '../components/Pup.jsx'

const TEMPLATES = [
  { id: 'free', title: 'Free Plan', desc: 'Your goal, your pace', icon: 'savings', tint: 'peach', hot: true },
  { id: '52w', title: '52-Week', desc: '$1 → $52 each week', icon: 'calendar', tint: 'blue' },
  { id: '365', title: '365-Day', desc: 'A little every day', icon: 'bonus', tint: 'pink', hot: true },
  { id: 'monthly', title: 'Monthly', desc: 'Same amount each month', icon: 'investment', tint: 'mint' },
]

export default function Savings({ goHome, flash }) {
  const style = usePupStyle()
  const [plans, setPlans] = useState([
    { id: 'p1', name: 'Japan trip', dog: 'corgi', saved: 1240, goal: 3000, cadence: 'Weekly · $60' },
    { id: 'p2', name: '52-Week Challenge', dog: 'shiba', saved: 666, goal: 1378, cadence: 'Week 36 of 52' },
  ])

  const deposit = (id) => {
    setPlans((ps) => ps.map((p) => (p.id === id ? { ...p, saved: Math.min(p.goal, p.saved + 20) } : p)))
    flash('Saved $20 — good pup! 🐾')
  }

  const total = plans.reduce((s, p) => s + p.saved, 0)

  return (
    <div className="page paws">
      <ScreenHeader onHome={goHome} title="Savings Jar" right={null} />
      <div className="page-body">
        <section className="card jar-hero">
          <div>
            <span className="label">Total saved</span>
            <span className="big">{money(total)}</span>
            <span className="muted">across {plans.length} plans</span>
          </div>
          <img src={icon('savings')} alt="" className="jar-pig" />
        </section>

        <div className="section-head">
          <h3>My plans</h3>
        </div>
        {plans.map((p) => {
          const pct = Math.round((p.saved / p.goal) * 100)
          return (
            <section key={p.id} className="card plan">
              <img className="plan-dog" src={dogImg(p.dog, style)} alt="" />
              <div className="plan-body">
                <div className="plan-top">
                  <b>{p.name}</b>
                  <span className="muted">{p.cadence}</span>
                </div>
                <div className="plan-track">
                  <span style={{ width: `${pct}%` }} />
                  <img src={icon('biscuit')} alt="" style={{ left: `${pct}%` }} />
                </div>
                <div className="plan-foot">
                  <span>
                    <b>{money(p.saved)}</b> of {money(p.goal)} · {pct}%
                  </span>
                  <button className="btn-mini" onClick={() => deposit(p.id)}>
                    + Save
                  </button>
                </div>
              </div>
            </section>
          )
        })}

        <div className="section-head">
          <h3>Start a new plan</h3>
        </div>
        <div className="tpl-grid">
          {TEMPLATES.map((t) => (
            <button key={t.id} className={`tpl tint-${t.tint}`} onClick={() => flash(`${t.title} setup — coming soon`)}>
              {t.hot && <span className="hot">Popular</span>}
              <img src={icon(t.icon)} alt="" />
              <b>{t.title}</b>
              <span>{t.desc}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
