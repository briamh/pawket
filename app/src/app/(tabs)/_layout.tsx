import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui'
import { Platform, StyleSheet } from 'react-native'

import { AddButton, TabBarShell, TabButton } from '@/components/tab-bar'

/**
 * Bottom bar: Ledger · Bills · (+) · Savings · Me. The yard (index) has no
 * button of its own; the dog-house buttons and re-tapping the open tab go back to it.
 * (Triggers must sit directly in this tree so the tab navigator can find them.)
 */
export default function TabsLayout() {
  return (
    <Tabs style={styles.fill}>
      {/* Plain views rather than native screen detaching: on the iOS 27 SDK the native
          container kept showing the first tab after switching. Web keeps detaching on,
          because with it off react-native-screens drops each tab's size and hiding. */}
      <TabSlot style={styles.fill} detachInactiveScreens={Platform.OS === 'web'} />
      <TabList asChild>
        <TabBarShell>
          <TabTrigger name="index" href="/" style={styles.hidden} />
          <TabTrigger name="ledger" href="/ledger" asChild>
            <TabButton icon="notebook" label="Ledger" />
          </TabTrigger>
          <TabTrigger name="bills" href="/bills" asChild>
            <TabButton icon="receipt" label="Bills" />
          </TabTrigger>
          <AddButton />
          <TabTrigger name="savings" href="/savings" asChild>
            <TabButton icon="savings" label="Savings" />
          </TabTrigger>
          <TabTrigger name="me" href="/me" asChild>
            <TabButton icon="pupface" label="Me" />
          </TabTrigger>
        </TabBarShell>
      </TabList>
    </Tabs>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
})
