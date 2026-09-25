import anchors from '../anchors.json'
import sprites from '../sprites.json'
import { dogImg } from '../data.js'
import { itemImg } from '../catalog.js'

const SLOT_ORDER = ['neck', 'eyes', 'head'] // draw order: scarf under glasses under hats

// Image path for a pup in a given style and pose (doodle pups have a single drawing).
export const pupSrc = (dogId, style, pose = 'idle') =>
  style === '3d' ? `/assets/dogs3d/${dogId}/${pose}.webp` : dogImg(dogId)

// Width to render so a 3D pup looks about as big as its doodle twin.
export const pupWidth = (dog, style) =>
  style === '3d' ? Math.round((dog.width * 1.22) / sprites.dogs[dog.id].idleWidth) : dog.width

// Every pose image, for preloading so pose swaps never flash.
export const allPupFrames = () =>
  Object.keys(sprites.dogs).flatMap((id) => sprites.poses.map((p) => pupSrc(id, '3d', p)))

/**
 * A pup sprite with its outfit layered on. Accessory positions come from
 * anchors.json (per dog, per style) and follow the head between poses.
 */
export default function Pup({ dogId, style, pose = 'idle', outfit = {}, alt = '' }) {
  const a = anchors[style][dogId]
  const poseOverride = style === '3d' ? a.poses?.[pose] ?? {} : {}
  const off = style === '3d' ? sprites.dogs[dogId].headOffset[pose] ?? [0, 0] : [0, 0]

  return (
    <div className="pup">
      <img className="pup-body" src={pupSrc(dogId, style, pose)} alt={alt} draggable={false} />
      {SLOT_ORDER.map((slot) => {
        const itemId = outfit[slot]
        if (!itemId || poseOverride.hide?.includes(slot)) return null
        const g = anchors.items[itemId]
        const [x, y] = poseOverride[slot] ?? [a[slot][0] + off[0], a[slot][1] + off[1]]
        const w = g.scale * a[`${slot}W`] * 100
        return (
          <img
            key={slot}
            className="pup-item"
            src={itemImg(itemId, style)}
            alt=""
            draggable={false}
            style={{
              left: `${x * 100}%`,
              top: `${y * 100}%`,
              width: `${w}%`,
              transform: `translate(${-g.pivot[0] * 100}%, ${-g.pivot[1] * 100}%) rotate(${a.rot + g.tilt}deg)`,
              transformOrigin: `${g.pivot[0] * 100}% ${g.pivot[1] * 100}%`,
            }}
          />
        )
      })}
    </div>
  )
}
