import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useState } from 'react'

import { AccountChips, AmountField, Label, PrimaryButton, TextField } from '@/components/form'
import { FormSheet } from '@/components/form-sheet'
import { T } from '@/components/ui'
import { listAccounts } from '@/db/ledger'
import { createTransfer } from '@/db/money'
import { useLiveQuery } from '@/db/use-live-query'
import { parseCents } from '@/lib/money'
import { useSession } from '@/lib/session'
import { colors } from '@/theme'

/** Move money between two accounts (e.g. paying off a card from checking). */
export default function Transfer() {
  const params = useLocalSearchParams<{ from?: string }>()
  const db = useSQLiteContext()
  const session = useSession()
  const accounts = useLiveQuery('accounts', ['accounts'], listAccounts).data ?? []
  const [from, setFrom] = useState<string | null>(params.from ?? null)
  const [to, setTo] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    const cents = parseCents(amount)
    if (!from || !to) return setError('Pick both accounts')
    if (from === to) return setError('Pick two different accounts')
    if (cents <= 0) return setError('Enter an amount')
    if (session.status !== 'ready') return setError('Still signing in… try again in a moment')
    await createTransfer(db, session.session.user.id, { fromAccountId: from, toAccountId: to, amountCents: cents, note, occurredAt: new Date().toISOString() })
    router.back()
  }

  return (
    <FormSheet title="Transfer" footer={<PrimaryButton label="Move money" onPress={save} />}>
      <Label>From</Label>
      <AccountChips accounts={accounts} value={from} onChange={(v) => { setFrom(v); if (v === to) setTo(null); setError(null) }} />
      <Label>To</Label>
      <AccountChips accounts={accounts} value={to} onChange={(v) => { setTo(v); setError(null) }} exclude={from} />
      <Label>Amount</Label>
      <AmountField value={amount} onChangeText={(t) => { setAmount(t); setError(null) }} />
      <Label>Note</Label>
      <TextField value={note} onChangeText={setNote} placeholder="e.g. Paid off card" maxLength={200} />
      {error && (
        <T variant="small" style={{ color: colors.neg }}>
          {error}
        </T>
      )}
      <T variant="small">Transfers change both balances but don’t count as spending or income.</T>
    </FormSheet>
  )
}
