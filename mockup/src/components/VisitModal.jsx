import { ALL_CATS } from '../data.js'
import Pup from './Pup.jsx'

export default function VisitModal({ dog, cat, onWelcome }) {
  return (
    <div className="scrim" onClick={onWelcome}>
      <div className="visit-card" onClick={(e) => e.stopPropagation()}>
        <div className="ribbon">A pup is visiting!</div>
        <div className="visit-art">
          <div className="rays" />
          <div className="visit-pup">
            <Pup dogId={dog.id} pose="happy" alt={dog.name} />
          </div>
          <span className="new-tag">NEW</span>
        </div>
        <p className="visit-text">
          Woof! <b>{dog.name}</b> the {dog.breed} smelled your <b>{ALL_CATS[cat]?.label}</b> entry and
          trotted over.
        </p>
        <p className="visit-quote">“{dog.lines[0]}”</p>
        <button className="btn-butter" onClick={onWelcome}>
          Welcome in! 🦴 +5
        </button>
      </div>
    </div>
  )
}
