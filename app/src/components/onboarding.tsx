import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Bouncy } from '@/components/bouncy'
import { Pup } from '@/components/pup'
import { T } from '@/components/ui'
import { backdrops } from '@/lib/art'
import { STARTERS } from '@/lib/levels'
import { favouriteFirst, finishOnboarding, needsOnboarding } from '@/lib/onboarding'
import { cleanName, dogById } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

const SAVE_WAIT = 4000 // never keep a new player waiting on a slow connection

/**
 * The welcome a new player sees once: meet your pups, pick and name a favourite,
 * then log a first expense. Drawn over the whole app rather than as a route, so
 * the yard's own pop-ups and sheets can't collide with it.
 */
export function Onboarding() {
  const db = useSQLiteContext()
  const yard = useYard()
  const insets = useSafeAreaInsets()
  const [step, setStep] = useState<'checking' | 'off' | 1 | 2 | 3>('checking')
  const [favourite, setFavourite] = useState<string>(STARTERS[0])
  const [name, setName] = useState(dogById(STARTERS[0]).name)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    needsOnboarding(db).then((needed) => setStep(needed ? 1 : 'off'))
  }, [db])

  if (step === 'off') return null
  if (step === 'checking') return <View style={styles.fill} /> // so the yard doesn't flash before the welcome

  const dog = dogById(favourite)
  const shownName = cleanName(name) || dog.name

  const pick = (id: string) => {
    setFavourite(id)
    setName(dogById(id).name)
  }

  // Best effort: still signing in or offline just means the pup keeps its place and its own name.
  const save = async () => {
    const order = favouriteFirst(yard.yard, favourite, STARTERS)
    if (order) await yard.setYard(order).catch(() => {})
    if (shownName !== yard.nameOf(favourite)) await yard.setPupName(favourite, shownName).catch(() => {})
  }
  const choose = async () => {
    if (busy) return
    setBusy(true)
    await Promise.race([save(), new Promise((done) => setTimeout(done, SAVE_WAIT))])
    setBusy(false)
    setStep(3)
  }

  const finish = async (thenLog: boolean) => {
    await finishOnboarding(db)
    setStep('off')
    if (thenLog) router.push('/add')
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        {step > 1 ? (
          <Pressable onPress={() => setStep(step === 3 ? 2 : 1)} accessibilityRole="button" hitSlop={10} style={styles.side}>
            <T variant="bodyBold">‹ Back</T>
          </Pressable>
        ) : (
          <View style={styles.side} />
        )}
        <View style={styles.dots} accessibilityLabel={`Step ${step} of 3`}>
          {[1, 2, 3].map((n) => (
            <View key={n} style={[styles.dot, n === step && styles.dotOn]} />
          ))}
        </View>
        {step === 1 ? (
          <Pressable onPress={() => finish(false)} accessibilityRole="button" hitSlop={10} style={[styles.side, { alignItems: 'flex-end' }]}>
            <T variant="small">Skip</T>
          </Pressable>
        ) : (
          <View style={styles.side} />
        )}
      </View>

      {step === 1 && (
        <Animated.View key="welcome" entering={FadeIn} exiting={FadeOut} style={styles.page}>
          <View style={styles.hero}>
            <Image source={backdrops.garden_wide_fg} style={StyleSheet.absoluteFill} contentFit="cover" />
            <View style={styles.heroPups}>
              {[STARTERS[1], STARTERS[0], STARTERS[2]].map((id, i) => (
                <Pup key={id} dog={dogById(id)} pose="sit" width={i === 1 ? 128 : 96} style="sticker" />
              ))}
            </View>
          </View>
          <View style={styles.copy}>
            <T variant="display" style={styles.center}>
              Welcome to Pawket
            </T>
            <T variant="hand" style={styles.center}>
              Log what you spend. Your pups cheer you on.
            </T>
          </View>
          <BigButton label="Meet your pups" onPress={() => setStep(2)} bottom={insets.bottom} />
        </Animated.View>
      )}

      {step === 2 && (
        <Animated.View key="pick" entering={FadeIn} exiting={FadeOut} style={styles.page}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <T variant="display" style={styles.center}>
              Pick your favourite
            </T>
            <T variant="small" style={styles.center}>
              All three are yours. Who leads the pack?
            </T>
            <View style={styles.cards}>
              {STARTERS.map((id) => {
                const d = dogById(id)
                const on = id === favourite
                return (
                  <Pressable
                    key={id}
                    onPress={() => pick(id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${d.name} the ${d.breed}`}
                    style={({ pressed }) => [styles.card, on && styles.cardOn, pressed && { transform: [{ scale: 0.97 }] }]}
                  >
                    <View style={styles.cardArt}>
                      <Pup dog={d} pose="sit" width={78} style="sticker" />
                    </View>
                    <T variant="bodyBold">{d.name}</T>
                    <T variant="small" style={styles.center}>
                      {d.breed}
                    </T>
                    {on && (
                      <View style={styles.check}>
                        <T style={styles.checkText}>✓</T>
                      </View>
                    )}
                  </Pressable>
                )
              })}
            </View>
            <T variant="hand" style={styles.center}>
              “{dog.lines[0]}”
            </T>
            <T variant="bodyBold" style={styles.label}>
              Give them a name
            </T>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={24}
              autoCorrect={false}
              returnKeyType="done"
              placeholder={dog.name}
              placeholderTextColor={colors.muted}
              accessibilityLabel="Your pup's name"
              style={styles.input}
            />
          </ScrollView>
          <BigButton label={busy ? 'One moment…' : "That's my pup!"} onPress={choose} bottom={insets.bottom} />
        </Animated.View>
      )}

      {step === 3 && (
        <Animated.View key="log" entering={FadeIn} exiting={FadeOut} style={styles.page}>
          <View style={[styles.copy, { flex: 1, justifyContent: 'center' }]}>
            <View style={styles.bubble}>
              <T variant="bodyBold" style={{ color: colors.pinkDeep }}>
                {shownName}
              </T>
              <T>Hi, I&apos;m {shownName}! Tell me one thing you bought today and I&apos;ll do a happy dance.</T>
            </View>
            <Pup dog={dog} pose="happy" width={190} style="sticker" />
          </View>
          <Pressable onPress={() => finish(false)} accessibilityRole="button" hitSlop={8} style={styles.later}>
            <T variant="bodyBold">I&apos;ll look around first</T>
          </Pressable>
          <BigButton label="Log my first expense" onPress={() => finish(true)} bottom={insets.bottom} />
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  )
}

function BigButton({ label, onPress, bottom }: { label: string; onPress: () => void; bottom: number }) {
  return (
    <Bouncy onPress={onPress} accessibilityRole="button" style={[styles.button, shadow, { marginBottom: bottom + 16 }]}>
      <T variant="title">{label}</T>
    </Bouncy>
  )
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, backgroundColor: colors.cream },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  side: { minWidth: 64 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotOn: { width: 26, backgroundColor: colors.butterDeep },
  page: { flex: 1 },
  center: { textAlign: 'center' },
  hero: {
    flex: 1,
    marginHorizontal: 16,
    overflow: 'hidden',
    backgroundColor: colors.sky,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.xl,
  },
  heroPups: { position: 'absolute', left: 0, right: 0, bottom: '9%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 4 },
  copy: { alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 20 },
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  cards: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    alignItems: 'center',
    padding: 8,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.line,
    borderRadius: radius.lg,
  },
  cardOn: { borderColor: colors.ink, backgroundColor: colors.butter, ...shadow },
  cardArt: { height: 104, justifyContent: 'flex-end', alignItems: 'center' },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mintDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: 12,
  },
  checkText: { fontFamily: fonts.displayBold, fontSize: 13, color: '#fff' },
  label: { marginTop: 4 },
  input: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.ink,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  bubble: {
    maxWidth: 300,
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  later: { alignSelf: 'center', padding: 10 },
  button: {
    alignItems: 'center',
    marginHorizontal: 16,
    paddingVertical: 15,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
})
