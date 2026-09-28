import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { SheetHeader } from '@/components/sheet-header'
import { CatBadge, T } from '@/components/ui'
import { createCategory, getCategory, updateCategory } from '@/db/ledger'
import type { EntryType } from '@/db/types'
import { icons, type IconName } from '@/lib/art'
import { useSession } from '@/lib/session'
import { border, colors, fonts, radius, tints, type Tint } from '@/theme'

// Icons that make sense for a spending or income category.
const ICONS: IconName[] = [
  'food', 'groceries', 'coffee', 'fruit', 'shopping', 'clothing', 'beauty', 'health',
  'household', 'housing', 'rent', 'phone', 'transport', 'travel', 'games', 'pets',
  'gifts', 'gift', 'salary', 'bonus', 'freelance', 'investment', 'giftmoney', 'refund',
  'savings', 'calendar', 'receipt', 'notebook', 'other',
]
const TINTS = Object.keys(tints) as Tint[]

/** Add a category (?type=…) or edit one (?id=…): name, icon and color. */
export default function CategoryForm() {
  const params = useLocalSearchParams<{ id?: string; type?: EntryType }>()
  const db = useSQLiteContext()
  const session = useSession()
  const insets = useSafeAreaInsets()
  const [type, setType] = useState<EntryType>(params.type === 'income' ? 'income' : 'expense')
  const [name, setName] = useState('')
  const [icon, setIcon] = useState<IconName>('other')
  const [tint, setTint] = useState<Tint>('butter')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!params.id) return
    getCategory(db, params.id).then((c) => {
      if (!c) return router.back()
      setType(c.type)
      setName(c.name)
      setIcon((c.icon in icons ? c.icon : 'other') as IconName)
      setTint((c.tint in tints ? c.tint : 'cream') as Tint)
    })
  }, [db, params.id])

  const save = async () => {
    const clean = name.trim()
    if (!clean) return setError('Give it a name')
    if (clean.length > 30) return setError('Keep the name under 30 characters')
    if (params.id) {
      await updateCategory(db, params.id, { name: clean, icon, tint })
    } else {
      if (session.status !== 'ready') return setError('Still signing in… try again in a moment')
      await createCategory(db, session.session.user.id, { type, name: clean, icon, tint })
    }
    router.back()
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader
        title={params.id ? 'Edit category' : `New ${type} category`}
        right={
          <Pressable onPress={save} accessibilityRole="button" accessibilityLabel="Save category" hitSlop={10}>
            <T variant="bodyBold" style={{ color: colors.pinkDeep }}>
              Save
            </T>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          <CatBadge icon={icon} tint={tint} size={76} />
          <TextInput
            style={styles.name}
            value={name}
            onChangeText={(t) => {
              setName(t)
              setError(null)
            }}
            placeholder="Category name"
            placeholderTextColor={colors.muted}
            maxLength={30}
            autoFocus={!params.id}
            returnKeyType="done"
            onSubmitEditing={save}
          />
          {error && (
            <T variant="small" style={{ color: colors.neg }}>
              {error}
            </T>
          )}
        </View>

        <T variant="title" style={styles.label}>
          Color
        </T>
        <View style={styles.tints}>
          {TINTS.map((t) => (
            <Pressable
              key={t}
              onPress={() => setTint(t)}
              accessibilityRole="button"
              accessibilityLabel={`${t} color`}
              accessibilityState={{ selected: t === tint }}
              style={[styles.tint, { backgroundColor: tints[t] }, t === tint && styles.tintOn]}
            />
          ))}
        </View>

        <T variant="title" style={styles.label}>
          Icon
        </T>
        <View style={styles.icons}>
          {ICONS.map((i) => (
            <Pressable
              key={i}
              onPress={() => setIcon(i)}
              accessibilityRole="button"
              accessibilityLabel={`${i} icon`}
              accessibilityState={{ selected: i === icon }}
              style={[styles.iconCell, i === icon && styles.iconOn]}
            >
              <Image source={icons[i]} style={{ width: 36, height: 36 }} contentFit="contain" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, gap: 10 },
  preview: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  name: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.ink,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    backgroundColor: colors.cream,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  label: { fontSize: 16, marginTop: 6 },
  tints: { flexDirection: 'row', gap: 12 },
  tint: { width: 40, height: 40, borderRadius: 20, borderWidth: border.thin, borderColor: colors.ink },
  tintOn: { borderWidth: 4, borderColor: colors.pinkDeep },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconCell: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border.thin,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  iconOn: { borderColor: colors.pinkDeep, borderWidth: 3, backgroundColor: colors.pink },
})
