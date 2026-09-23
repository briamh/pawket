import { ALL_CATS } from '../data.js'
import { MONTHS, money, totals } from '../utils.js'

export default function Receipt({ todayTxs, onClose, flash }) {
  const now = new Date()
  const start = new Date(now.getFullYear(), 0, 0)
  const tableNo = Math.floor((now - start) / 86400000) // day of year
  const { spent, income } = totals(todayTxs)

  const rows = Object.values(
    todayTxs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => {
        const r = (acc[t.cat] ??= { cat: t.cat, top: 0, qty: 0, sub: 0 })
        r.top = Math.max(r.top, t.amount)
        r.qty += 1
        r.sub += t.amount
        return acc
      }, {}),
  )

  return (
    <div className="scrim receipt-scrim" onClick={onClose}>
      <div className="receipt-drop" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-head">Today’s Receipt</div>
        <div className="receipt">
          <div className="r-title">
            <img src="/assets/icons/pets.webp" alt="" /> Pawket Café
          </div>
          <div className="r-sub">Customer copy</div>
          <div className="r-dash" />
          <div className="r-table">Table No. {tableNo}</div>
          <div className="r-meta">
            <span>Date: {MONTHS[now.getMonth()].slice(0, 3)} {now.getDate()}, {now.getFullYear()}</span>
            <span>Time: All day</span>
            <span>Order: #{String(tableNo).padStart(4, '0')}{now.getFullYear() % 100}</span>
            <span>Server: Mochi</span>
          </div>
          <div className="r-dash" />
          <div className="r-row r-headrow">
            <span>Item</span>
            <span>Top</span>
            <span>Qty</span>
            <span>Subtotal</span>
          </div>
          {rows.length === 0 && <div className="r-empty">Nothing yet — the pups are waiting!</div>}
          {rows.map((r) => (
            <div key={r.cat} className="r-row">
              <span>{ALL_CATS[r.cat].label}</span>
              <span>{r.top.toFixed(2)}</span>
              <span>{r.qty}</span>
              <span>{r.sub.toFixed(2)}</span>
            </div>
          ))}
          <div className="r-dash" />
          <div className="r-total">
            <span>Spent</span>
            <span>{money(spent)}</span>
          </div>
          <div className="r-total">
            <span>Income</span>
            <span>{money(income)}</span>
          </div>
          <div className="r-total r-net">
            <span>Today’s net</span>
            <span>{money(income - spent, { sign: true })}</span>
          </div>
          <div className="r-thanks">Thank you, come again! 🐾</div>
        </div>
        <div className="receipt-actions">
          <button onClick={() => flash('Edit — coming soon')}>
            <img src="/assets/icons/notebook.webp" alt="" />
            Edit
          </button>
          <button onClick={() => flash('Saved receipt image to Photos')}>
            <img src="/assets/icons/travel.webp" alt="" />
            Share
          </button>
        </div>
      </div>
    </div>
  )
}
