import { Image } from 'expo-image'
import { StyleSheet } from 'react-native'

import { Page } from '@/components/page'
import { Card, EmptyState, ScreenHeader, T } from '@/components/ui'
import { icons } from '@/lib/art'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export default function Ledger() {
  const now = new Date()
  return (
    <Page
      header={
        <ScreenHeader
          title={`${MONTHS[now.getMonth()]} ${now.getFullYear()}`}
          right={<Image source={icons.notebook} style={styles.book} />}
        />
      }
    >
      <Card>
        <EmptyState text="No entries yet. Tap + to log your first one. The pups are waiting!" />
      </Card>
      <T variant="small" style={styles.center}>
        Records, Stats and Accounts arrive in the ledger step.
      </T>
    </Page>
  )
}

const styles = StyleSheet.create({
  book: { width: 34, height: 34 },
  center: { textAlign: 'center' },
})
