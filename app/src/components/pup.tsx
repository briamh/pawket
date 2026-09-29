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

// Which way each sticker faces (the animated drawings all face right).
const STICKER_FACING: Partial<Record<string, number>> = { dachshund: -1 }
export const baseFacing = (dogId: string, style: PupStyle) => (style === 'sticker' ? (STICKER_FACING[dogId] ?? 1) : 1)

/** Drawing width so every pup looks about `dog.width` wide in either style. */
export const pupWidth = (dog: Dog, style: PupStyle) =>
  style === 'sticker' ? dog.width : Math.round((dog.width * 1.05) / sprites.dogs[dog.id].idleWidth)

/** Drawing height for a pup drawn `width` wide. */
export function pupHeight(dogId: string, style: PupStyle, width: number) {
  const [w, h] = artSize[style === 'sticker' ? `stickers/${dogId}` : `pups/${dogId}`]
  return (width * h) / w
}

/** A pup in its outfit. Only items the user owns are drawn. */
export function Pup({ dog, pose = 'idle', outfit, width, style }: { dog: Dog; pose?: Pose; outfit?: Outfit; width: number; style: PupStyle }) {
  const yard = useYard()
  const sticker = style === 'sticker'
  const height = pupHeight(dog.id, style, width)
  const a: Anchor = sticker ? anchors.stickers[dog.id] : sprites.dogs[dog.id].anchors[pose]

  return (
    <View style={{ width, height }}>
      <Image
        source={sticker ? stickers[dog.id] : pups[dog.id][pose]}
        style={{ width, height }}
        contentFit="contain"
        accessibilityLabel={dog.name}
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
