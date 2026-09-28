import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native'

import { CatBadge, T } from '@/components/ui'
import type { Account, Category } from '@/db/types'
import { icons, type IconName } from '@/lib/art'
import { border, colors, fonts, radius } from '@/theme'

/** Pill switch between a few options (Records / Stats / Accounts…). */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  small,
}: {
  options: { value: V; label: string }[]
  value: V
  onChange: (v: V) => void
  small?: boolean
}) {
  return (
    <View style={[styles.seg, small && { alignSelf: 'flex-start' }]} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.segBtn, small && styles.segBtnSmall, on && styles.segOn]}
          >
            <T style={[styles.segText, small && { fontSize: 13 }, on && { color: colors.ink }]}>{o.label}</T>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Section label above a group of fields. */
export const Label = ({ children }: { children: ReactNode }) => (
  <T variant="title" style={styles.label}>
    {children}
  </T>
)

/** Dollar amount input ("12.50"); parse with parseCents. */
export function AmountField({ value, onChangeText, ...props }: TextInputProps & { value: string; onChangeText: (t: string) => void }) {
  return (
    <View style={styles.amountWrap}>
      <T style={styles.dollar}>$</T>
      <TextInput
        {...props}
        value={value}
        onChangeText={(t) => onChangeText(t.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').replace(/(\.\d{2})\d+/, '$1'))}
        keyboardType="decimal-pad"
        placeholder="0.00"
        placeholderTextColor={colors.muted}
        style={styles.amount}
        accessibilityLabel={props.accessibilityLabel ?? 'Amount in dollars'}
      />
    </View>
  )
}

export function TextField(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.text, props.style]} />
}

/** Row of selectable chips. */
export function Chips<V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <T variant="bodyBold" style={{ fontSize: 14, color: on ? colors.ink : colors.inkSoft }}>
              {o.label}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Horizontal strip of category badges to pick one. */
export function CategoryStrip({ categories, value, onChange }: { categories: Category[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {categories.map((c) => {
        const on = c.id === value
        return (
          <Pressable
            key={c.id}
            onPress={() => onChange(c.id)}
            style={styles.stripCell}
            accessibilityRole="button"
            accessibilityLabel={c.name}
            accessibilityState={{ selected: on }}
          >
            <View style={[styles.ring, on && styles.ringOn]}>
              <CatBadge icon={c.icon} tint={c.tint} size={46} />
            </View>
            <T variant="small" numberOfLines={1} style={on && { color: colors.ink }}>
              {c.name}
            </T>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** Account chips with icons. */
export function AccountChips({ accounts, value, onChange, exclude }: { accounts: Account[]; value: string | null; onChange: (id: string) => void; exclude?: string | null }) {
  return (
    <View style={styles.chips}>
      {accounts
        .filter((a) => a.id !== exclude)
        .map((a) => {
          const on = a.id === value
          return (
            <Pressable
              key={a.id}
              onPress={() => onChange(a.id)}
              accessibilityRole="button"
              accessibilityLabel={a.name}
              accessibilityState={{ selected: on }}
              style={[styles.chip, styles.acctChip, on && styles.chipOn]}
            >
              <Image source={icons[a.icon as IconName] ?? icons.salary} style={{ width: 22, height: 22 }} />
              <T variant="bodyBold" style={{ fontSize: 14, color: on ? colors.ink : colors.inkSoft }}>
                {a.name}
              </T>
            </Pressable>
          )
        })}
    </View>
  )
}

/** Big pink primary button. */
export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.primary, disabled && { opacity: 0.5 }, pressed && { transform: [{ translateY: 2 }] }]}
    >
      <T style={styles.primaryText}>{label}</T>
    </Pressable>
  )
}

/** Dashed "add something" button. */
export function DashedButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.dashed, pressed && { opacity: 0.6 }]}>
      <T variant="bodyBold" style={{ color: colors.inkSoft }}>
        {label}
      </T>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  seg: {
    flexDirection: 'row',
    backgroundColor: colors.cream,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    padding: 3,
    gap: 2,
    alignSelf: 'center',
  },
  segBtn: { paddingVertical: 6, paddingHorizontal: 16, borderRadius: radius.pill },
  segBtnSmall: { paddingVertical: 4, paddingHorizontal: 12 },
  segOn: { backgroundColor: colors.butter, borderWidth: 1.5, borderColor: colors.ink },
  segText: { fontFamily: fonts.display, fontSize: 14, color: colors.inkSoft },
  label: { fontSize: 15, marginTop: 8 },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    paddingHorizontal: 14,
  },
  dollar: { fontFamily: fonts.display, fontSize: 26, color: colors.inkSoft },
  amount: { flex: 1, fontFamily: fonts.display, fontSize: 28, color: colors.ink, paddingVertical: 10 },
  text: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: border.thin,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  acctChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8 },
  chipOn: { borderColor: colors.ink, backgroundColor: colors.butter },
  strip: { gap: 6, paddingVertical: 2 },
  stripCell: { width: 68, alignItems: 'center', gap: 3 },
  ring: { padding: 3, borderRadius: 999, borderWidth: 2.5, borderColor: 'transparent' },
  ringOn: { borderColor: colors.pinkDeep },
  primary: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.pinkDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 0,
    elevation: 2,
  },
  primaryText: { fontFamily: fonts.display, fontSize: 18, color: '#fff' },
  dashed: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.inkSoft,
  },
})
