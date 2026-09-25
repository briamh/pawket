import anchors from '../anchors.json'
import sprites from '../sprites.json'
import { itemImg } from '../catalog.js'

const SLOT_ORDER = ['neck', 'eyes', 'head'] // draw order: scarf under glasses under hats

// Image path for a pup pose (every pup is a hand-drawn doodle with 12 poses).
export const pupSrc = (dogId, pose = 'idle') => `/assets/pups/${dogId}/${pose}.webp`

// Render width so every pup's standing pose is about `dog.width` px wide.
export const pupWidth = (dog) => Math.round((dog.width * 1.05) / sprites.dogs[dog.id].idleWidth)

// Every pose image, for preloading so pose swaps never flash.
export const allPupFrames = () =>
  Object.keys(sprites.dogs).flatMap((id) => sprites.poses.map((p) => pupSrc(id, p)))

/**
 * A pup sprite with its outfit layered on. Attachment points come from
 * sprites.json (resolved per pose by scripts/process_sheets.py from anchors.json).
 */
export default function Pup({ dogId, pose = 'idle', outfit = {}, alt = '' }) {
  const a = sprites.dogs[dogId].anchors[pose]

  return (
    <div className="pup">
      <img className="pup-body" src={pupSrc(dogId, pose)} alt={alt} draggable={false} />
      {SLOT_ORDER.map((slot) => {
        const itemId = outfit?.[slot]
        if (!itemId || a.hide.includes(slot)) return null
        const g = anchors.items[itemId]
        const [x, y] = a[slot]
        return (
          <img
            key={slot}
            className="pup-item"
            src={itemImg(itemId)}
            alt=""
            draggable={false}
            style={{
              left: `${x * 100}%`,
              top: `${y * 100}%`,
              width: `${g.scale * a[`${slot}W`] * 100}%`,
              transform: `translate(${-g.pivot[0] * 100}%, ${-g.pivot[1] * 100}%) rotate(${a.rot + g.tilt}deg)`,
              transformOrigin: `${g.pivot[0] * 100}% ${g.pivot[1] * 100}%`,
            }}
          />
        )
      })}
    </div>
  )
}
