import { useState } from 'react'
import { DOGS, LOCKED_DOGS, TIPS, dogImg, icon } from '../data.js'
import Receipt from '../components/Receipt.jsx'
import Yard from '../components/Yard.jsx'
import { pupSrc, stickerSrc, usePupStyle } from '../components/Pup.jsx'

const SIDE_BUTTONS = [
  { id: 'checkin', icon: 'calendar', label: 'Check-in', dot: true },
  { id: 'dogex', icon: 'dogex', label: 'Dog-ex' },
  { id: 'shop', icon: 'shop', label: 'Shop', dot: true },
  { id: 'closet', icon: 'clothing', label: 'Closet' },
  { id: 'gift', icon: 'gift', label: 'Gifts' },
  { id: 'streak', icon: 'bonus', label: '365' },
]

export default function Home({
  visitors,
  setVisitors,
  todayTxs,
  biscuits,
  setBiscuits,
  flash,
  overlay,
  setOverlay,
  outfits,
  backdrop,
  onOpenCloset,
  onOpenShop,
  onSwitchStyle,
}) {
  const [tip, setTip] = useState(null)
  const seenIds = visitors.map((v) => v.dogId)

  return (
    <div className="home" onPointerDown={() => setTip(null)}>
      <Yard
        visitors={visitors}
        setVisitors={setVisitors}
        setBiscuits={setBiscuits}
        onPull={() => setOverlay('receipt')}
        outfits={outfits}
        backdrop={backdrop}
        onOpenCloset={onOpenCloset}
      />

      {/* top-left: currency + tip pup */}
      <div className="hud-left">
        <div className="biscuit-pill">
          <img src={icon('biscuit')} alt="" />
          <span>{biscuits}</span>
        </div>
        <button
          className="tip-pup"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setTip(TIPS[Math.floor(Math.random() * TIPS.length)])}
        >
          <img src={icon('pupface')} alt="" />
          <span>Daily tip</span>
        </button>
        {tip && <div className="tip-bubble">{tip}</div>}
        <StyleToggle onSwitch={onSwitchStyle} />
      </div>

      {/* right column of round buttons */}
      <div className="hud-right">
        {SIDE_BUTTONS.map((b) => (
          <button
            key={b.id}
            className="side-btn"
            onClick={() => {
              if (['checkin', 'dogex'].includes(b.id)) setOverlay(b.id)
              else if (b.id === 'shop') onOpenShop()
              else if (b.id === 'closet') onOpenCloset(visitors[0]?.dogId ?? DOGS[0].id)
              else flash(`${b.label} — coming soon`)
            }}
          >
            <img src={icon(b.icon)} alt="" />
            <span>{b.label}</span>
            {b.dot && <i className="dot" />}
          </button>
        ))}
      </div>

      <div className="visits-chip">
        <img src={icon('pets')} alt="" />
        {visitors.length}/3 pups visited today
      </div>

      {overlay === 'receipt' && <Receipt todayTxs={todayTxs} onClose={() => setOverlay(null)} flash={flash} />}
      {overlay === 'checkin' && (
        <CheckIn
          onClose={() => setOverlay(null)}
          onClaim={() => {
            setBiscuits((b) => b + 20)
            setOverlay(null)
            flash('Checked in! 🦴 +20')
          }}
        />
      )}
      {overlay === 'dogex' && <DogEx seenIds={seenIds} onClose={() => setOverlay(null)} />}
    </div>
  )
}

// Sticker ↔ Animated pup switch. The app shows a short loading screen while it swaps.
const STYLE_OPTIONS = [
  { id: 'sticker', label: 'Sticker', face: stickerSrc('samoyed') },
  { id: 'animated', label: 'Animated', face: pupSrc('samoyed', 'sit') },
]

function StyleToggle({ onSwitch }) {
  const style = usePupStyle()
  return (
    <div className="style-toggle" role="radiogroup" aria-label="Pup style" onPointerDown={(e) => e.stopPropagation()}>
      {STYLE_OPTIONS.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={style === o.id}
          className={style === o.id ? 'on' : ''}
          onClick={() => style !== o.id && onSwitch(o.id)}
        >
          <span className={`st-face ${o.id}`} style={{ backgroundImage: `url(${o.face})` }} />
          {o.label}
        </button>
      ))}
    </div>
  )
}

function CheckIn({ onClose, onClaim }) {
  const days = [
    { d: 'Mon', r: '🦴 10', done: true },
    { d: 'Tue', r: '🦴 10', today: true },
    { d: 'Wed', r: 'Kibble ×1' },
    { d: 'Thu', r: '🦴 20' },
    { d: 'Fri', r: 'Kibble ×2' },
    { d: 'Sat', r: '🦴 30' },
  ]
  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ribbon blue">Daily check-in</div>
        <p className="modal-sub">Check in 7 days in a row for a mystery backyard toy!</p>
        <div className="checkin-grid">
          {days.map((x) => (
            <div key={x.d} className={`ck ${x.done ? 'done' : ''} ${x.today ? 'today' : ''}`}>
              <span className="ck-day">{x.today ? 'Today' : x.d}</span>
              <span className="ck-reward">{x.done ? '✓' : x.r}</span>
            </div>
          ))}
          <div className="ck big">
            <img src={icon('gift')} alt="" />
            <span className="ck-day">Sun · Mystery gift</span>
          </div>
        </div>
        <button className="btn-butter" onClick={onClaim}>
          Claim today 🦴 +20
        </button>
      </div>
    </div>
  )
}

function DogEx({ seenIds, onClose }) {
  const style = usePupStyle()
  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal-card dogex" onClick={(e) => e.stopPropagation()}>
        <div className="ribbon mint">Dog-ex</div>
        <p className="modal-sub">
          {DOGS.length} of {DOGS.length + LOCKED_DOGS.length} pups met
        </p>
        <div className="dogex-grid">
          {DOGS.map((d) => (
            <div key={d.id} className="dogex-cell">
              <div className="dogex-img">
                <img src={dogImg(d.id, style)} alt="" />
                {seenIds.includes(d.id) && <span className="here">In yard</span>}
              </div>
              <b>{d.name}</b>
              <span>
                {d.breed} · <em className={`rar ${d.rarity.toLowerCase()}`}>{d.rarity}</em>
              </span>
            </div>
          ))}
          {LOCKED_DOGS.map((b) => (
            <div key={b} className="dogex-cell locked">
              <div className="dogex-img">
                <img src={dogImg('samoyed', style)} alt="" />
              </div>
              <b>???</b>
              <span>Keep logging!</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
