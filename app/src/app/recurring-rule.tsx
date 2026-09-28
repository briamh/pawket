import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { DatePicker } from '@/components/date-picker'
import { AccountChips, AmountField, CategoryStrip, Chips, Label, PrimaryButton, TextField } from '@/components/form'
import { FormSheet } from '@/components/form-sheet'
import { ScribbleTabs, T } from '@/components/ui'
import { listAccounts, listCategories } from '@/db/ledger'
import { createRecurring, deleteRecurring, getRecurring, updateRecurring } from '@/db/recurring'
import type { EntryType, Frequency } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { confirm } from '@/lib/confirm'
import { FREQUENCY_LABEL, fromDay, toDay } from '@/lib/dates'
import { centsToInput, MONTHS, parseCents } from '@/lib/money'
import { useSession } from '@/lib/session'
import { border, colors, radius } from '@/theme'

const pretty = (day: string) => {
  const d = fromDay(day)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

/** Create or edit (?id=…) a repeating entry. */
export default function RecurringRule() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const db = useSQLiteContext()
  const session = useSession()
  const [type, setType] = useState<EntryType>('expense')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [start, setStart] = useState(() => toDay(new Date()))
  const [end, setEnd] = useState<string | null>(null)
  const [picking, setPicking] = useState<'start' | 'end' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const categoryRows = useLiveQuery(`cats:${type}`, ['categories'], (d) => listCategories(d, type)).data
  const categories = useMemo(() => categoryRows ?? [], [categoryRows])
  const accounts = useLiveQuery('accounts', ['accounts'], listAccounts).data ?? []

  useEffect(() => {
    if (!id) return
    getRecurring(db, id).then((r) => {
      if (!r) return router.back()
      setType(r.type)
      setCategoryId(r.category_id)
      setAccountId(r.account_id)
      setAmount(centsToInput(r.amount_cents))
      setNote(r.note)
      setFrequency(r.frequency)
      setStart(r.start_date)
      setEnd(r.end_date)
    })
  }, [db, id])

  const save = async () => {
    const cents = parseCents(amount)
    if (!categoryId) return setError('Pick a category')
    if (cents <= 0) return setError('Enter an amount')
    if (end && end < start) return setError('The end date is before the start')
    if (session.status !== 'ready') return setError('Still signing in… try again in a moment')
    const input = { type, categoryId, accountId, amountCents: cents, note, frequency, startDate: start, endDate: end }
    if (id) await updateRecurring(db, id, input)
    else await createRecurring(db, session.session.user.id, input)
    router.back()
  }

  const remove = async () => {
    if (id && (await confirm('Delete this repeating entry?', 'Entries it already added stay in your ledger.'))) {
      await deleteRecurring(db, id)
      router.back()
    }
  }

  return (
    <FormSheet
      title={id ? 'Edit repeating' : 'New repeating'}
      right={
        id ? (
          <Pressable onPress={remove} accessibilityRole="button" hitSlop={10}>
            <T variant="bodyBold" style={{ color: colors.neg }}>
              Delete
            </T>
          </Pressable>
        ) : null
      }
      footer={<PrimaryButton label="Save" onPress={save} />}
    >
      <View style={{ alignItems: 'center', paddingBottom: 4 }}>
        <ScribbleTabs
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
          value={type}
          onChange={(v) => {
            setType(v)
            setCategoryId(null)
          }}
        />
      </View>
      <Label>Category</Label>
      <CategoryStrip categories={categories} value={categoryId} onChange={(v) => { setCategoryId(v); setError(null) }} />
      <Label>Amount</Label>
      <AmountField value={amount} onChangeText={(t) => { setAmount(t); setError(null) }} />
      <Label>Note</Label>
      <TextField value={note} onChangeText={setNote} placeholder="e.g. Rent, Netflix, Paycheck" maxLength={200} />
      <Label>{type === 'expense' ? 'Paid from' : 'Paid into'}</Label>
      <AccountChips accounts={accounts} value={accountId} onChange={setAccountId} />
      <Label>How often</Label>
      <Chips
        options={(['weekly', 'monthly', 'yearly'] as Frequency[]).map((f) => ({ value: f, label: FREQUENCY_LABEL[f] }))}
        value={frequency}
        onChange={setFrequency}
      />
      <Label>Starts</Label>
      <Pressable style={styles.dateBtn} onPress={() => setPicking('start')} accessibilityRole="button" accessibilityLabel={`Start date ${pretty(start)}. Change`}>
        <T variant="bodyBold">{pretty(start)}</T>
      </Pressable>
      <Label>Ends</Label>
      <Chips
        options={[
          { value: 'never', label: 'Never' },
          { value: 'on', label: end ? pretty(end) : 'On a date…' },
        ]}
        value={end ? 'on' : 'never'}
        onChange={(v) => (v === 'never' ? setEnd(null) : setPicking('end'))}
      />
      {error && (
        <T variant="small" style={{ color: colors.neg }}>
          {error}
        </T>
      )}
      <T variant="small">
        If the start date is in the past, Pawket adds the entries you missed (and skips any you delete).
      </T>

      {picking && (
        <DatePicker
          visible
          allowFuture
          value={fromDay(picking === 'start' ? start : (end ?? start))}
          onChange={(d) => (picking === 'start' ? setStart(toDay(d)) : setEnd(toDay(d)))}
          onClose={() => setPicking(null)}
        />
      )}
    </FormSheet>
  )
}

const styles = StyleSheet.create({
  dateBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: border.thin,
    borderColor: colors.ink,
    backgroundColor: colors.cream,
  },
})
