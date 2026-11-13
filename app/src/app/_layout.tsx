import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka'
import { Gaegu_400Regular, Gaegu_700Bold } from '@expo-google-fonts/gaegu'
import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { SQLiteProvider } from 'expo-sqlite'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { Onboarding } from '@/components/onboarding'
import { migrate } from '@/db/schema'
import { SyncProvider } from '@/db/sync'
import { useReminders } from '@/lib/reminders'
import { SessionProvider, useSession } from '@/lib/session'
import { YardProvider } from '@/lib/yard'
import { colors } from '@/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Gaegu_400Regular,
    Gaegu_700Bold,
  })
  const ready = fontsLoaded || !!fontError

  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="pawket.db" onInit={migrate}>
        <SessionProvider>
          <SyncForSession>
            <YardProvider>
            <Reminders />
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="add" options={{ presentation: 'modal' }} />
              <Stack.Screen name="categories" options={{ presentation: 'modal' }} />
              <Stack.Screen name="category" options={{ presentation: 'modal' }} />
              <Stack.Screen name="budgets" options={{ presentation: 'modal' }} />
              <Stack.Screen name="budget" options={{ presentation: 'modal' }} />
              <Stack.Screen name="recurring" options={{ presentation: 'modal' }} />
              <Stack.Screen name="recurring-rule" options={{ presentation: 'modal' }} />
              <Stack.Screen name="account" options={{ presentation: 'modal' }} />
              <Stack.Screen name="account-edit" options={{ presentation: 'modal' }} />
              <Stack.Screen name="transfer" options={{ presentation: 'modal' }} />
              <Stack.Screen name="savings-plan" options={{ presentation: 'modal' }} />
              <Stack.Screen name="plan" options={{ presentation: 'modal' }} />
              <Stack.Screen name="closet" options={{ presentation: 'modal' }} />
              <Stack.Screen name="shop" options={{ presentation: 'modal' }} />
              <Stack.Screen name="dogex" options={{ presentation: 'modal' }} />
              <Stack.Screen name="yard-picker" options={{ presentation: 'modal' }} />
              <Stack.Screen name="level" options={{ presentation: 'modal' }} />
              <Stack.Screen name="level-up" options={{ presentation: 'modal' }} />
              <Stack.Screen name="checkin" options={{ presentation: 'modal' }} />
              <Stack.Screen name="receipt" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="report" options={{ presentation: 'modal' }} />
            </Stack>
            <Onboarding />
            </YardProvider>
          </SyncForSession>
        </SessionProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  )
}

/** Keeps the week's gentle reminders scheduled. */
function Reminders() {
  useReminders()
  return null
}

/** Syncs the phone's ledger for whoever is signed in. */
function SyncForSession({ children }: { children: React.ReactNode }) {
  const session = useSession()
  return <SyncProvider userId={session.status === 'ready' ? session.session.user.id : null}>{children}</SyncProvider>
}
