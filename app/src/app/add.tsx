import { randomUUID } from 'expo-crypto'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'

import { DatePicker, shortDay } from '@/components/date-picker'
import { CatBadge, ScribbleTabs, T } from '@/components/ui'
import { createEntry, deleteEntry, getCategory, getEntry, listAccounts, listCategories, updateEntry } from '@/db/ledger'
import { useSync } from '@/db/sync'
import type { Category, EntryType } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { getWelcomed, todaysVisits } from '@/db/visits'
import { icons, type IconName } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { toDay } from '@/lib/dates'
import { centsToInput, evalCents, pressKey } from '@/lib/money'
import { deleteReceipt, pickPhoto, receiptPath, uploadReceipt, useReceiptUrls } from '@/lib/receipts'
import { useSession } from '@/lib/session'
import { border, colors, fonts, radius } from '@/theme'

const KEYS = ['7', '8', '9', 'date', '4', '5', '6', '+', '1', '2', '3', '-', '.', '0', 'del', 'done'] as const

/** Log a new entry, or edit one (opened with ?id=…). */
export default function EntrySheet() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const editing = !!id
  const db = useSQLiteContext()
  const session = useSession()
  const sync = useSync()
  const insets = useSafeAreaInsets()

  const [type, setType] = useState<EntryType>('expense')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [expr, setExpr] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(() => new Date())
  const [showAccounts, setShowAccounts] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(!editing)
  const [ownCategory, setOwnCategory] = useState<Category | null>(null) // the edited entry's category, even if hidden
  // Receipt photo: uploaded as soon as it's picked, to a path named after the entry.
  const [entryId] = useState(() => id ?? randomUUID())
  const [receipt, setReceipt] = useState<string | null>(null)
  const [savedReceipt, setSavedReceipt] = useState<string | null>(null) // what the entry had when opened
  const [photo, setPhoto] = useState<string | null>(null) // local preview of a new photo
  const [uploading, setUploading] = useState(false)
  const [photoMenu, setPhotoMenu] = useState(false)
  const receiptUrl = useReceiptUrls(receipt && !photo ? [receipt] : [])[receipt ?? '']

  const visible = useLiveQuery(`cats:${type}`, ['categories'], (d) => listCategories(d, type)).data ?? []
  const categories =
    ownCategory && ownCategory.type === type && !visible.some((c) => c.id === ownCategory.id) ? [ownCategory, ...visible] : visible
  const accountRows = useLiveQuery('accounts', ['accounts'], listAccounts).data
  const accounts = useMemo(() => accountRows ?? [], [accountRows])

  // Editing: fill the sheet from the saved entry once.
  useEffect(() => {
    if (!id) return
    getEntry(db, id).then((e) => {
      if (!e) return router.back()
      setType(e.type)
      setCategoryId(e.category_id)
      setAccountId(e.account_id)
      setExpr(centsToInput(e.amount_cents))
      setNote(e.note)
      setDate(new Date(e.occurred_at))
      setReceipt(e.receipt_path)
      setSavedReceipt(e.receipt_path)
      getCategory(db, e.category_id).then((c) => {
        setOwnCategory(c)
        setLoaded(true)
      })
    })
  }, [db, id])

  // New entries start on the account used most recently.
  useEffect(() => {
    if (editing || accountId || !accounts.length) return
    db.getFirstAsync<{ account_id: string | null }>(
      'select account_id from entries where deleted_at is null and account_id is not null order by created_at desc limit 1',
    ).then((last) => {
      const known = accounts.find((a) => a.id === last?.account_id)
      setAccountId((known ?? accounts.find((a) => a.kind === 'debit') ?? accounts[0]).id)
    })
  }, [db, editing, accountId, accounts])

  const selected = categories.find((c) => c.id === categoryId) ?? (loaded ? categories[0] : undefined)
  const account = accounts.find((a) => a.id === accountId)
  const hasOp = /\d[+-]/.test(expr)
  const userId = session.status === 'ready' ? session.session.user.id : null

  const save = async () => {
    if (hasOp) {
      const total = evalCents(expr)
      setExpr(total > 0 ? centsToInput(total) : '')
      return
    }
    const amountCents = evalCents(expr)
    if (amountCents <= 0) return setHint('Type an amount first')
    if (!selected) return setHint('Pick a category')
    if (!userId) return setHint('Still signing in… try again in a moment')
    if (uploading) return setHint('The receipt is still uploading…')
    const input = { type, categoryId: selected.id, accountId, amountCents, note, occurredAt: date.toISOString(), receiptPath: receipt }
    try {
      if (id) await updateEntry(db, id, input)
      else await createEntry(db, userId, input, entryId)
      if (savedReceipt && !receipt) deleteReceipt(savedReceipt)
      router.back()
      // A new pup is on its way: go and meet it in the yard.
      const welcomed = await getWelcomed(db, toDay(new Date()))
      if ((await todaysVisits(db)).some((v) => !welcomed.includes(v.category_id))) router.navigate('/')
    } catch (e) {
      setHint(String((e as Error).message))
    }
  }

  const attach = async (source: 'camera' | 'library') => {
    setPhotoMenu(false)
    setHint(null)
    if (!userId) return setHint('Still signing in… try again in a moment')
    try {
      const picked = await pickPhoto(source)
      if (!picked) return
      setPhoto(picked.uri)
      setUploading(true)
      const path = receiptPath(userId, entryId)
      await uploadReceipt(path, picked)
      setReceipt(path)
    } catch (e) {
      setPhoto(null)
      setHint((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const press = (k: (typeof KEYS)[number]) => {
    setHint(null)
    if (k === 'done') return save()
    if (k === 'date') return setDateOpen(true)
    if (k === 'del') return setExpr((e) => e.slice(0, -1))
    setExpr((e) => pressKey(e, k) ?? e)
  }

  const remove = async () => {
    if (!id) return
    if (await confirm('Delete this entry?', 'It will be removed from all your devices.')) {
      await deleteEntry(db, id)
      if (savedReceipt) deleteReceipt(savedReceipt)
      router.back()
    }
  }

  const noCategories = !categories.length
  const amountText = expr ? `$${expr.replace(/-/g, ' − ').replace(/\+/g, ' + ')}` : '$0.00'

  return (
    <KeyboardAvoidingView style={styles.sheet} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.head, { paddingTop: insets.top > 30 && Platform.OS !== 'ios' ? insets.top : 16 }]}>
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
            setCategoryId(null)
          }}
        />
        {editing ? (
          <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel="Delete entry" hitSlop={10}>
            <Svg viewBox="0 0 24 24" width={24} height={24}>
              <Path
                d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5.5M13.5 10.5v5.5"
                fill="none"
                stroke={colors.neg}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>

      {noCategories ? (
        <View style={styles.waiting}>
          {sync.status === 'offline' || sync.status === 'error' ? (
            <T style={styles.center}>Connect to the internet once so Pawket can set up your categories.</T>
          ) : (
            <>
              <ActivityIndicator color={colors.ink} />
              <T variant="small">Fetching your categories…</T>
            </>
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled">
          {categories.map((c) => {
            const on = selected?.id === c.id
            return (
              <Pressable
                key={c.id}
                style={styles.cell}
                onPress={() => setCategoryId(c.id)}
                accessibilityRole="button"
                accessibilityLabel={c.name}
                accessibilityState={{ selected: on }}
              >
                <View style={[styles.ring, on && styles.ringOn]}>
                  <CatBadge icon={c.icon} tint={c.tint} size={54} />
                </View>
                <T variant="small" numberOfLines={1} style={on && { color: colors.ink }}>
                  {c.name}
                </T>
              </Pressable>
            )
          })}
          <Pressable
            style={styles.cell}
            onPress={() => router.push({ pathname: '/categories', params: { type } })}
            accessibilityRole="button"
            accessibilityLabel="Edit categories"
          >
            <View style={styles.ring}>
              <View style={styles.addCat}>
                <Svg viewBox="0 0 24 24" width={22} height={22}>
                  <Path d="M12 5v14M5 12h14" stroke={colors.inkSoft} strokeWidth={2.4} strokeLinecap="round" />
                </Svg>
              </View>
            </View>
            <T variant="small">Edit</T>
          </Pressable>
        </ScrollView>
      )}

      <View style={[styles.panel, { paddingBottom: insets.bottom + 12 }]}>
        {showAccounts && (
          <View style={styles.accountPop}>
            <T variant="small" style={styles.popTitle}>
              {type === 'expense' ? 'Pay from' : 'Paid into'}
            </T>
            {accounts.map((a) => (
              <Pressable
                key={a.id}
                style={[styles.popRow, a.id === accountId && { backgroundColor: colors.butter }]}
                onPress={() => {
                  setAccountId(a.id)
                  setShowAccounts(false)
                }}
              >
                <Image source={icons[a.icon as IconName] ?? icons.salary} style={{ width: 26, height: 26 }} />
                <T variant="bodyBold">{a.name}</T>
              </Pressable>
            ))}
          </View>
        )}

        {photoMenu && (
          <View style={[styles.accountPop, { left: 66 }]}>
            <MenuRow label="Take photo" onPress={() => attach('camera')} />
            <MenuRow label="Choose from Photos" onPress={() => attach('library')} />
            {receipt && (
              <>
                <MenuRow
                  label="View receipt"
                  onPress={() => {
                    setPhotoMenu(false)
                    router.push({ pathname: '/receipt', params: { path: receipt } })
                  }}
                />
                <MenuRow
                  label="Remove receipt"
                  danger
                  onPress={() => {
                    setPhotoMenu(false)
                    setReceipt(null)
                    setPhoto(null)
                  }}
                />
              </>
            )}
          </View>
        )}

        {hint && (
          <T variant="small" style={styles.hint}>
            {hint}
          </T>
        )}

        <View style={styles.entryRow}>
          <Pressable
            style={styles.acctChip}
            onPress={() => {
              setPhotoMenu(false)
              setShowAccounts((s) => !s)
            }}
            accessibilityRole="button"
            accessibilityLabel={`Account: ${account?.name ?? 'none'}`}
          >
            <Image source={icons[(account?.icon as IconName) ?? 'salary'] ?? icons.salary} style={{ width: 30, height: 30 }} />
          </Pressable>
          <Pressable
            style={styles.acctChip}
            onPress={() => {
              setShowAccounts(false)
              setPhotoMenu((m) => !m)
            }}
            accessibilityRole="button"
            accessibilityLabel={receipt || photo ? 'Receipt photo' : 'Add a receipt photo'}
          >
            {photo || receiptUrl ? (
              <Image source={{ uri: photo ?? receiptUrl }} style={styles.thumb} contentFit="cover" />
            ) : receipt ? (
              <Image source={icons.receipt} style={{ width: 30, height: 30 }} />
            ) : (
              <Svg viewBox="0 0 24 24" width={26} height={26}>
                <Path
                  d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.3l1.4-2h5.6l1.4 2h1.3A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z"
                  fill="none"
                  stroke={colors.ink}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                <Circle cx={12} cy={12.5} r={3.4} fill="none" stroke={colors.ink} strokeWidth={2} />
              </Svg>
            )}
            {uploading && <ActivityIndicator style={styles.uploading} color={colors.ink} />}
          </Pressable>
          <View style={styles.field}>
            <TextInput
              style={styles.note}
              placeholder="Add a note…"
              placeholderTextColor={colors.muted}
              value={note}
              onChangeText={setNote}
              maxLength={200}
              returnKeyType="done"
            />
            <T style={[styles.amount, type === 'income' && { color: colors.pos }]} numberOfLines={1}>
              {amountText}
            </T>
          </View>
        </View>

        <View style={styles.keypad}>
          {KEYS.map((k) => (
            <Pressable
              key={k}
              onPress={() => press(k)}
              accessibilityRole="button"
              accessibilityLabel={k === 'del' ? 'Delete digit' : k === 'date' ? `Date: ${shortDay(date)}` : k === 'done' ? (hasOp ? 'Equals' : 'Save') : k}
              style={({ pressed }) => [
                styles.key,
                (k === 'date' || k === '+' || k === '-') && { backgroundColor: colors.cream },
                k === 'done' && { backgroundColor: colors.pinkDeep },
                pressed && styles.keyPressed,
              ]}
            >
              {k === 'del' ? (
                <Svg viewBox="0 0 24 24" width={24} height={24}>
                  <Path d="M9 5h11v14H9l-6-7 6-7Z" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinejoin="round" />
                  <Path d="m12 9.5 5 5m0-5-5 5" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
                </Svg>
              ) : k === 'date' ? (
                <View style={styles.dateKey}>
                  <Image source={icons.calendar} style={{ width: 20, height: 20 }} />
                  <T style={styles.dateText} numberOfLines={1}>
                    {shortDay(date)}
                  </T>
                </View>
              ) : k === 'done' ? (
                <T style={[styles.keyText, { color: '#fff', fontSize: 18 }]}>{hasOp ? '=' : 'Done'}</T>
              ) : (
                <T style={styles.keyText}>{k === '-' ? '−' : k}</T>
              )}
            </Pressable>
          ))}
        </View>
      </View>

      {dateOpen && <DatePicker visible value={date} onChange={setDate} onClose={() => setDateOpen(false)} />}
    </KeyboardAvoidingView>
  )
}

function MenuRow({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable style={({ pressed }) => [styles.popRow, pressed && { backgroundColor: colors.butter }]} onPress={onPress} accessibilityRole="button">
      <T variant="bodyBold" style={danger && { color: colors.neg }}>
        {label}
      </T>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 16, rowGap: 14 },
  cell: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  ring: { padding: 3, borderRadius: 999, borderWidth: 2.5, borderColor: 'transparent' },
  ringOn: { borderColor: colors.pinkDeep },
  addCat: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.inkSoft,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32 },
  center: { textAlign: 'center' },
  panel: {
    backgroundColor: colors.butterDeep,
    borderTopWidth: border.thick,
    borderColor: colors.ink,
    paddingTop: 12,
    paddingHorizontal: 12,
  },
  hint: { textAlign: 'center', color: colors.ink, marginBottom: 6 },
  entryRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  acctChip: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: 42, height: 42, borderRadius: 10 },
  uploading: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 12 },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  note: { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 15, color: colors.ink, paddingVertical: 10 },
  amount: { fontFamily: fonts.display, fontSize: 22, maxWidth: '60%' },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: {
    width: '22.9%',
    flexGrow: 1,
    height: 50,
    borderRadius: 12,
    borderWidth: border.thin,
    borderColor: colors.ink,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 0,
    elevation: 2,
  },
  keyPressed: { transform: [{ translateY: 2 }], shadowOffset: { width: 0, height: 1 } },
  keyText: { fontFamily: fonts.displayMedium, fontSize: 22 },
  dateKey: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  dateText: { fontFamily: fonts.display, fontSize: 13 },
  accountPop: {
    position: 'absolute',
    bottom: '100%',
    left: 12,
    width: 210,
    marginBottom: -6,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    padding: 8,
    zIndex: 5,
  },
  popTitle: { paddingHorizontal: 6, paddingBottom: 4 },
  popRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 10 },
})
