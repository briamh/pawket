import { ScrollView, StyleSheet, View } from 'react-native'

import { Pup } from '@/components/pup'
import { SheetHeader } from '@/components/sheet-header'
import { T } from '@/components/ui'
import { DOGS, LOCKED_DOGS } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, radius } from '@/theme'

const RARITY_COLOR = { Common: colors.inkSoft, Uncommon: colors.pos, Rare: colors.pinkDeep }

/** Dog-ex: every pup you can meet. */
export default function DogEx() {
  const yard = useYard()
  return (
    <View style={styles.sheet}>
      <SheetHeader title="Dog-ex" />
      <ScrollView contentContainerStyle={styles.grid}>
        <T variant="small" style={styles.sub}>
          {DOGS.length} of {DOGS.length + LOCKED_DOGS.length} pups met
        </T>
        {DOGS.map((d) => (
          <View key={d.id} style={styles.cell}>
            <View style={styles.art}>
              <Pup dog={d} pose="sit" outfit={yard.outfits[d.id]} width={80} style={yard.style} />
            </View>
            <T variant="title">{d.name}</T>
            <T variant="small">
              {d.breed} · <T variant="small" style={{ color: RARITY_COLOR[d.rarity] }}>{d.rarity}</T>
            </T>
          </View>
        ))}
        {LOCKED_DOGS.map((name) => (
          <View key={name} style={[styles.cell, styles.locked]}>
            <View style={[styles.art, { opacity: 0.25 }]}>
              <T style={styles.question}>?</T>
            </View>
            <T variant="title">???</T>
            <T variant="small">Keep logging!</T>
          </View>
        ))}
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
    backgroundColor: colors.cream,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  locked: { backgroundColor: colors.line },
  art: { height: 124, justifyContent: 'flex-end', alignItems: 'center' },
  question: { fontSize: 56, lineHeight: 70 },
})
