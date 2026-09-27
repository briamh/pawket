import { useMemo, useState } from 'react'
import { ACCOUNTS, ALL_CATS, CHART_COLORS, CHART_OTHER, icon } from '../data.js'
import { MONTHS, WEEKDAYS, dayKey, inMonth, money, totals } from '../utils.js'
import { Bar, CatBadge, EmptyState, ScreenHeader, Segmented } from '../components/ui.jsx'
import { CameraIcon, PhotoPicker, PhotoViewer } from '../components/ReceiptPhoto.jsx'

export default function Ledger({ txs, setTxs, goHome, flash, initialTab }) {
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [tab, setTab] = useState(['stats', 'accounts'].includes(initialTab) ? initialTab : 'records')
  const [openId, setOpenId] = useState(null) // record whose details are showing
  const openTx = txs.find((t) => t.id === openId)
  const setReceipt = (id, receipt) => setTxs((all) => all.map((t) => (t.id === id ? { ...t, receipt } : t)))

  const monthTxs = useMemo(() => txs.filter((t) => inMonth(t.date, ym.y, ym.m)), [txs, ym])
  const shift = (n) =>
    setYm(({ y, m }) => {
      const t = new Date(y, m + n, 1)
      return { y: t.getFullYear(), m: t.getMonth() }
    })

  return (
    <>
      <div className="page paws">
        <ScreenHeader
          onHome={goHome}
          title={
            <span className="month-picker">
              <button onClick={() => shift(-1)} aria-label="Previous month">‹</button>
              {MONTHS[ym.m]} {ym.y}
              <button onClick={() => shift(1)} aria-label="Next month">›</button>
            </span>
          }
          right={
            <span className="book-chip">
              <img src={icon('notebook')} alt="" />
            </span>
          }
        />
        <div className="page-tabs">
          <Segmented
            options={[
              { value: 'records', label: 'Records' },
              { value: 'stats', label: 'Stats' },
              { value: 'accounts', label: 'Accounts' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>
        <div className="page-body">
          {tab === 'records' && (
            <Records monthTxs={monthTxs} ym={ym} initialView={initialTab === 'cal' ? 'cal' : 'list'} onOpen={setOpenId} />
          )}
          {tab === 'stats' && <Stats monthTxs={monthTxs} ym={ym} />}
          {tab === 'accounts' && <Accounts txs={txs} />}
        </div>
      </div>
      {openTx && (
        <TxDetail
          tx={openTx}
          onClose={() => setOpenId(null)}
          setReceipt={(receipt) => setReceipt(openTx.id, receipt)}
          flash={flash}
        />
      )}
    </>
  )
}

function MonthSummary({ monthTxs, budget = 2500 }) {
  const { spent, income } = totals(monthTxs)
  const left = budget - spent
  const max = Math.max(spent, income, 1)
  return (
    <section className="card summary">
      <div className="summary-top">
        <span className="label">Month balance</span>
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
      <div className="budget-row">
        <img src={icon('savings')} alt="" />
        <div>
          <b>Budget</b> {money(Math.max(0, left))} left of {money(budget)}
          <Bar value={spent} max={budget} color={left < 0 ? 'var(--pink-deep)' : 'var(--blue-deep)'} />
        </div>
      </div>
    </section>
  )
}

function Records({ monthTxs, ym, initialView, onOpen }) {
  const [view, setView] = useState(initialView)
  const groups = useMemo(() => {
    const g = {}
    for (const t of [...monthTxs].sort((a, b) => new Date(b.date) - new Date(a.date))) {
      ;(g[dayKey(t.date)] ??= []).push(t)
    }
    return Object.values(g)
  }, [monthTxs])

  return (
    <>
      <MonthSummary monthTxs={monthTxs} />
      <div className="section-head">
        <h3>Records</h3>
        <Segmented
          small
          options={[
            { value: 'list', label: 'List' },
            { value: 'cal', label: 'Calendar' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      {view === 'cal' ? (
        <Calendar monthTxs={monthTxs} ym={ym} />
      ) : groups.length === 0 ? (
        <EmptyState text="No entries this month yet — the pups are waiting!" />
      ) : (
        groups.map((list) => {
          const t0 = new Date(list[0].date)
          const { spent, income } = totals(list)
          return (
            <section key={dayKey(list[0].date)} className="card day-card">
              <div className="day-head">
                <span>
                  {MONTHS[t0.getMonth()].slice(0, 3)} {t0.getDate()} · {WEEKDAYS[t0.getDay()]}
                </span>
                <span className="muted">
                  {spent > 0 && `Spent ${money(spent)}`}
                  {spent > 0 && income > 0 && '  ·  '}
                  {income > 0 && `In ${money(income)}`}
                </span>
              </div>
              {list.map((t) => (
                <button key={t.id} className="tx-row" onClick={() => onOpen(t.id)}>
                  <CatBadge cat={t.cat} size={40} />
                  <div className="tx-mid">
                    <b>
                      {ALL_CATS[t.cat].label}
                      {t.receipt && (
                        <span className="tx-receipt" aria-label="Has receipt photo">
                          <CameraIcon size={13} />
                        </span>
                      )}
                    </b>
                    <span>{t.note}</span>
                  </div>
                  <span className={`tx-amt ${t.type}`}>
                    {t.type === 'expense' ? '−' : '+'}
                    {money(t.amount)}
                  </span>
                </button>
              ))}
            </section>
          )
        })
      )}
    </>
  )
}

/** One record's details, with its receipt photo (or a button to add one). */
function TxDetail({ tx, onClose, setReceipt, flash }) {
  const [viewing, setViewing] = useState(false)
  const d = new Date(tx.date)
  const acct = ACCOUNTS.find((a) => a.id === tx.account)
  const attach = (src) => {
    setReceipt(src)
    flash?.(tx.receipt ? 'Receipt photo replaced 📸' : 'Receipt attached 📸')
  }

  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal-card tx-detail" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn tx-detail-close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <CatBadge cat={tx.cat} size={56} />
        <b className="tx-detail-cat">{ALL_CATS[tx.cat].label}</b>
        <span className={`tx-detail-amt ${tx.type}`}>
          {tx.type === 'expense' ? '−' : '+'}
          {money(tx.amount)}
        </span>
        <dl className="tx-detail-facts">
          <dt>Note</dt>
          <dd>{tx.note}</dd>
          <dt>Date</dt>
          <dd>
            {WEEKDAYS[d.getDay()]}, {MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()} ·{' '}
            {d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </dd>
          <dt>{tx.type === 'expense' ? 'Paid with' : 'Into'}</dt>
          <dd>{acct?.label ?? '—'}</dd>
        </dl>

        {tx.receipt ? (
          <button className="tx-detail-photo" onClick={() => setViewing(true)} aria-label="Open receipt photo">
            <img src={tx.receipt} alt="Receipt" />
            <span>Tap to view receipt</span>
          </button>
        ) : (
          <PhotoPicker className="tx-detail-add" placement="up" label="Add a receipt photo" onPick={attach} onError={flash}>
            <CameraIcon size={20} /> Add receipt photo
          </PhotoPicker>
        )}
      </div>

      {viewing && tx.receipt && (
        <div onClick={(e) => e.stopPropagation()}>
          <PhotoViewer
            src={tx.receipt}
            title={tx.note}
            onClose={() => setViewing(false)}
            onRetake={attach}
            onRemove={() => {
              setReceipt(null)
              setViewing(false)
              flash?.('Receipt photo removed')
            }}
          />
        </div>
      )}
    </div>
  )
}

function Calendar({ monthTxs, ym }) {
  const first = new Date(ym.y, ym.m, 1).getDay()
  const days = new Date(ym.y, ym.m + 1, 0).getDate()
  const today = new Date()
  const byDay = {}
  for (const t of monthTxs) {
    const d = new Date(t.date).getDate()
    const r = (byDay[d] ??= { spent: 0, income: 0 })
    if (t.type === 'expense') r.spent += t.amount
    else r.income += t.amount
  }
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <section className="card cal">
      <div className="cal-grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="cal-wd">
            {w[0]}
          </span>
        ))}
        {cells.map((d, i) => {
          const r = d && byDay[d]
          const isT = d && today.getFullYear() === ym.y && today.getMonth() === ym.m && today.getDate() === d
          return (
            <div key={i} className={`cal-cell ${!d ? 'blank' : ''} ${r ? 'logged' : ''} ${isT ? 'today' : ''}`}>
              {d && <span className="cal-d">{d}</span>}
              {r?.spent > 0 && <span className="cal-out">−{Math.round(r.spent)}</span>}
              {r?.income > 0 && <span className="cal-in">+{Math.round(r.income)}</span>}
            </div>
          )
        })}
      </div>
      <p className="cal-legend">
        <i className="sw logged" /> logged <i className="sw" /> no entries
      </p>
    </section>
  )
}

function Stats({ monthTxs, ym }) {
  const [type, setType] = useState('expense')
  const [hover, setHover] = useState(null)
  const list = monthTxs.filter((t) => t.type === type)
  const total = list.reduce((s, t) => s + t.amount, 0)

  // Top 5 categories keep fixed palette slots; the rest fold into "Other".
  const byCat = Object.entries(
    list.reduce((a, t) => ((a[t.cat] = (a[t.cat] ?? 0) + t.amount), a), {}),
  ).sort((a, b) => b[1] - a[1])
  const slices = byCat.slice(0, 5).map(([cat, v], i) => ({ key: cat, label: ALL_CATS[cat].label, v, color: CHART_COLORS[i] }))
  const rest = byCat.slice(5).reduce((s, [, v]) => s + v, 0)
  if (rest > 0) slices.push({ key: '__other', label: 'Other', v: rest, color: CHART_OTHER })

  // daily bars
  const days = new Date(ym.y, ym.m + 1, 0).getDate()
  const daily = Array.from({ length: days }, (_, i) => ({ d: i + 1, v: 0 }))
  for (const t of list) daily[new Date(t.date).getDate() - 1].v += t.amount
  const dmax = Math.max(...daily.map((x) => x.v), 1)
  // cap huge outliers (rent) so small days stay readable
  const sortedV = daily.map((x) => x.v).filter(Boolean).sort((a, b) => a - b)
  const cap = sortedV.length > 3 ? Math.max(sortedV[Math.floor(sortedV.length * 0.8)] * 1.6, 1) : dmax

  return (
    <>
      <div className="section-head">
        <Segmented
          small
          options={[
            { value: 'expense', label: 'Spending' },
            { value: 'income', label: 'Income' },
          ]}
          value={type}
          onChange={setType}
        />
        <Segmented
          small
          options={[
            { value: 'w', label: 'W' },
            { value: 'm', label: 'M' },
            { value: 'y', label: 'Y' },
          ]}
          value="m"
          onChange={() => {}}
        />
      </div>
      {total === 0 ? (
        <EmptyState text="Nothing to chart yet this month." />
      ) : (
        <>
          <section className="card">
            <h4 className="card-title">By category</h4>
            <div className="donut-wrap">
              <Donut slices={slices} total={total} hover={hover} setHover={setHover} />
              <ul className="legend">
                {slices.map((s) => (
                  <li
                    key={s.key}
                    className={hover && hover !== s.key ? 'dim' : ''}
                    onMouseEnter={() => setHover(s.key)}
                    onMouseLeave={() => setHover(null)}
                  >
                    <i style={{ background: s.color }} />
                    <span>{s.label}</span>
                    <b>{Math.round((s.v / total) * 100)}%</b>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="card">
            <h4 className="card-title">Daily {type === 'expense' ? 'spending' : 'income'}</h4>
            <DailyBars daily={daily} cap={cap} />
          </section>
          <section className="card">
            <h4 className="card-title">Top categories</h4>
            {byCat.slice(0, 5).map(([cat, v]) => (
              <div key={cat} className="rank-row">
                <CatBadge cat={cat} size={36} />
                <div className="rank-mid">
                  <div>
                    <b>{ALL_CATS[cat].label}</b>
                    <span>{money(v)}</span>
                  </div>
                  <Bar value={v} max={byCat[0][1]} color="var(--butter-deep)" />
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  )
}

function Donut({ slices, total, hover, setHover }) {
  const R = 54
  const r = 34
  const cx = 64
  const cy = 64
  let a0 = -Math.PI / 2
  const gap = slices.length > 1 ? 0.035 : 0
  const arcs = slices.map((s) => {
    const a1 = a0 + (s.v / total) * Math.PI * 2
    const from = a0 + gap / 2
    const to = Math.max(from + 0.001, a1 - gap / 2)
    a0 = a1
    const large = to - from > Math.PI ? 1 : 0
    const p = (rad, ang) => [cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]
    const [x1, y1] = p(R, from)
    const [x2, y2] = p(R, to)
    const [x3, y3] = p(r, to)
    const [x4, y4] = p(r, from)
    return {
      ...s,
      d: `M${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${r} ${r} 0 ${large} 0 ${x4} ${y4} Z`,
    }
  })
  const h = slices.find((s) => s.key === hover)
  return (
    <svg viewBox="0 0 128 128" className="donut" role="img" aria-label="Spending by category">
      {arcs.map((a) => (
        <path
          key={a.key}
          d={a.d}
          fill={a.color}
          opacity={hover && hover !== a.key ? 0.35 : 1}
          onMouseEnter={() => setHover(a.key)}
          onMouseLeave={() => setHover(null)}
        >
          <title>
            {a.label}: {money(a.v)}
          </title>
        </path>
      ))}
      <text x="64" y="60" textAnchor="middle" className="donut-k">
        {h ? h.label : 'Total'}
      </text>
      <text x="64" y="76" textAnchor="middle" className="donut-v">
        {money(h ? h.v : total).replace('.00', '')}
      </text>
    </svg>
  )
}

function DailyBars({ daily, cap }) {
  const [hi, setHi] = useState(null)
  const W = 320
  const H = 110
  const bw = W / daily.length
  const today = new Date().getDate()
  return (
    <div className="bars-wrap">
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="bars" role="img" aria-label="Daily totals">
        <line x1="0" x2={W} y1={H} y2={H} stroke="var(--line)" />
        {daily.map((x, i) => {
          const h = x.v ? Math.max(3, (Math.min(x.v, cap) / cap) * (H - 8)) : 0
          return (
            <g key={x.d} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)}>
              <rect x={i * bw} y="0" width={bw} height={H} fill="transparent" />
              {h > 0 && (
                <rect
                  x={i * bw + 1.5}
                  y={H - h}
                  width={bw - 3}
                  height={h}
                  rx="2.5"
                  fill={x.d === today ? 'var(--ink)' : '#5B9BD5'}
                  opacity={hi != null && hi !== i ? 0.45 : 1}
                />
              )}
              {x.v > cap && <text x={i * bw + bw / 2} y="8" textAnchor="middle" className="bar-cap">↑</text>}
              {(x.d === 1 || x.d % 7 === 0) && (
                <text x={i * bw + bw / 2} y={H + 13} textAnchor="middle" className="bar-lbl">
                  {x.d}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {hi != null && (
        <div className="bar-tip" style={{ left: `${((hi + 0.5) / daily.length) * 100}%` }}>
          Day {daily[hi].d}: <b>{money(daily[hi].v)}</b>
        </div>
      )}
    </div>
  )
}

function Accounts({ txs }) {
  const balances = ACCOUNTS.map((a) => {
    const net = txs
      .filter((t) => t.account === a.id)
      .reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
    return { ...a, bal: a.start + net }
  })
  const assets = balances.filter((b) => b.bal > 0).reduce((s, b) => s + b.bal, 0)
  const debt = balances.filter((b) => b.bal < 0).reduce((s, b) => s - b.bal, 0)
  return (
    <>
      <section className="card networth">
        <span className="label">Net worth</span>
        <span className="big">{money(assets - debt)}</span>
        <div className="nw-row">
          <span>
            Assets <b>{money(assets)}</b>
          </span>
          <span>
            Owed <b className="neg">{money(debt)}</b>
          </span>
        </div>
      </section>
      {balances.map((a) => (
        <section key={a.id} className="card acct-card">
          <span className="cat-badge tint-blue" style={{ width: 44, height: 44 }}>
            <img src={icon(a.icon)} alt="" />
          </span>
          <div className="tx-mid">
            <b>{a.label}</b>
            <span>{a.bal < 0 ? 'Balance owed' : 'Available'}</span>
          </div>
          <span className={`tx-amt ${a.bal < 0 ? 'expense' : ''}`}>{money(a.bal, { sign: a.bal < 0 })}</span>
        </section>
      ))}
      <button className="dashed-btn">+ Add account</button>
    </>
  )
}
