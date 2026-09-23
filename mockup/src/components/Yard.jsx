import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DOGS, FACING, dogImg } from '../data.js'

// World geometry (CSS px at 1x). The garden art is 2282x1704 @2x.
const H = 852
export const WORLD_W = Math.round(H * (2282 / 1704)) // ≈1141 — about 2.9 screens wide
const VIEW_W = 393
const MAX_SCROLL = WORLD_W - VIEW_W
const START_SCROLL = 300 // opens centred on the dog house
const SKY_PARALLAX = 0.45 // sky moves slower than the ground
const SKY_W = VIEW_W + MAX_SCROLL * SKY_PARALLAX
const Y_MIN = 0.6
const Y_MAX = 0.8
const EDGE = 56 // auto-pan zone while carrying a pup

const REACTIONS = ['hop', 'spin', 'wag', 'flip', 'bark']
const PARTICLE = { hop: 'heart', spin: 'sparkle', wag: 'note', flip: 'question', bark: 'woof', perk: 'bang', plop: 'dust' }

const CLOUDS = [
  { src: 'cloud1', w: 170, top: 70, dur: 95, delay: -20 },
  { src: 'cloud2', w: 118, top: 150, dur: 120, delay: -75 },
  { src: 'cloud3', w: 78, top: 42, dur: 82, delay: -40 },
  { src: 'cloud4', w: 62, top: 205, dur: 70, delay: -8 },
  { src: 'cloud1', w: 128, top: 245, dur: 150, delay: -118 },
]
const SOFT_CLOUDS = [
  { src: 'soft1', w: 190, top: 120, dur: 210, delay: -50 },
  { src: 'soft2', w: 160, top: 26, dur: 250, delay: -160 },
  { src: 'soft3', w: 110, top: 225, dur: 190, delay: -95 },
]

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export default function Yard({ visitors, setVisitors, setBiscuits, onPull }) {
  const viewRef = useRef(null)
  const worldRef = useRef(null)
  const skyRef = useRef(null)
  const scroll = useRef(START_SCROLL)
  const vel = useRef(0)
  const raf = useRef(0)
  const gesture = useRef(null)
  const [thumb, setThumb] = useState(START_SCROLL / MAX_SCROLL)
  const [pull, setPull] = useState(0)
  const [bubble, setBubble] = useState(null)
  const [anims, setAnims] = useState({}) // dogId -> { name, key }
  const [particles, setParticles] = useState([])
  const [facing, setFacing] = useState({}) // dogId -> 1 | -1
  const [walking, setWalking] = useState({}) // dogId -> ms
  const [lifted, setLifted] = useState(null) // { dogId, tilt }
  const [sunSpin, setSunSpin] = useState(0)
  const petted = useRef({})

  // ---- scrolling --------------------------------------------------------------
  const scale = () => {
    const el = viewRef.current
    return el ? el.getBoundingClientRect().width / el.offsetWidth : 1
  }
  const applyScroll = (x) => {
    scroll.current = clamp(x, 0, MAX_SCROLL)
    if (worldRef.current) worldRef.current.style.transform = `translateX(${-scroll.current}px)`
    if (skyRef.current) skyRef.current.style.transform = `translateX(${-scroll.current * SKY_PARALLAX}px)`
    setThumb(scroll.current / MAX_SCROLL)
  }
  useLayoutEffect(() => applyScroll(scroll.current), [])

  const glide = () => {
    cancelAnimationFrame(raf.current)
    const step = () => {
      vel.current *= 0.93
      if (Math.abs(vel.current) < 0.2) return
      applyScroll(scroll.current + vel.current)
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }
  const scrollTo = (target) => {
    cancelAnimationFrame(raf.current)
    const from = scroll.current
    const to = clamp(target, 0, MAX_SCROLL)
    const t0 = performance.now()
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 450)
      applyScroll(from + (to - from) * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }

  const onWheel = (e) => {
    cancelAnimationFrame(raf.current)
    applyScroll(scroll.current + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY))
  }

  // ---- place new pups inside the current view --------------------------------
  useEffect(() => {
    if (!visitors.some((v) => v.x == null)) return
    // pick the open spot in view that's farthest from the pups already here
    setVisitors((vs) => {
      const placed = vs.filter((v) => v.x != null).map((v) => v.x * WORLD_W)
      const spots = Array.from({ length: 7 }, (_, i) => scroll.current + 70 + (i * (VIEW_W - 140)) / 6)
      const gap = (x) => Math.min(Infinity, ...placed.map((p) => Math.abs(p - x)))
      const best = spots.reduce((a, b) => (gap(b) > gap(a) ? b : a))
      return vs.map((v) => (v.x == null ? { ...v, x: best / WORLD_W } : v))
    })
  }, [visitors, setVisitors])

  // ---- reactions & particles ----------------------------------------------------
  const burst = (dogId, kind, count = 3) => {
    const now = Date.now()
    const items = Array.from({ length: count }, (_, i) => ({
      id: `${now}-${dogId}-${i}-${Math.random()}`,
      dogId,
      kind,
      dx: (i - (count - 1) / 2) * 26 + (Math.random() * 12 - 6),
      delay: i * 90,
    }))
    setParticles((p) => [...p, ...items])
    setTimeout(() => setParticles((p) => p.filter((x) => !items.includes(x))), 1500)
  }
  const react = (dogId, name) => {
    setAnims((a) => ({ ...a, [dogId]: { name, key: Date.now() } }))
    burst(dogId, PARTICLE[name], ['bark', 'perk', 'flip'].includes(name) ? 1 : 3)
  }

  const tapDog = (v) => {
    rest(v.dogId)
    const dog = DOGS.find((d) => d.id === v.dogId)
    const name = REACTIONS[Math.floor(Math.random() * REACTIONS.length)]
    react(v.dogId, name)
    setBubble({ dogId: v.dogId, text: dog.lines[Math.floor(Math.random() * dog.lines.length)], key: Date.now() })
    if (!petted.current[v.dogId]) {
      petted.current[v.dogId] = true
      setBiscuits((b) => b + 1)
    }
    // Nearby pups notice: turn toward the commotion and perk up.
    visitors.forEach((o) => {
      if (o.dogId === v.dogId || o.x == null) return
      const dx = (v.x - o.x) * WORLD_W
      if (Math.abs(dx) < 260 && Math.abs(v.y - o.y) < 0.2) {
        setTimeout(() => {
          setFacing((f) => ({ ...f, [o.dogId]: Math.sign(dx) * FACING[o.dogId] || 1 }))
          react(o.dogId, 'perk')
        }, 220 + Math.random() * 200)
      }
    })
  }

  const tapSun = () => {
    setSunSpin((s) => s + 1)
  }

  // ---- idle wandering ------------------------------------------------------------
  // Pups amble a short way now and then, stay inside the current view, and sit
  // still for a while after you interact with them so they're easy to grab.
  const busy = useRef({})
  const restUntil = useRef({})
  function rest(dogId, ms = 6000) {
    restUntil.current[dogId] = Date.now() + ms
  }
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now()
      const idle = visitors.filter(
        (v) => v.x != null && !busy.current[v.dogId] && (restUntil.current[v.dogId] ?? 0) < now,
      )
      if (!idle.length || Math.random() < 0.5) return
      const v = idle[Math.floor(Math.random() * idle.length)]
      const px = v.x * WORLD_W
      const inView = px > scroll.current && px < scroll.current + VIEW_W
      const lo = inView ? scroll.current + 60 : 40
      const hi = inView ? scroll.current + VIEW_W - 60 : WORLD_W - 40
      const nx = clamp(px + (Math.random() * 140 - 70), lo, hi) / WORLD_W
      const ny = clamp(v.y + (Math.random() * 0.06 - 0.03), Y_MIN, Y_MAX)
      const dist = Math.hypot((nx - v.x) * WORLD_W, (ny - v.y) * H)
      const ms = Math.max(700, dist * 22)
      busy.current[v.dogId] = true
      setFacing((f) => ({ ...f, [v.dogId]: Math.sign(nx - v.x) * FACING[v.dogId] || 1 }))
      setWalking((w) => ({ ...w, [v.dogId]: ms }))
      setVisitors((vs) => vs.map((d) => (d.dogId === v.dogId ? { ...d, x: nx, y: ny, isNew: false } : d)))
      setTimeout(() => {
        setWalking((w) => ({ ...w, [v.dogId]: 0 }))
        busy.current[v.dogId] = false
        rest(v.dogId, 3000 + Math.random() * 4000)
      }, ms)
    }, 3200)
    return () => clearInterval(id)
  }, [visitors, setVisitors])

  // ---- pointer handling: pan / pull-down / drag pups ---------------------------
  const worldPoint = (e) => {
    const r = viewRef.current.getBoundingClientRect()
    const s = scale()
    return { x: (e.clientX - r.left) / s + scroll.current, y: (e.clientY - r.top) / s, vx: (e.clientX - r.left) / s }
  }

  const onDogDown = (e, v) => {
    e.stopPropagation()
    cancelAnimationFrame(raf.current)
    viewRef.current.setPointerCapture(e.pointerId)
    const p = worldPoint(e)
    gesture.current = {
      mode: 'dog',
      dogId: v.dogId,
      offX: v.x * WORLD_W - p.x,
      offY: v.y * H - p.y,
      sx: e.clientX,
      sy: e.clientY,
      lastX: p.x,
      moved: false,
      t0: performance.now(),
    }
    busy.current[v.dogId] = true
    setWalking((w) => ({ ...w, [v.dogId]: 0 }))
    setLifted({ dogId: v.dogId, tilt: 0 })
    setBubble(null)
  }

  const onDown = (e) => {
    cancelAnimationFrame(raf.current)
    viewRef.current.setPointerCapture(e.pointerId)
    gesture.current = { mode: 'undecided', sx: e.clientX, sy: e.clientY, lastX: e.clientX, lastT: performance.now() }
    setBubble(null)
  }

  const moveDogTo = (g, p) => {
    const x = clamp((p.x + g.offX) / WORLD_W, 0.03, 0.97)
    const y = clamp((p.y + g.offY) / H, Y_MIN, Y_MAX)
    const dx = p.x - g.lastX
    g.lastX = p.x
    setLifted({ dogId: g.dogId, tilt: clamp(dx * 1.6, -14, 14) })
    if (Math.abs(dx) > 1.5) setFacing((f) => ({ ...f, [g.dogId]: Math.sign(dx) * FACING[g.dogId] }))
    setVisitors((vs) => vs.map((d) => (d.dogId === g.dogId ? { ...d, x, y, isNew: false } : d)))
  }

  const onMove = (e) => {
    const g = gesture.current
    if (!g) return
    const s = scale()
    if (g.mode === 'dog') {
      if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 4) g.moved = true
      if (!g.moved) return
      const p = worldPoint(e)
      // carry the pup past the screen edge to pan the yard
      g.edge = p.vx < EDGE ? -1 : p.vx > VIEW_W - EDGE ? 1 : 0
      g.lastEvent = e
      if (g.edge && !g.edgeTimer) {
        const tick = () => {
          if (!gesture.current?.edge) {
            g.edgeTimer = 0
            return
          }
          applyScroll(scroll.current + g.edge * 7)
          moveDogTo(g, worldPoint(g.lastEvent))
          g.edgeTimer = requestAnimationFrame(tick)
        }
        g.edgeTimer = requestAnimationFrame(tick)
      }
      moveDogTo(g, p)
      return
    }
    const dx = (e.clientX - g.sx) / s
    const dy = (e.clientY - g.sy) / s
    if (g.mode === 'undecided' && Math.hypot(dx, dy) > 6) {
      g.mode = Math.abs(dx) > Math.abs(dy) || dy < 0 ? 'pan' : 'pull'
      g.startScroll = scroll.current
    }
    if (g.mode === 'pan') {
      const now = performance.now()
      vel.current = (-(e.clientX - g.lastX) / s) * (16 / Math.max(1, now - g.lastT))
      g.lastX = e.clientX
      g.lastT = now
      applyScroll(g.startScroll - dx)
    } else if (g.mode === 'pull') {
      setPull(clamp(dy, 0, 140))
    }
  }

  const onUp = () => {
    const g = gesture.current
    gesture.current = null
    if (!g) return
    if (g.mode === 'dog') {
      if (g.edgeTimer) cancelAnimationFrame(g.edgeTimer)
      setLifted(null)
      busy.current[g.dogId] = false
      rest(g.dogId)
      const v = visitors.find((d) => d.dogId === g.dogId)
      if (!g.moved && performance.now() - g.t0 < 400) tapDog(v)
      else react(g.dogId, 'plop')
      return
    }
    if (g.mode === 'pan') glide()
    if (g.mode === 'pull') {
      if (pull > 90) onPull()
      setPull(0)
    }
  }

  const sorted = visitors
    .filter((v) => v.x != null)
    .map((v, i) => ({ ...v, i }))
    .sort((a, b) => a.y - b.y)

  return (
    <div
      className="yard"
      ref={viewRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onWheel={onWheel}
      style={{ transform: `translateY(${pull * 0.35}px)` }}
    >
      {/* sky: gradient, sun and drifting clouds, with parallax */}
      <div className="sky" ref={skyRef} style={{ width: SKY_W, '--sky-w': `${SKY_W}px` }}>
        {SOFT_CLOUDS.map((c, i) => (
          <img
            key={`s${i}`}
            className="cloud soft"
            src={`/assets/sky/${c.src}.webp`}
            alt=""
            style={{ width: c.w, top: c.top, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
          />
        ))}
        <button
          className="sun"
          style={{ left: SKY_W * 0.52 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={tapSun}
          aria-label="Sun"
        >
          <span className="sun-glow" />
          <img key={sunSpin} className={sunSpin ? 'spin' : ''} src="/assets/sky/sun.webp" alt="" />
        </button>
        {CLOUDS.map((c, i) => (
          <img
            key={i}
            className="cloud"
            src={`/assets/sky/${c.src}.webp`}
            alt=""
            style={{ width: c.w, top: c.top, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
          />
        ))}
      </div>

      {/* ground: sky-less garden + pups */}
      <div className="world" ref={worldRef} style={{ width: WORLD_W }}>
        <img className="backdrop" src="/assets/backdrops/garden_wide_fg.webp" alt="" draggable={false} />

        {sorted.map((v) => {
          const dog = DOGS.find((d) => d.id === v.dogId)
          const anim = anims[v.dogId]
          const isLifted = lifted?.dogId === v.dogId
          const walkMs = walking[v.dogId]
          const face = facing[v.dogId] ?? 1
          return (
            <div
              key={v.dogId}
              className={`yard-dog ${v.isNew ? 'arrive' : ''} ${isLifted ? 'lifted' : ''} ${walkMs ? 'walking' : ''}`}
              style={{
                left: v.x * WORLD_W,
                top: v.y * H,
                width: dog.width,
                zIndex: isLifted ? 999 : Math.round(v.y * 100),
                transition: walkMs ? `left ${walkMs}ms linear, top ${walkMs}ms linear` : 'none',
              }}
              onPointerDown={(e) => onDogDown(e, v)}
            >
              {bubble?.dogId === v.dogId && (
                <div
                  className="speech"
                  key={bubble.key}
                  style={{ '--shift': `${clamp(v.x * WORLD_W - scroll.current, 104, VIEW_W - 104) - (v.x * WORLD_W - scroll.current)}px` }}
                >
                  <b>{dog.name}</b>
                  {bubble.text}
                </div>
              )}
              {particles
                .filter((p) => p.dogId === v.dogId)
                .map((p) => (
                  <Particle key={p.id} {...p} />
                ))}
              <div className="dog-lift" style={{ '--tilt': `${lifted?.dogId === v.dogId ? lifted.tilt : 0}deg` }}>
                <div className="dog-face" style={{ transform: `scaleX(${face})` }}>
                  <div key={anim?.key} className={`dog-anim ${anim ? `r-${anim.name}` : ''}`}>
                    <div className="dog-bob" style={{ animationDelay: `${v.i * -0.7}s` }}>
                      <img src={dogImg(dog.id)} alt={dog.name} draggable={false} />
                    </div>
                  </div>
                </div>
              </div>
              <div className="dog-shadow" />
            </div>
          )
        })}
      </div>

      <div className={`pull-hint ${pull > 90 ? 'ready' : ''}`} style={{ opacity: pull > 8 ? 1 : 0 }}>
        {pull > 90 ? 'Release for today’s receipt' : 'Pull down for today’s receipt'}
      </div>

      <button
        className="pan-arrow left"
        style={{ opacity: thumb > 0.02 ? 1 : 0 }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => scrollTo(scroll.current - VIEW_W * 0.8)}
        aria-label="Look left"
      >
        ‹
      </button>
      <button
        className="pan-arrow right"
        style={{ opacity: thumb < 0.98 ? 1 : 0 }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => scrollTo(scroll.current + VIEW_W * 0.8)}
        aria-label="Look right"
      >
        ›
      </button>
      <div className="minimap" aria-hidden>
        <span style={{ left: `${thumb * (100 - (VIEW_W / WORLD_W) * 100)}%`, width: `${(VIEW_W / WORLD_W) * 100}%` }} />
      </div>
    </div>
  )
}

function Particle({ kind, dx, delay }) {
  const style = { '--dx': `${dx}px`, animationDelay: `${delay}ms` }
  if (kind === 'woof') return <span className="pt pt-text" style={style}>Woof!</span>
  if (kind === 'question') return <span className="pt pt-text" style={style}>?!</span>
  if (kind === 'bang') return <span className="pt pt-text small" style={style}>!</span>
  if (kind === 'note') return <span className="pt pt-note" style={style}>♪</span>
  if (kind === 'dust') return <span className="pt pt-dust" style={style} />
  return (
    <span className="pt" style={style}>
      {kind === 'heart' ? (
        <svg viewBox="0 0 24 22" width="22" height="20">
          <path
            d="M12 20s-8.5-5.3-8.5-11.2A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 2.8C20.5 14.7 12 20 12 20Z"
            fill="#f58ca2"
            stroke="#3e4a5e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path
            d="M12 2.5l2.2 6.6 6.8.4-5.3 4.3 1.8 6.7L12 16.7l-5.5 3.8 1.8-6.7L3 9.5l6.8-.4L12 2.5Z"
            fill="#ffd66b"
            stroke="#3e4a5e"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  )
}
