import { Image } from 'expo-image'
import { View } from 'react-native'

import { artSize, items, pups, stickers } from '@/lib/art'
import anchors from '@/lib/pup-anchors.json'
import sprites from '@/lib/pup-sprites.json'
import { type Dog, type Outfit, type Slot } from '@/lib/pups'
import { useYard, type PupStyle } from '@/lib/yard'

export type Pose = keyof (typeof pups)['samoyed']

const SLOT_ORDER: Slot[] = ['neck', 'eyes', 'head'] // scarf under glasses under hats

type Anchor = { head: number[]; eyes: number[]; neck: number[]; headW: number; eyesW: number; neckW: number; rot: number; hide?: string[] }

type AnimatedId = keyof typeof pups
const hasFrames = (dogId: string): dogId is AnimatedId => dogId in pups

/** How a pup is actually drawn: pups without animated drawings yet stay stickers. */
export const drawStyle = (dogId: string, style: PupStyle): PupStyle => (style === 'animated' && hasFrames(dogId) ? 'animated' : 'sticker')

// Which way each sticker faces (the animated drawings all face right).
const STICKER_FACING: Partial<Record<string, number>> = { dachshund: -1 }
export const baseFacing = (dogId: string, style: PupStyle) => (drawStyle(dogId, style) === 'sticker' ? (STICKER_FACING[dogId] ?? 1) : 1)

/** Drawing width so every pup looks about `dog.width` wide in either style. */
export const pupWidth = (dog: Dog, style: PupStyle) =>
  drawStyle(dog.id, style) === 'animated' && hasFrames(dog.id)
    ? Math.round((dog.width * 1.05) / sprites.dogs[dog.id].idleWidth)
    : dog.width

/** Drawing height for a pup drawn `width` wide. */
export function pupHeight(dogId: string, style: PupStyle, width: number) {
  const [w, h] = artSize[drawStyle(dogId, style) === 'animated' ? `pups/${dogId}` : `stickers/${dogId}`]
  return (width * h) / w
}

/** A pup in its outfit. Only items the user owns are drawn. */
export function Pup({ dog, pose = 'idle', outfit, width, style }: { dog: Dog; pose?: Pose; outfit?: Outfit; width: number; style: PupStyle }) {
  const yard = useYard()
  const frames = drawStyle(dog.id, style) === 'animated' && hasFrames(dog.id) ? dog.id : null
  const height = pupHeight(dog.id, style, width)
  const a: Anchor = frames ? sprites.dogs[frames].anchors[pose] : anchors.stickers[dog.id]

  return (
    <View style={{ width, height }}>
      <Image
        source={frames ? pups[frames][pose] : stickers[dog.id]}
        style={{ width, height }}
        contentFit="contain"
        accessibilityLabel={yard.nameOf(dog.id)}
      />
      {SLOT_ORDER.map((slot) => {
        const itemId = outfit?.[slot]
        if (!itemId || !yard.owns(itemId) || a.hide?.includes(slot)) return null
        const g = anchors.items[itemId]
        const [iw, ih] = artSize[`items/${itemId}`]
        const w = g.scale * a[`${slot}W`] * width
        const h = (w * ih) / iw
        return (
          <Image
            key={slot}
            source={items[itemId]}
            style={{
              position: 'absolute',
              left: a[slot][0] * width - g.pivot[0] * w,
              top: a[slot][1] * height - g.pivot[1] * h,
              width: w,
              height: h,
              transform: [{ rotate: `${a.rot + g.tilt}deg` }],
              transformOrigin: `${g.pivot[0] * 100}% ${g.pivot[1] * 100}%`,
            }}
            contentFit="contain"
          />
        )
      })}
    </View>
  )
}
