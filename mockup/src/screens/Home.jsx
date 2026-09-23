import { useRef, useState } from 'react'
import { DOGS, LOCKED_DOGS, TIPS, dogImg, icon } from '../data.js'
import Receipt from '../components/Receipt.jsx'

const SIDE_BUTTONS = [
  { id: 'checkin', icon: 'calendar', label: 'Check-in', dot: true },
  { id: 'dogex', icon: 'dogex', label: 'Dog-ex' },
  { id: 'shop', icon: 'shop', label: 'Shop' },
  { id: 'gift', icon: 'gift', label: 'Gifts', dot: true },
  { id: 'streak', icon: 'bonus', label: '365' },
]

export default function Home({ visitors, setVisitors, todayTxs, biscuits, setBiscuits, flash, overlay, setOverlay }) {
  const sceneRef = useRef(null)
  const [bubble, setBubble] = useState(null) // { dogId, text }
  const [pull, setPull] = useState(0)
  const [tip, setTip] = useState(null)
  const [petted, setPetted] = useState({})
  const drag = useRef(null)
  const pullStart = useRef(null)

  // ---- dog drag / tap -------------------------------------------------------
  const onDogDown = (e, i) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { i, sx: e.clientX, sy: e.clientY, moved: false }
  }
  const onDogMove = (e) => {
    const d = drag.current
    if (!d) return
    const rect = sceneRef.current.getBoundingClientRect()
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true
    if (!d.moved) return
    const x = Math.min(0.92, Math.max(0.08, (e.clientX - rect.left) / rect.width))
    const y = Math.min(0.86, Math.max(0.56, (e.clientY - rect.top) / rect.height))
    setVisitors((v) => v.map((dog, j) => (j === d.i ? { ...dog, x, y, isNew: false } : dog)))
  }
  const onDogUp = (e, v) => {
    const d = drag.current
    drag.current = null
    if (!d || d.moved) return
    const dog = DOGS.find((x) => x.id === v.dogId)
    const text = dog.lines[Math.floor(Math.random() * dog.lines.length)]
    setBubble({ dogId: v.dogId, text, key: Date.now() })
    if (!petted[v.dogId]) {
      setPetted((p) => ({ ...p, [v.dogId]: true }))
      setBiscuits((b) => b + 1)
    }
  }

  // ---- pull down for today's receipt -----------------------------------------
  const onSceneDown = (e) => {
    pullStart.current = e.clientY
    setBubble(null)
    setTip(null)
  }
  const onSceneMove = (e) => {
    if (pullStart.current == null) return
    setPull(Math.max(0, Math.min(140, e.clientY - pullStart.current)))
  }
  const onSceneUp = () => {
    if (pull > 90) setOverlay('receipt')
    pullStart.current = null
    setPull(0)
  }

  const sorted = visitors.map((v, i) => ({ ...v, i })).sort((a, b) => a.y - b.y)
  const seenIds = visitors.map((v) => v.dogId)

  return (
    <div className="home">
      <div
        className="scene"
        ref={sceneRef}
        onPointerDown={onSceneDown}
        onPointerMove={onSceneMove}
        onPointerUp={onSceneUp}
        onPointerLeave={onSceneUp}
        style={{ transform: `translateY(${pull * 0.35}px)` }}
      >
        <img className="backdrop" src="/assets/garden.webp" alt="" draggable={false} />

        <div className={`pull-hint ${pull > 90 ? 'ready' : ''}`} style={{ opacity: pull > 8 ? 1 : 0 }}>
          {pull > 90 ? 'Release for today’s receipt' : 'Pull down for today’s receipt'}
        </div>

        {sorted.map((v) => {
          const dog = DOGS.find((d) => d.id === v.dogId)
          return (
            <div
              key={v.dogId}
              className={`yard-dog ${v.isNew ? 'arrive' : ''}`}
              style={{ left: `${v.x * 100}%`, top: `${v.y * 100}%`, width: dog.width, zIndex: Math.round(v.y * 100) }}
              onPointerDown={(e) => onDogDown(e, v.i)}
              onPointerMove={onDogMove}
              onPointerUp={(e) => onDogUp(e, v)}
            >
              {bubble?.dogId === v.dogId && (
                <div className="speech" key={bubble.key}>
                  <b>{dog.name}</b>
                  {bubble.text}
                </div>
              )}
              <div className="dog-bob" style={{ animationDelay: `${v.i * -0.7}s` }}>
                <img src={dogImg(dog.id)} alt={dog.name} draggable={false} />
              </div>
              <div className="dog-shadow" />
            </div>
          )
        })}
      </div>

      {/* top-left: currency + tip pup */}
      <div className="hud-left">
        <div className="biscuit-pill">
          <img src={icon('biscuit')} alt="" />
          <span>{biscuits}</span>
        </div>
        <button className="tip-pup" onClick={() => setTip(TIPS[Math.floor(Math.random() * TIPS.length)])}>
          <img src={icon('pupface')} alt="" />
          <span>Daily tip</span>
        </button>
        {tip && <div className="tip-bubble">{tip}</div>}
      </div>

      {/* right column of round buttons */}
      <div className="hud-right">
        {SIDE_BUTTONS.map((b) => (
          <button
            key={b.id}
            className="side-btn"
            onClick={() =>
              ['checkin', 'dogex'].includes(b.id) ? setOverlay(b.id) : flash(`${b.label} — coming soon`)
            }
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
                <img src={dogImg(d.id)} alt="" />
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
                <img src={dogImg('samoyed')} alt="" />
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
