import { useState } from 'react'
import { icon } from '../data.js'
import { MONTHS, money, totals } from '../utils.js'
import { Bar, ScreenHeader } from '../components/ui.jsx'

export default function Bills({ txs, goHome }) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const yearTxs = txs.filter((t) => new Date(t.date).getFullYear() === year)
  const { spent, income } = totals(yearTxs)
  const max = Math.max(spent, income, 1)
  const lastMonth = year === now.getFullYear() ? now.getMonth() : 11

  const months = Array.from({ length: lastMonth + 1 }, (_, m) => {
    const list = yearTxs.filter((t) => new Date(t.date).getMonth() === m)
    return { m, ...totals(list) }
  }).reverse()

  return (
    <div className="page paws">
      <ScreenHeader
        onHome={goHome}
        title={
          <span className="month-picker">
            <button onClick={() => setYear((y) => y - 1)} aria-label="Previous year">‹</button>
            {year} Bills
            <button onClick={() => setYear((y) => y + 1)} aria-label="Next year">›</button>
          </span>
        }
        right={
          <span className="book-chip">
            <img src={icon('calendar')} alt="" />
          </span>
        }
      />
      <div className="page-body">
        <section className="card summary">
          <div className="summary-top">
            <span className="label">{year} balance</span>
            <span className={`big ${income - spent < 0 ? 'neg' : 'pos'}`}>{money(income - spent, { sign: true })}</span>
          </div>
          <div className="summary-line">
            <span>Spent</span>
            <Bar value={spent} max={max} color="var(--butter-deep)" />
            <b>{money(spent)}</b>
          </div>
          <div className="summary-line">
            <span>Income</span>
            <Bar value={income} max={max} color="var(--mint-deep)" />
            <b>{income ? money(income) : '—'}</b>
          </div>
        </section>

        <div className="section-head">
          <h3>Monthly bills</h3>
        </div>
        <div className="notice">
          <img src={icon('bonus')} alt="" />
          Keep logging! Your pup-made monthly report unlocks on the 1st.
        </div>

        <section className="card bills-table">
          <div className="bt-row bt-head">
            <span>Month</span>
            <span>Spent</span>
            <span>Income</span>
            <span>Balance</span>
            <span />
          </div>
          {months.map((r) => {
            const bal = r.income - r.spent
            return (
              <button key={r.m} className="bt-row">
                <span className="bt-m">{MONTHS[r.m].slice(0, 3)}</span>
                <span>{r.spent ? r.spent.toFixed(0) : '0'}</span>
                <span>{r.income ? r.income.toFixed(0) : '0'}</span>
                <span className={bal < 0 ? 'neg' : bal > 0 ? 'pos' : ''}>
                  {bal === 0 ? '0' : `${bal < 0 ? '−' : '+'}${Math.abs(bal).toFixed(0)}`}
                </span>
                <span className="chev">›</span>
              </button>
            )
          })}
        </section>
      </div>
    </div>
  )
}
