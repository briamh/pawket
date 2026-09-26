import { createContext, useContext } from 'react'
import anchors from '../anchors.json'
import sprites from '../sprites.json'
import { itemImg } from '../catalog.js'

const SLOT_ORDER = ['neck', 'eyes', 'head'] // draw order: scarf under glasses under hats

// Two looks for every pup: 'sticker' (one static drawing, acted out with CSS)
// and 'animated' (12 hand-drawn poses). Sticker is the default.
export const PUP_STYLES = ['sticker', 'animated']
export const PupStyle = createContext('sticker')
export const usePupStyle = () => useContext(PupStyle)

// Which way each sticker faces (the animated drawings all face right).
const STICKER_FACING = { dachshund: -1 }
export const baseFacing = (dogId, style) => (style === 'sticker' ? STICKER_FACING[dogId] ?? 1 : 1)

export const stickerSrc = (dogId) => `/assets/stickers/${dogId}.webp`
// Image path for a pup pose (every animated pup has 12 poses).
export const pupSrc = (dogId, pose = 'idle') => `/assets/pups/${dogId}/${pose}.webp`

// Render width so every pup is about `dog.width` px wide in either style.
export const pupWidth = (dog, style = 'animated') =>
  style === 'sticker' ? dog.width : Math.round((dog.width * 1.05) / sprites.dogs[dog.id].idleWidth)

// Every image a style needs, for preloading so nothing flashes in.
export const allPupFrames = () =>
  Object.keys(sprites.dogs).flatMap((id) => sprites.poses.map((p) => pupSrc(id, p)))
export const allStickers = () => Object.keys(anchors.stickers).map(stickerSrc)
export const styleFrames = (style) => (style === 'sticker' ? allStickers() : allPupFrames())

/**
 * A pup with its outfit layered on. Animated attachment points come from
 * sprites.json (resolved per pose by scripts/process_sheets.py from anchors.json);
 * stickers use anchors.json "stickers". Style defaults to the app-wide setting.
 */
export default function Pup({ dogId, pose = 'idle', outfit = {}, alt = '', style }) {
  const current = usePupStyle()
  const sticker = (style ?? current) === 'sticker'
  const a = sticker ? { hide: [], ...anchors.stickers[dogId] } : sprites.dogs[dogId].anchors[pose]

  return (
    <div className="pup">
      <img
        className="pup-body"
        src={sticker ? stickerSrc(dogId) : pupSrc(dogId, pose)}
        alt={alt}
        draggable={false}
      />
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
