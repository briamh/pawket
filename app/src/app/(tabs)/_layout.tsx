import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui'
import { StyleSheet } from 'react-native'

import { AddButton, TabBarShell, TabButton } from '@/components/tab-bar'

/**
 * Bottom bar: Ledger · Bills · (+) · Savings · Me. The yard (index) has no
 * button of its own; the dog-house buttons and re-tapping the open tab go back to it.
 * (Triggers must sit directly in this tree so the tab navigator can find them.)
 */
export default function TabsLayout() {
  return (
    <Tabs style={styles.fill}>
      <TabSlot style={styles.fill} />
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
