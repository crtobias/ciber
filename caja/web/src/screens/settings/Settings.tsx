import { useState } from 'react'
import type { Snapshot } from '@server/types.ts'
import { LinkDialog } from '@/domain/settings/LinkDialog'
import { PinSettings } from '@/domain/settings/PinSettings'
import { RateSettings } from '@/domain/settings/RateSettings'
import { StationSettings } from '@/domain/settings/StationSettings'
import type { Run } from '@/shared/api/useCashier'
import styles from './Settings.module.css'

export function Settings({ snapshot, busy, run }: { snapshot: Snapshot; busy: boolean; run: Run }) {
  const [linkingId, setLinkingId] = useState<number | null>(null)
  const linking = snapshot.stations.find((station) => station.id === linkingId)
  return (
    <div className={styles.page}>
      <StationSettings snapshot={snapshot} busy={busy} run={run} onLink={(station) => setLinkingId(station.id)} />
      <RateSettings rates={snapshot.rates} busy={busy} run={run} />
      <PinSettings ready={snapshot.pinReady} busy={busy} run={run} />
      {linking && <LinkDialog station={linking} onClose={() => setLinkingId(null)} />}
    </div>
  )
}
