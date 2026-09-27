import { router } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { CatBadge, ScribbleTabs, T } from '@/components/ui'
import { useCategories } from '@/lib/queries'
import { border, colors } from '@/theme'

type EntryType = 'expense' | 'income'

/**
 * Add-entry sheet. Phase 1 shows the categories straight from the database;
 * the keypad, notes, accounts, dates and receipt photos arrive in the ledger step.
 */
export default function AddEntry() {
  const insets = useSafeAreaInsets()
  const [type, setType] = useState<EntryType>('expense')
  const [selected, setSelected] = useState<string | null>(null)
  const categories = useCategories()
  const list = (categories.data ?? []).filter((c) => c.type === type)

  return (
    <View style={[styles.sheet, { paddingTop: insets.top > 20 ? 16 : insets.top + 16 }]}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
          <Svg viewBox="0 0 24 24" width={24} height={24}>
            <Path d="M6 6l12 12M18 6 6 18" stroke={colors.ink} strokeWidth={2.6} strokeLinecap="round" />
          </Svg>
        </Pressable>
        <ScribbleTabs
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
          value={type}
          onChange={(v) => {
            setType(v)
            setSelected(null)
          }}
        />
        <View style={{ width: 24 }} />
      </View>

      {categories.loading ? (
        <ActivityIndicator color={colors.ink} style={{ marginTop: 40 }} />
      ) : categories.error ? (
        <T variant="small" style={styles.note}>
          Couldn’t load categories: {categories.error}
        </T>
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {list.map((c) => {
            const on = selected === c.id
            return (
              <Pressable key={c.id} style={styles.cell} onPress={() => setSelected(c.id)} accessibilityState={{ selected: on }}>
                <View style={[styles.ring, on && styles.ringOn]}>
                  <CatBadge icon={c.icon} tint={c.tint} size={54} />
                </View>
                <T variant="small" style={on && { color: colors.ink }}>
                  {c.name}
                </T>
              </Pressable>
            )
          })}
        </ScrollView>
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <T variant="small" style={styles.note}>
          Amount, note, account, date and receipt photo come in the ledger step.
        </T>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, rowGap: 14 },
  cell: { width: '25%', alignItems: 'center', gap: 4 },
  ring: { padding: 3, borderRadius: 999, borderWidth: 2.5, borderColor: 'transparent' },
  ringOn: { borderColor: colors.pinkDeep },
  footer: {
    borderTopWidth: border.thick,
    borderColor: colors.ink,
    backgroundColor: colors.butterDeep,
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  note: { textAlign: 'center', color: colors.ink },
})
