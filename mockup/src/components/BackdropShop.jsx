import { useState } from 'react'
import { icon } from '../data.js'
import { BACKDROPS } from '../catalog.js'

/** Buy and switch yard backdrops with Biscuits. */
export default function BackdropShop({ onClose, backdrop, setBackdrop, owned, setOwned, biscuits, setBiscuits, flash }) {
  const [confirm, setConfirm] = useState(null)
  const [shake, setShake] = useState(null)

  const choose = (b) => {
    if (owned.includes(b.id)) {
      setBackdrop(b.id)
      flash(`Welcome to the ${b.name}! 🐾`)
      onClose()
      return
    }
    if (biscuits < b.price) {
      setShake(b.id)
      setTimeout(() => setShake(null), 500)
      flash(`Need ${b.price - biscuits} more Biscuits`)
      return
    }
    setConfirm(b)
  }

  const buy = () => {
    const b = confirm
    setBiscuits((x) => x - b.price)
    setOwned((o) => [...o, b.id])
    setBackdrop(b.id)
    setConfirm(null)
    flash(`Unlocked ${b.name}! 🦴 −${b.price}`)
    onClose()
  }

  return (
    <div className="shop">
      <header className="closet-head">
        <button className="icon-btn" onClick={onClose} aria-label="Close shop">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
        <h2>Yard Shop</h2>
        <div className="biscuit-pill small">
          <img src={icon('biscuit')} alt="" />
          <span>{biscuits}</span>
        </div>
      </header>
      <div className="shop-awning" aria-hidden />
      <p className="shop-sub">New places for your pups to play. Earn Biscuits by logging, checking in and petting pups.</p>

      <div className="shop-list">
        {BACKDROPS.map((b) => {
          const isOwned = owned.includes(b.id)
          const active = backdrop === b.id
          return (
            <button
              key={b.id}
              className={`scene-card ${active ? 'on' : ''} ${shake === b.id ? 'shake' : ''}`}
              onClick={() => choose(b)}
            >
              <span className="scene-thumb">
                <img src={`/assets/backdrops/${b.file}.webp`} alt="" />
                {b.weather && <em>{b.weather === 'snow' ? '❄ Snowfall' : '🌸 Petals'}</em>}
              </span>
              <span className="scene-info">
                <b>{b.name}</b>
                <span>{b.blurb}</span>
              </span>
              {active ? (
                <span className="item-tag worn">In use</span>
              ) : isOwned ? (
                <span className="item-tag free">Use</span>
              ) : (
                <span className="item-tag price">
                  <img src={icon('biscuit')} alt="" /> {b.price}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {confirm && (
        <div className="scrim" onClick={() => setConfirm(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ribbon">Unlock scene?</div>
            <img className="confirm-thumb" src={`/assets/backdrops/${confirm.file}.webp`} alt="" />
            <p className="modal-sub">
              Buy <b>{confirm.name}</b> for <b>{confirm.price} Biscuits</b>? You’ll have {biscuits - confirm.price} left.
            </p>
            <div className="confirm-row">
              <button className="btn-ghost" onClick={() => setConfirm(null)}>
                Not now
              </button>
              <button className="btn-butter" onClick={buy}>
                Unlock 🦴 {confirm.price}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
