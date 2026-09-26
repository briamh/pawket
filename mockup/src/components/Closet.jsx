import { useState } from 'react'
import { DOGS, icon } from '../data.js'
import { ITEMS, SLOTS, itemImg } from '../catalog.js'
import Pup, { pupWidth, usePupStyle } from './Pup.jsx'

const PREVIEW_POSES = ['sit', 'happy', 'idle', 'lookUp']

/** Dress-up screen: pick a pup, try on items, buy premium ones with Biscuits. */
export default function Closet({ dogId, onClose, outfits, setOutfits, owned, setOwned, biscuits, setBiscuits, flash }) {
  const [current, setCurrent] = useState(dogId)
  const [slot, setSlot] = useState('all')
  const [pose, setPose] = useState(0)
  const [shake, setShake] = useState(null)
  const outfit = outfits[current] ?? {}
  const dog = DOGS.find((d) => d.id === current)
  const style = usePupStyle()
  const size = style === 'sticker' ? 1.3 : PREVIEW_POSES[pose] === 'sit' ? 1.3 : 1.15

  const wearing = (item) => outfit[item.slot] === item.id

  const tap = (item) => {
    if (!owned.includes(item.id)) {
      if (biscuits < item.price) {
        setShake(item.id)
        setTimeout(() => setShake(null), 500)
        flash(`Need ${item.price - biscuits} more Biscuits`)
        return
      }
      setBiscuits((b) => b - item.price)
      setOwned((o) => [...o, item.id])
      flash(`Bought the ${item.label}! 🦴 −${item.price}`)
    }
    setOutfits((all) => {
      const mine = { ...(all[current] ?? {}) }
      if (mine[item.slot] === item.id) delete mine[item.slot]
      else mine[item.slot] = item.id
      return { ...all, [current]: mine }
    })
    setPose((p) => (p + 1) % PREVIEW_POSES.length) // a little celebratory pose change
  }

  const items = ITEMS.filter((i) => slot === 'all' || i.slot === slot)

  return (
    <div className="closet">
      <header className="closet-head">
        <button className="icon-btn" onClick={onClose} aria-label="Close closet">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <h2>Pup Closet</h2>
        <div className="biscuit-pill small">
          <img src={icon('biscuit')} alt="" />
          <span>{biscuits}</span>
        </div>
      </header>

      <div className="closet-stage">
        <div className="closet-spot" />
        <button
          className="closet-pup"
          style={{ width: Math.round(pupWidth(dog, style) * size) }}
          onClick={() => setPose((p) => (p + 1) % PREVIEW_POSES.length)}
          aria-label="Change pose"
        >
          {/* keyed so every pose change (or tap, for stickers) plays a little bounce */}
          <div key={pose} className="closet-bounce">
            <Pup dogId={current} pose={PREVIEW_POSES[pose]} outfit={outfit} alt={dog.name} />
          </div>
        </button>
        <div className="closet-name">
          <b>{dog.name}</b>
          <span>{dog.breed}</span>
        </div>
        {Object.keys(outfit).length > 0 && (
          <button
            className="closet-clear"
            onClick={() => setOutfits((all) => ({ ...all, [current]: {} }))}
          >
            Take it all off
          </button>
        )}
      </div>

      <div className="closet-dogs" role="tablist" aria-label="Choose a pup">
        {DOGS.map((d) => (
          <button key={d.id} className={d.id === current ? 'on' : ''} onClick={() => setCurrent(d.id)} aria-label={d.name}>
            <Pup dogId={d.id} pose="sit" outfit={outfits[d.id]} />
          </button>
        ))}
      </div>

      <div className="closet-panel">
        <div className="closet-tabs">
          {SLOTS.map((s) => (
            <button key={s.id} className={slot === s.id ? 'on' : ''} onClick={() => setSlot(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="closet-grid">
          {items.map((item) => {
            const isOwned = owned.includes(item.id)
            const on = wearing(item)
            return (
              <button
                key={item.id}
                className={`item-card ${on ? 'on' : ''} ${shake === item.id ? 'shake' : ''}`}
                onClick={() => tap(item)}
              >
                <span className="item-art">
                  <img src={itemImg(item.id)} alt="" />
                </span>
                <span className="item-name">{item.label}</span>
                {on ? (
                  <span className="item-tag worn">Wearing ✓</span>
                ) : isOwned ? (
                  <span className="item-tag free">{item.price ? 'Owned' : 'Free'}</span>
                ) : (
                  <span className="item-tag price">
                    <img src={icon('biscuit')} alt="" /> {item.price}
                  </span>
                )}
              </button>
            )
          })}
          <div className="item-card soon">
            <span className="item-art">
              <img src={icon('gift')} alt="" />
            </span>
            <span className="item-name">More soon</span>
            <span className="item-tag">New drops weekly</span>
          </div>
        </div>
      </div>
    </div>
  )
}
