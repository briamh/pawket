import { useEffect, useMemo, useState } from 'react'
import { DOGS, seedTransactions, seedVisitors } from './data.js'
import { isToday } from './utils.js'
import PhoneFrame from './components/PhoneFrame.jsx'
import TabBar from './components/TabBar.jsx'
import AddSheet from './components/AddSheet.jsx'
import VisitModal from './components/VisitModal.jsx'
import Toast from './components/Toast.jsx'
import Closet from './components/Closet.jsx'
import BackdropShop from './components/BackdropShop.jsx'
import Splash from './components/Splash.jsx'
import StyleSwitch from './components/StyleSwitch.jsx'
import { PupStyle } from './components/Pup.jsx'
import { ITEMS, backdropById } from './catalog.js'
import Home from './screens/Home.jsx'
import Ledger from './screens/Ledger.jsx'
import Bills from './screens/Bills.jsx'
import Savings from './screens/Savings.jsx'
import Me from './screens/Me.jsx'

const SCREENS = [
  { id: 'home', label: 'Home · Yard' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'bills', label: 'Bills' },
  { id: 'savings', label: 'Savings' },
  { id: 'me', label: 'Me' },
]

const MAX_DAILY_VISITS = 3

// Deep links for design review, e.g. ?view=ledger-stats, ?view=visit, ?view=receipt
const VIEW = new URLSearchParams(window.location.search).get('view') ?? ''
const [VIEW_SCREEN, VIEW_SUB] = VIEW.split('-')
const initialScreen = ['ledger', 'bills', 'savings', 'me'].includes(VIEW_SCREEN) ? VIEW_SCREEN : 'home'
const initialOverlay = ['receipt', 'checkin', 'dogex'].includes(VIEW) ? VIEW : null

const FREE_ITEMS = ITEMS.filter((i) => !i.price).map((i) => i.id)

// State that survives a page refresh (per browser). Storage can be unavailable
// (private windows, blocked site data), so every access is guarded.
function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(`pawket:${key}`)
      return raw == null ? initial : JSON.parse(raw)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(`pawket:${key}`, JSON.stringify(value))
    } catch {
      /* not persisted — fine for a mockup */
    }
  }, [key, value])
  return [value, setValue]
}

export default function App() {
  const [screen, setScreen] = useState(initialScreen)
  const [txs, setTxs] = useState(seedTransactions)
  const [visitors, setVisitors] = useState(seedVisitors)
  const [biscuits, setBiscuits] = useState(200)
  const [addOpen, setAddOpen] = useState(VIEW === 'add')
  const [arriving, setArriving] = useState(VIEW === 'visit' ? { dog: DOGS[3], cat: 'groceries' } : null) // { dog, cat }
  const [toast, setToast] = useState(null)
  const [homeOverlay, setHomeOverlay] = useState(initialOverlay) // receipt | checkin | dogex
  const [outfits, setOutfits] = usePersisted('outfits', {}) // dogId -> { head, eyes, neck }
  const [ownedItems, setOwnedItems] = usePersisted('ownedItems', FREE_ITEMS)
  const [backdropId, setBackdropId] = usePersisted('backdrop', 'garden')
  const [ownedBackdrops, setOwnedBackdrops] = usePersisted('ownedBackdrops', ['garden'])
  const [closetFor, setClosetFor] = useState(VIEW === 'closet' ? 'samoyed' : null) // dogId being dressed
  const [shopOpen, setShopOpen] = useState(VIEW === 'shop')
  // Launch screen on first load (skipped for review deep links; ?view=loading holds it open).
  const [splash, setSplash] = useState(!VIEW || VIEW === 'loading')
  // Pup look: static 'sticker' pups (default) or hand-drawn 'animated' ones.
  const [pupStyle, setPupStyle] = usePersisted('pupStyle', 'sticker')
  const [switching, setSwitching] = useState(null) // { from, to } while the style loader shows

  const switchStyle = (to) => {
    if (switching || to === pupStyle) return
    setSwitching({ from: pupStyle, to })
  }

  const flash = (msg) => {
    setToast({ msg, key: Date.now() })
  }

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const todayTxs = useMemo(() => txs.filter((t) => isToday(t.date)), [txs])

  const addTransaction = (t) => {
    setTxs((prev) => [{ ...t, id: `tx-${Date.now()}` }, ...prev])
    setAddOpen(false)
    if (t.type !== 'expense') {
      flash('Income logged! 🦴 +2')
      setBiscuits((b) => b + 2)
      return
    }
    // A new pup visits for each of the first 3 distinct expense categories today.
    const triggered = visitors.map((v) => v.cat)
    if (visitors.length < MAX_DAILY_VISITS && !triggered.includes(t.cat)) {
      const present = visitors.map((v) => v.dogId)
      const pool = DOGS.filter((dog) => !present.includes(dog.id))
      const dog = pool[Math.floor(Math.random() * pool.length)]
      setScreen('home')
      setTimeout(() => setArriving({ dog, cat: t.cat }), 350)
    } else {
      flash(
        visitors.length >= MAX_DAILY_VISITS
          ? 'Logged! The yard is full for today 🐾'
          : 'Logged! Try a new category to invite a pup',
      )
    }
  }

  const welcomeDog = () => {
    const { dog, cat } = arriving
    setVisitors((v) => [
      ...v,
      // x: null lets the yard drop the new pup somewhere inside the current view
      { dogId: dog.id, cat, x: null, y: 0.66 + Math.random() * 0.12, isNew: true },
    ])
    setBiscuits((b) => b + 5)
    setArriving(null)
    flash(`${dog.name} joined the yard! 🦴 +5`)
  }

  const reset = () => {
    setTxs(seedTransactions())
    setVisitors(seedVisitors())
    setBiscuits(200)
    setScreen('home')
    setHomeOverlay(null)
    setAddOpen(false)
    setArriving(null)
    setOutfits({})
    setOwnedItems(FREE_ITEMS)
    setBackdropId('garden')
    setOwnedBackdrops(['garden'])
    setClosetFor(null)
    setShopOpen(false)
    setPupStyle('sticker')
  }

  const shared = { txs, setTxs, biscuits, setBiscuits, flash, goHome: () => setScreen('home') }

  return (
    <div className="stage">
      <aside className="panel">
        <div className="panel-brand">
          <img src="/assets/icons/biscuit.webp" alt="" />
          <div>
            <h1>Pawket</h1>
            <p>iOS UI mockup · v0.2</p>
          </div>
        </div>
        <h2>Screens</h2>
        <nav>
          {SCREENS.map((s) => (
            <button
              key={s.id}
              className={screen === s.id ? 'on' : ''}
              onClick={() => {
                setScreen(s.id)
                setHomeOverlay(null)
              }}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <h2>Flows</h2>
        <nav>
          <button
            onClick={() => {
              setScreen('home')
              setSplash(true)
            }}
          >
            Loading screen (replay)
          </button>
          <button
            onClick={() => {
              setScreen('home')
              switchStyle(pupStyle === 'sticker' ? 'animated' : 'sticker')
            }}
          >
            Pup style: {pupStyle === 'sticker' ? 'Sticker → Animated' : 'Animated → Sticker'}
          </button>
          <button onClick={() => setAddOpen(true)}>Add transaction</button>
          <button
            onClick={() => {
              setScreen('home')
              setHomeOverlay('receipt')
            }}
          >
            Today’s receipt (pull down)
          </button>
          <button
            onClick={() => {
              setScreen('home')
              setHomeOverlay('dogex')
            }}
          >
            Dog-ex
          </button>
          <button
            onClick={() => {
              setScreen('home')
              setHomeOverlay('checkin')
            }}
          >
            Daily check-in
          </button>
          <button
            onClick={() => {
              setScreen('home')
              setClosetFor(visitors[0]?.dogId ?? 'samoyed')
            }}
          >
            Pup Closet (double-click a pup)
          </button>
          <button
            onClick={() => {
              setScreen('home')
              setShopOpen(true)
            }}
          >
            Yard Shop (backdrops)
          </button>
        </nav>
        <button className="panel-reset" onClick={() => setBiscuits((b) => b + 500)}>
          + 500 Biscuits (demo)
        </button>
        <button className="panel-reset" onClick={reset}>
          Reset demo
        </button>
        <p className="panel-hint">
          Tip: log an expense in a <b>new category</b> (e.g. Groceries) to invite a third pup. Drag
          pups around, tap them to chat, <b>double-click</b> one to dress it up, pull down on the yard
          for today’s receipt.
        </p>
      </aside>

      <PhoneFrame dark={screen === 'home'}>
        <PupStyle.Provider value={pupStyle}>
          <div className="app">
            {screen === 'home' && (
              <Home
                {...shared}
                visitors={visitors}
                setVisitors={setVisitors}
                todayTxs={todayTxs}
                overlay={homeOverlay}
                setOverlay={setHomeOverlay}
                outfits={outfits}
                backdrop={backdropById(backdropId)}
                onOpenCloset={setClosetFor}
                onOpenShop={() => setShopOpen(true)}
                onSwitchStyle={switchStyle}
              />
            )}
            {screen === 'ledger' && <Ledger {...shared} initialTab={VIEW_SUB} />}
            {screen === 'bills' && <Bills {...shared} />}
            {screen === 'savings' && <Savings {...shared} />}
            {screen === 'me' && <Me {...shared} />}

            <TabBar
              screen={screen}
              onNav={(s) => {
                setScreen(s)
                setHomeOverlay(null)
              }}
              onAdd={() => setAddOpen(true)}
              overScene={screen === 'home'}
            />

            <AddSheet open={addOpen} onClose={() => setAddOpen(false)} onSave={addTransaction} flash={flash} />
            {arriving && <VisitModal {...arriving} onWelcome={welcomeDog} />}
            {closetFor && (
              <Closet
                dogId={closetFor}
                onClose={() => setClosetFor(null)}
                outfits={outfits}
                setOutfits={setOutfits}
                owned={ownedItems}
                setOwned={setOwnedItems}
                biscuits={biscuits}
                setBiscuits={setBiscuits}
                flash={flash}
              />
            )}
            {shopOpen && (
              <BackdropShop
                onClose={() => setShopOpen(false)}
                backdrop={backdropId}
                setBackdrop={setBackdropId}
                owned={ownedBackdrops}
                setOwned={setOwnedBackdrops}
                biscuits={biscuits}
                setBiscuits={setBiscuits}
                flash={flash}
              />
            )}
            {toast && <Toast key={toast.key} msg={toast.msg} />}
            {splash && (
              <Splash
                backdropFile={backdropById(backdropId).file}
                pupStyle={pupStyle}
                hold={VIEW === 'loading'}
                onDone={() => setSplash(false)}
              />
            )}
            {switching && (
              <StyleSwitch
                {...switching}
                onSwap={() => setPupStyle(switching.to)}
                onDone={() => setSwitching(null)}
              />
            )}
          </div>
        </PupStyle.Provider>
      </PhoneFrame>
    </div>
  )
}
