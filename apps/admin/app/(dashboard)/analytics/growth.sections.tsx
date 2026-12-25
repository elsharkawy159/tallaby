import { cn } from '@workspace/ui/lib/utils'
import { EmptyState, Note, number, Panel, PanelBody, PanelHeader, percent } from '@/components/admin-ui'
import { biggestFunnelDrop, sharePercent } from '@/lib/analytics/overview.lib'
import { getOverviewMix, getOverviewTrend } from '@/lib/analytics/overview.server'
import type { OverviewPeriod } from '@/lib/analytics/overview.types'
import { GrowthChart } from '../dashboard-chart.client'

/** Sign-ups and activation (the Growth tab), and what became of the orders (Sales tab). */

async function GrowthPanel ({ period }: { period: OverviewPeriod }) {
  const trend = await getOverviewTrend(period)
  return (
    <Panel>
      <PanelHeader
        title="Growth"
        description={`Per ${period.bucket}, Cairo time: sign-ups, new stores, first publishes and succeeded top-ups`}
      />
      <PanelBody className="pt-2">
        <GrowthChart points={trend.points} />
      </PanelBody>
    </Panel>
  )
}

async function ActivationPanel ({ period }: { period: OverviewPeriod }) {
  const { funnel } = await getOverviewMix(period)
  const signedUp = funnel[0]?.value ?? 0
  const drop = biggestFunnelDrop(funnel)
  return (
    <Panel>
      <PanelHeader title="Seller activation" description="Sellers who signed up this period, by step reached so far" />
      <PanelBody>
        <div className="flex flex-col gap-2.5">
          {funnel.map((step) => {
            const share = sharePercent(step.value, signedUp)
            return (
              <div key={step.key} className="grid grid-cols-[104px_minmax(0,1fr)_44px] items-center gap-3 text-[12.5px]">
                <span className="text-muted-foreground">{step.label}</span>
                <div>
                  <div
                    className="flex h-[26px] min-w-11 items-center rounded-[7px] bg-primary px-2.5 text-xs font-semibold text-primary-foreground tabular-nums"
                    style={{ width: `${share}%` }}
                  >
                    {number(step.value)}
                  </div>
                </div>
                <span className="text-right text-xs text-muted-foreground tabular-nums">{Math.round(share)}%</span>
              </div>
            )
          })}
        </div>
        <Note className="mt-4">
          {drop
            ? <>Biggest drop: <b>{drop.from.toLowerCase()} → {drop.to.toLowerCase()}</b> ({Math.round(drop.lost * 100)}% lost). “Activated” means a top-up or a wallet credit, by the order-lock rule.</>
            : 'No seller sign-ups in this period.'}
        </Note>
      </PanelBody>
    </Panel>
  )
}

export async function GrowthTab ({ period }: { period: OverviewPeriod }) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <GrowthPanel period={period} />
      <ActivationPanel period={period} />
    </div>
  )
}

const OUTCOME_COLOR: Record<string, string> = {
  delivered: 'bg-success',
  open: 'bg-primary',
  returned: 'bg-accent',
  cancelled: 'bg-destructive'
}

/** Every order of the period, unpaid online ones too; the payment mix is the counted orders. */
export async function OutcomesPanel ({ period }: { period: OverviewPeriod }) {
  const mix = await getOverviewMix(period)
  const total = mix.outcomes.reduce((sum, row) => sum + row.value, 0)
  const paid = mix.payments.reduce((sum, row) => sum + row.value, 0)
  return (
    <Panel>
      <PanelHeader title="Order outcomes" description="Every order placed this period, by current status, paid or not" />
      <PanelBody>
        {total === 0
          ? <EmptyState title="No orders in this period." />
          : (
            <div className="flex flex-col gap-3.5">
              {mix.outcomes.map((row) => {
                const share = sharePercent(row.value, total)
                return (
                  <div key={row.key} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-[12.5px]">
                      <span className="text-muted-foreground">{row.label}</span>
                      <span className="tabular-nums"><b className="font-semibold">{number(row.value)}</b> <span className="text-muted-foreground">({share}%)</span></span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <i className={cn('block h-full rounded-full', OUTCOME_COLOR[row.key] ?? 'bg-primary')} style={{ width: `${share}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
            )}
        <Note className="mt-4">
          {paid > 0
            ? <>Payment mix of counted orders: <b>{mix.payments.slice(0, 4).map((row) => `${row.label} ${percent(row.value, paid)}`).join(', ')}</b></>
            : 'No counted orders in this period.'}
        </Note>
      </PanelBody>
    </Panel>
  )
}
