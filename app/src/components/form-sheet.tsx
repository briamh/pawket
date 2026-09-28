import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { SheetHeader } from '@/components/sheet-header'
import { colors } from '@/theme'

/** A pop-up form: title bar, scrolling fields, and a footer (usually Save) above the keyboard. */
export function FormSheet({ title, right, footer, children }: { title: string; right?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={styles.sheet} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetHeader title={title} right={right} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer && <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View>}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  footer: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
})
