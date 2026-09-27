import { useEffect, useState } from 'react'
import { ACCOUNTS, EXPENSE_CATS, INCOME_CATS, icon } from '../data.js'
import { evalExpr, money } from '../utils.js'
import { CatBadge, ScribbleTabs } from './ui.jsx'
import { CameraIcon, PhotoPicker, PhotoViewer } from './ReceiptPhoto.jsx'

const KEYS = ['7', '8', '9', 'date', '4', '5', '6', '+', '1', '2', '3', '-', '.', '0', 'del', 'done']

export default function AddSheet({ open, onClose, onSave, flash }) {
  const [type, setType] = useState('expense')
  const [cat, setCat] = useState('food')
  const [expr, setExpr] = useState('')
  const [note, setNote] = useState('')
  const [account, setAccount] = useState('credit')
  const [showAccounts, setShowAccounts] = useState(false)
  const [receipt, setReceipt] = useState(null) // photo of the receipt, as a data URL
  const [viewing, setViewing] = useState(false)

  useEffect(() => {
    if (open) {
      setExpr('')
      setNote('')
      setShowAccounts(false)
      setReceipt(null)
      setViewing(false)
    }
  }, [open])

  const cats = type === 'expense' ? EXPENSE_CATS : INCOME_CATS
  const hasOp = /\d[+-]/.test(expr)
  const amount = evalExpr(expr)

  const press = (k) => {
    if (k === 'del') return setExpr((e) => e.slice(0, -1))
    if (k === 'date') return
    if (k === 'done') {
      if (hasOp) return setExpr(String(Math.round(amount * 100) / 100))
      if (amount <= 0) return
      onSave({ type, cat, amount: Math.round(amount * 100) / 100, note: note || labelFor(cat), account, date: new Date().toISOString(), receipt })
      return
    }
    setExpr((e) => {
      const last = e.slice(-1)
      if ((k === '+' || k === '-') && (e === '' || /[+-]/.test(last))) return e
      if (k === '.') {
        const cur = e.split(/[+-]/).pop()
        if (cur.includes('.')) return e
        return e + (cur === '' ? '0.' : '.')
      }
      const cur = e.split(/[+-]/).pop()
      if (cur.includes('.') && cur.split('.')[1].length >= 2) return e
      if (e.length > 14) return e
      return e + k
    })
  }

  const labelFor = (id) => [...EXPENSE_CATS, ...INCOME_CATS].find((c) => c.id === id)?.label
  const acct = ACCOUNTS.find((a) => a.id === account)

  return (
    <div className={`sheet ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="sheet-head">
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <ScribbleTabs
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
          value={type}
          onChange={(v) => {
            setType(v)
            setCat(v === 'expense' ? 'food' : 'salary')
          }}
        />
        <div className="sheet-book">
          <img src={icon('notebook')} alt="" /> Default
        </div>
      </div>

      <div className="cat-grid">
        {cats.map((c) => (
          <button key={c.id} className={`cat-cell ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
            <CatBadge cat={c.id} size={54} />
            <span>{c.label}</span>
          </button>
        ))}
        <button className="cat-cell" onClick={() => {}}>
          <span className="cat-badge tint-cream add-cat" style={{ width: 54, height: 54 }}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
              <path d="M12 5v14M5 12h14" stroke="var(--ink-soft)" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
          <span>Edit</span>
        </button>
      </div>

      <div className="keypad-panel">
        {showAccounts && (
          <div className="account-pop">
            <div className="account-pop-title">Pay from</div>
            {ACCOUNTS.map((a) => (
              <button
                key={a.id}
                className={a.id === account ? 'on' : ''}
                onClick={() => {
                  setAccount(a.id)
                  setShowAccounts(false)
                }}
              >
                <img src={icon(a.icon)} alt="" /> {a.label}
              </button>
            ))}
          </div>
        )}
        <div className="entry-row">
          <button className="acct-chip" onClick={() => setShowAccounts((s) => !s)} aria-label="Choose account">
            <img src={icon(acct.icon)} alt="" />
          </button>
          {receipt ? (
            <button className="receipt-thumb" onClick={() => setViewing(true)} aria-label="View receipt photo">
              <img src={receipt} alt="" />
              <i aria-hidden>✓</i>
            </button>
          ) : (
            <PhotoPicker
              className="acct-chip camera-chip"
              label="Add a receipt photo"
              onPick={(src) => {
                setReceipt(src)
                flash?.('Receipt attached 📸')
              }}
              onError={flash}
            >
              <CameraIcon />
            </PhotoPicker>
          )}
          <div className="entry-field">
            <input placeholder="Add a note…" value={note} onChange={(e) => setNote(e.target.value)} />
            <span className={`entry-amount ${type}`}>{expr ? `$${expr.replace(/-/g, ' − ').replace(/\+/g, ' + ')}` : money(0)}</span>
          </div>
        </div>
        <div className="keypad">
          {KEYS.map((k) => (
            <button
              key={k}
              className={`key ${k === 'done' ? 'key-done' : ''} ${['date', '+', '-'].includes(k) ? 'key-side' : ''}`}
              onClick={() => press(k)}
            >
              {k === 'del' ? (
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
                  <path d="M9 5h11v14H9l-6-7 6-7Z" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
                  <path d="m12 9.5 5 5m0-5-5 5" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
                </svg>
              ) : k === 'date' ? (
                <span className="key-date">
                  <img src={icon('calendar')} alt="" /> Today
                </span>
              ) : k === 'done' ? (
                hasOp ? '=' : 'Done'
              ) : k === '-' ? (
                '−'
              ) : (
                k
              )}
            </button>
          ))}
        </div>
      </div>

      {viewing && receipt && (
        <PhotoViewer
          src={receipt}
          title="Receipt"
          onClose={() => setViewing(false)}
          onRetake={setReceipt}
          onRemove={() => {
            setReceipt(null)
            setViewing(false)
          }}
        />
      )}
    </div>
  )
}
