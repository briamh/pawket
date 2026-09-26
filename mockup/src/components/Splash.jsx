import { useEffect, useRef, useState } from 'react'
import { icon } from '../data.js'
import { ITEMS, itemImg } from '../catalog.js'
import { pupSrc, stickerSrc, styleFrames } from './Pup.jsx'

const MIN_MS = 2200 // long enough to enjoy the walk, short enough not to annoy
const LINES = ['Fluffing the pillows…', 'Filling the kibble bowls…', 'Counting Biscuits…', 'Waking up the pups…']
const PAWS = 7

// Everything the yard needs on first paint, so nothing pops in afterwards.
const assetsToLoad = (backdropFile, pupStyle) => [
  ...styleFrames(pupStyle),
  `/assets/backdrops/${backdropFile}_fg.webp`,
  '/assets/sky/sun.webp',
  ...['cloud1', 'cloud2', 'cloud3', 'cloud4', 'soft1', 'soft2', 'soft3'].map((c) => `/assets/sky/${c}.webp`),
  ...['biscuit', 'pupface', 'calendar', 'dogex', 'shop', 'clothing', 'gift', 'bonus', 'pets', 'notebook', 'receipt', 'savings'].map(icon),
  ...ITEMS.map((i) => itemImg(i.id)),
]

/** App launch screen: preloads art while a pup walks (or hops) along a paw-print path. */
export default function Splash({ backdropFile, pupStyle = 'sticker', hold = false, onDone }) {
  const [loaded, setLoaded] = useState(0)
  const [total, setTotal] = useState(1)
  const [elapsed, setElapsed] = useState(0)
  const [frame, setFrame] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const start = useRef(performance.now())

  useEffect(() => {
    const list = assetsToLoad(backdropFile, pupStyle)
    setTotal(list.length)
    let cancelled = false
    list.forEach((src) => {
      const img = new Image()
      img.onload = img.onerror = () => !cancelled && setLoaded((n) => n + 1)
      img.src = src
    })
    return () => {
      cancelled = true
    }
  }, [backdropFile, pupStyle])

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(performance.now() - start.current)
      setFrame((f) => f + 1)
    }, 125)
    return () => clearInterval(id)
  }, [])

  // Shown progress never outruns the real loading, and never finishes before MIN_MS.
  const progress = Math.min(loaded / total, elapsed / MIN_MS)
  const done = progress >= 1

  useEffect(() => {
    if (!done || hold || leaving) return
    const t1 = setTimeout(() => setLeaving(true), 650) // let the happy hop play
    const t2 = setTimeout(onDone, 650 + 480)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [done, hold, leaving, onDone])

  const pose = done ? 'happy' : `walk${(frame % 4) + 1}`

  return (
    <div className={`splash ${leaving ? 'leaving' : ''}`} role="status" aria-label="Loading Pawket">
      <div className="splash-glow" aria-hidden />
      <div className="splash-brand">
        <img className="splash-icon" src="/assets/brand/icon.webp" alt="" />
        <h1>Pawket</h1>
        <p>save a little, wag a lot</p>
      </div>

      <div className="splash-trail" aria-hidden>
        <div className="splash-track">
          {Array.from({ length: PAWS }, (_, i) => (
            <svg
              key={i}
              viewBox="0 0 24 24"
              className={`splash-paw ${(i + 0.5) / PAWS <= progress ? 'on' : ''} ${i % 2 ? 'low' : ''}`}
              style={{ left: `${((i + 0.5) / PAWS) * 100}%` }}
            >
              <ellipse cx="12" cy="16" rx="5.2" ry="4.4" />
              <circle cx="5.6" cy="9.6" r="2.2" />
              <circle cx="9.4" cy="6" r="2.2" />
              <circle cx="14.6" cy="6" r="2.2" />
              <circle cx="18.4" cy="9.6" r="2.2" />
            </svg>
          ))}
          <div className={`splash-pup ${pupStyle} ${done ? 'done' : ''}`} style={{ left: `${6 + progress * 86}%` }}>
            {/* sticker pups hop along the trail; animated pups walk it */}
            <img src={pupStyle === 'sticker' ? stickerSrc('samoyed') : pupSrc('samoyed', pose)} alt="" />
          </div>
        </div>
        <div className="splash-status">
          <span>{done ? 'Ready!' : LINES[Math.floor(elapsed / 700) % LINES.length]}</span>
          <b>{Math.round(progress * 100)}%</b>
        </div>
      </div>
    </div>
  )
}
