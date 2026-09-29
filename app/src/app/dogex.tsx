import { Image } from 'expo-image'
import { ScrollView, StyleSheet, View } from 'react-native'

import { Pup } from '@/components/pup'
import { SheetHeader } from '@/components/sheet-header'
import { Bar, T } from '@/components/ui'
import { stickers } from '@/lib/art'
import { ALL_DOGS, friendLevel } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, radius } from '@/theme'

const RARITY_COLOR = { Common: colors.inkSoft, Uncommon: colors.pos, Rare: colors.pinkDeep, Legendary: colors.butterDeep }

/** Dog-ex: the pups you've met, with friendship, and the ones still to find. */
export default function DogEx() {
  const yard = useYard()
  const met = (id: string) => yard.met.includes(id) || !!yard.friends[id]
  const metCount = ALL_DOGS.filter((d) => met(d.id)).length
  // met first, then pups that can visit, then milestone pups still to earn
  const rank = (id: string, unlock?: string) => (met(id) ? 0 : !unlock || yard.unlocked.includes(id) ? 1 : 2)

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Dog-ex" />
      <ScrollView contentContainerStyle={styles.grid}>
        <T variant="small" style={styles.sub}>
          {metCount} of {ALL_DOGS.length} pups met · feed visitors treats to grow friendship
        </T>
        {[...ALL_DOGS].sort((a, b) => rank(a.id, a.unlock) - rank(b.id, b.unlock)).map((d) => {
          if (!met(d.id)) {
            const locked = rank(d.id, d.unlock) === 2
            return (
              <View key={d.id} style={[styles.cell, locked ? styles.locked : styles.unmet]}>
                <View style={styles.art}>
                  <Image source={stickers[d.id]} style={styles.shadow} contentFit="contain" tintColor={colors.ink} />
                </View>
                <T variant="title">{d.unlock && !locked ? d.name : '???'}</T>
                <T variant="small" style={styles.hint}>
                  {locked ? `🔒 ${d.unlock}` : d.unlock ? 'Unlocked! Log something new to meet' : 'Log new categories to meet'}
                </T>
              </View>
            )
          }
          const hearts = yard.friends[d.id]?.hearts ?? 0
          const { level, from, to, max } = friendLevel(hearts)
          return (
            <View key={d.id} style={styles.cell}>
              <View style={styles.art}>
                <Pup dog={d} pose="sit" outfit={yard.outfits[d.id]} width={80} style={yard.style} />
              </View>
              <T variant="title">{d.name}</T>
              <T variant="small">
                {d.breed} · <T variant="small" style={{ color: RARITY_COLOR[d.rarity] }}>{d.rarity}</T>
              </T>
              <View style={styles.hearts}>
                <T variant="small" style={{ color: colors.pinkDeep }}>
                  Lv {level}
                </T>
                <Bar value={max ? 1 : hearts - from} max={max ? 1 : to - from} color={colors.pinkDeep} />
                <T variant="small">♥ {hearts}</T>
              </View>
            </View>
          )
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingBottom: 40 },
  sub: { width: '100%', textAlign: 'center' },
  cell: {
    width: '47%',
    flexGrow: 1,
    alignItems: 'center',
    padding: 10,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  unmet: { borderColor: colors.line },
  locked: { backgroundColor: colors.line },
  art: { height: 124, justifyContent: 'flex-end', alignItems: 'center' },
  shadow: { width: 80, height: 100, opacity: 0.18 },
  hint: { textAlign: 'center' },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch', marginTop: 6 },
})
