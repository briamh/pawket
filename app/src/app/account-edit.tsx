import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { Pressable, Switch, View } from 'react-native'

import { AmountField, Chips, Label, PrimaryButton, TextField } from '@/components/form'
import { FormSheet } from '@/components/form-sheet'
import { T } from '@/components/ui'
import { ACCOUNT_KINDS, saveAccount } from '@/db/money'
import type { Account } from '@/db/types'
import { centsToInput, parseCents } from '@/lib/money'
import { useSession } from '@/lib/session'
import { colors } from '@/theme'

type Kind = (typeof ACCOUNT_KINDS)[number]['kind']

/** Add an account, or edit one (?id=…): name, type, starting balance, archive. */
export default function AccountEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const db = useSQLiteContext()
  const session = useSession()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Kind>('debit')
  const [start, setStart] = useState('')
  const [owed, setOwed] = useState(false) // starting balance is money owed (credit cards)
  const [archived, setArchived] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    db.getFirstAsync<Account>('select * from accounts where id = ?', id).then((a) => {
      if (!a) return router.back()
      setName(a.name)
      setKind((ACCOUNT_KINDS.some((k) => k.kind === a.kind) ? a.kind : 'debit') as Kind)
      setStart(a.starting_balance_cents ? centsToInput(Math.abs(a.starting_balance_cents)) : '')
      setOwed(a.starting_balance_cents < 0)
      setArchived(!!a.archived)
    })
  }, [db, id])

  const save = async () => {
    if (!name.trim()) return setError('Give the account a name')
    if (session.status !== 'ready') return setError('Still signing in… try again in a moment')
    const icon = ACCOUNT_KINDS.find((k) => k.kind === kind)?.icon ?? 'salary'
    const cents = parseCents(start) * (owed ? -1 : 1)
    await saveAccount(db, session.session.user.id, id ?? null, { name, kind, icon, startingBalanceCents: cents, archived })
    router.back()
  }

  return (
    <FormSheet title={id ? 'Edit account' : 'New account'} footer={<PrimaryButton label="Save" onPress={save} />}>
      <Label>Name</Label>
      <TextField value={name} onChangeText={(t) => { setName(t); setError(null) }} placeholder="e.g. Chase checking" maxLength={40} autoFocus={!id} />
      <Label>Type</Label>
      <Chips options={ACCOUNT_KINDS.map((k) => ({ value: k.kind, label: k.label }))} value={kind} onChange={(k) => { setKind(k); if (k === 'credit' && !id) setOwed(true) }} />
      <Label>Starting balance</Label>
      <AmountField value={start} onChangeText={setStart} accessibilityLabel="Starting balance in dollars" />
      <Pressable style={rowStyle} onPress={() => setOwed((o) => !o)} accessibilityRole="switch" accessibilityState={{ checked: owed }}>
        <T style={{ flex: 1 }}>This is money I owe (e.g. a card balance)</T>
        <Switch value={owed} onValueChange={setOwed} trackColor={{ true: colors.pinkDeep, false: colors.line }} />
      </Pressable>
      {id && (
        <Pressable style={rowStyle} onPress={() => setArchived((a) => !a)} accessibilityRole="switch" accessibilityState={{ checked: archived }}>
          <T style={{ flex: 1 }}>Archive (hide when logging, keep history)</T>
          <Switch value={archived} onValueChange={setArchived} trackColor={{ true: colors.pinkDeep, false: colors.line }} />
        </Pressable>
      )}
      {error && (
        <T variant="small" style={{ color: colors.neg }}>
          {error}
        </T>
      )}
      <View style={{ height: 8 }} />
    </FormSheet>
  )
}

const rowStyle = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, paddingVertical: 6 }
