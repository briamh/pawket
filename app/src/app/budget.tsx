import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { Pressable } from 'react-native'

import { AmountField, CategoryStrip, Label, PrimaryButton } from '@/components/form'
import { FormSheet } from '@/components/form-sheet'
import { T } from '@/components/ui'
import { listCategories } from '@/db/ledger'
import { deleteBudget, setBudget } from '@/db/money'
import type { Budget } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { confirm } from '@/lib/confirm'
import { centsToInput, parseCents } from '@/lib/money'
import { useSession } from '@/lib/session'
import { colors } from '@/theme'

/** Set the monthly budget (?overall=1), a category limit (new), or edit one (?id=…). */
export default function BudgetForm() {
  const params = useLocalSearchParams<{ id?: string; overall?: string }>()
  const db = useSQLiteContext()
  const session = useSession()
  const [existing, setExisting] = useState<Budget | null>(null)
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const categories = useLiveQuery('cats:expense', ['categories'], (d) => listCategories(d, 'expense')).data ?? []

  useEffect(() => {
    if (!params.id) return
    db.getFirstAsync<Budget>('select * from budgets where id = ?', params.id).then((b) => {
      if (!b) return router.back()
      setExisting(b)
      setAmount(centsToInput(b.amount_cents))
      setCategoryId(b.category_id)
    })
  }, [db, params.id])

  const isOverall = params.overall === '1' || (existing ? !existing.category_id : false)
  const title = isOverall ? 'Monthly budget' : existing ? 'Category limit' : 'New category limit'

  const save = async () => {
    const cents = parseCents(amount)
    if (cents <= 0) return setError('Enter an amount')
    if (!isOverall && !categoryId) return setError('Pick a category')
    if (session.status !== 'ready') return setError('Still signing in… try again in a moment')
    await setBudget(db, session.session.user.id, isOverall ? null : categoryId, cents)
    router.back()
  }

  const remove = async () => {
    if (existing && (await confirm('Remove this budget?', 'Your entries stay; only the limit goes away.', 'Remove'))) {
      await deleteBudget(db, existing.id)
      router.back()
    }
  }

  return (
    <FormSheet
      title={title}
      right={
        existing ? (
          <Pressable onPress={remove} accessibilityRole="button" hitSlop={10}>
            <T variant="bodyBold" style={{ color: colors.neg }}>
              Remove
            </T>
          </Pressable>
        ) : null
      }
      footer={<PrimaryButton label="Save" onPress={save} />}
    >
      {!isOverall && !existing && (
        <>
          <Label>Category</Label>
          <CategoryStrip categories={categories} value={categoryId} onChange={setCategoryId} />
        </>
      )}
      <Label>{isOverall ? 'Spend at most this much each month' : 'Limit for this category each month'}</Label>
      <AmountField value={amount} onChangeText={(t) => { setAmount(t); setError(null) }} autoFocus={!params.id} />
      {error && (
        <T variant="small" style={{ color: colors.neg }}>
          {error}
        </T>
      )}
      <T variant="small">Budgets reset on the 1st of every month.</T>
    </FormSheet>
  )
}
