import { Page } from '@/components/page'
import { Card, EmptyState, ScreenHeader } from '@/components/ui'

export default function Savings() {
  return (
    <Page header={<ScreenHeader title="Savings Jar" />}>
      <Card>
        <EmptyState dog="shiba" text="Savings plans (52-Week, 365-Day, Monthly and your own goals) are coming soon." />
      </Card>
    </Page>
  )
}
