import { Page } from '@/components/page'
import { Card, EmptyState, ScreenHeader } from '@/components/ui'

export default function Bills() {
  return (
    <Page header={<ScreenHeader title="Bills" />}>
      <Card>
        <EmptyState dog="corgi" text="Your monthly bills and yearly totals will show up here once you start logging." />
      </Card>
    </Page>
  )
}
