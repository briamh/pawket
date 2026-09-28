import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { SheetHeader } from '@/components/sheet-header'
import { Card, CatBadge, ScribbleTabs, T } from '@/components/ui'
import { listCategories, moveCategory, updateCategory } from '@/db/ledger'
import type { EntryType } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { colors, fonts } from '@/theme'

/** Manage categories: reorder, hide/show, and open one to edit or add a new one. */
export default function Categories() {
  const params = useLocalSearchParams<{ type?: EntryType }>()
  const [type, setType] = useState<EntryType>(params.type === 'income' ? 'income' : 'expense')
  const db = useSQLiteContext()
  const insets = useSafeAreaInsets()
  const list = useLiveQuery(`allcats:${type}`, ['categories'], (d) => listCategories(d, type, { includeHidden: true })).data ?? []

  return (
    <View style={styles.sheet}>
      <SheetHeader
        title="Categories"
        right={
          <Pressable
            onPress={() => router.push({ pathname: '/category', params: { type } })}
            accessibilityRole="button"
            accessibilityLabel="New category"
            hitSlop={10}
          >
            <T variant="bodyBold" style={{ color: colors.pinkDeep }}>
              + New
            </T>
          </Pressable>
        }
      />
      <View style={styles.tabs}>
        <ScribbleTabs
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
          value={type}
          onChange={setType}
        />
      </View>

      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        <Card style={{ paddingVertical: 4 }}>
          {list.map((c, i) => {
            const hidden = !!c.hidden
            return (
              <View key={c.id} style={[styles.row, i > 0 && styles.divider]}>
                <Pressable
                  style={styles.main}
                  onPress={() => router.push({ pathname: '/category', params: { id: c.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${c.name}`}
                >
                  <View style={hidden && { opacity: 0.4 }}>
                    <CatBadge icon={c.icon} tint={c.tint} size={40} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyBold" style={hidden && { color: colors.muted }}>
                      {c.name}
                    </T>
                    {hidden && <T variant="small">Hidden</T>}
                  </View>
                </Pressable>
                <IconButton label={`Move ${c.name} up`} disabled={i === 0} onPress={() => moveCategory(db, c.id, -1)} path="M6 14l6-6 6 6" />
                <IconButton
                  label={`Move ${c.name} down`}
                  disabled={i === list.length - 1}
                  onPress={() => moveCategory(db, c.id, 1)}
                  path="M6 10l6 6 6-6"
                />
                <IconButton
                  label={hidden ? `Show ${c.name}` : `Hide ${c.name}`}
                  onPress={() => updateCategory(db, c.id, { hidden: hidden ? 0 : 1 })}
                  path={
                    hidden
                      ? 'M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-3 3.5M6.5 7.6C4.4 9.1 3 12 3 12s4 6 9 6c1.3 0 2.5-.3 3.6-.8'
                      : 'M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6Zm9 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'
                  }
                />
              </View>
            )
          })}
        </Card>
        <T variant="small" style={styles.tip}>
          Hidden categories stay on your past entries but won’t show when you log new ones.
        </T>
      </ScrollView>
    </View>
  )
}

function IconButton({ path, label, onPress, disabled }: { path: string; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={styles.iconBtn}>
      <Svg viewBox="0 0 24 24" width={22} height={22}>
        <Path
          d={path}
          fill="none"
          stroke={disabled ? colors.line : colors.inkSoft}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  tabs: { alignItems: 'center', paddingBottom: 8 },
  body: { paddingHorizontal: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 2 },
  divider: { borderTopWidth: 1, borderColor: '#f3eee4' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  tip: { textAlign: 'center', fontFamily: fonts.body, paddingHorizontal: 20 },
})
