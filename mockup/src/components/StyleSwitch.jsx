import { useEffect, useRef, useState } from 'react'
import { DOGS, dogImg } from '../data.js'
import { pupSrc, stickerSrc, styleFrames } from './Pup.jsx'

const MIN_MS = 1500
const PAWS = 7
const COPY = {
  animated: {
    title: 'Animated pups',
    lines: ['Teaching the pups to walk…', 'Loosening up those legs…', 'Practising the head scratch…'],
  },
  sticker: {
    title: 'Sticker pups',
    lines: ['Pressing the pups into stickers…', 'Smoothing out the edges…', 'Adding a little shine…'],
  },
}

/** Mochi in either style: a hopping sticker, or the hand-drawn walk cycle. */
function Mochi({ style, frame, pose }) {
  if (style === 'sticker') return <img className="ss-sticker" src={stickerSrc('samoyed')} alt="" />
  return <img src={pupSrc('samoyed', pose ?? `walk${(frame % 4) + 1}`)} alt="" />
}

/**
 * Loading screen shown while switching pup styles: preloads the new style's art,
 * then flips a card from the old Mochi to the new one and swaps the app over.
 */
export default function StyleSwitch({ from, to, onSwap, onDone }) {
  const [loaded, setLoaded] = useState(0)
  const [total, setTotal] = useState(1)
  const [elapsed, setElapsed] = useState(0)
  const [frame, setFrame] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const start = useRef(performance.now())
  const copy = COPY[to]

  useEffect(() => {
    const list = [...styleFrames(to), ...DOGS.map((d) => dogImg(d.id, to))]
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
  }, [to])

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(performance.now() - start.current)
      setFrame((f) => f + 1)
    }, 125)
    return () => clearInterval(id)
  }, [])

  const progress = Math.min(loaded / total, elapsed / MIN_MS)
  const done = progress >= 1

  // Flip the card and swap the app's style underneath, then fade out.
  useEffect(() => {
    if (!done || flipped) return
    setFlipped(true)
    onSwap()
    const t1 = setTimeout(() => setLeaving(true), 1150)
    const t2 = setTimeout(onDone, 1150 + 480)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`splash style-switch ${leaving ? 'leaving' : ''}`} role="status" aria-label={`Switching to ${copy.title}`}>
      <div className="splash-glow" aria-hidden />
      <div className="ss-head">
        <span className="ss-kicker">Switching to</span>
        <h1>{copy.title}</h1>
      </div>

      <div className="ss-stage" aria-hidden>
        <span className="ss-spark s1" />
        <span className="ss-spark s2" />
        <span className="ss-spark s3" />
        <div className={`ss-card ${flipped ? 'flipped' : ''}`}>
          <div className={`ss-face front ${from}`}>
            <Mochi style={from} frame={frame} />
          </div>
          <div className={`ss-face back ${to}`}>
            <Mochi style={to} frame={frame} pose={to === 'animated' ? (frame % 16 < 8 ? 'happy' : 'sit') : undefined} />
          </div>
        </div>
        <div className="ss-shadow" />
      </div>

      <div className="splash-trail ss-trail" aria-hidden>
        <div className="splash-track ss-track">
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
        </div>
        <div className="splash-status">
          <span>{done ? 'Ta-da!' : copy.lines[Math.floor(elapsed / 600) % copy.lines.length]}</span>
          <b>{Math.round(progress * 100)}%</b>
        </div>
      </div>
    </div>
  )
}
