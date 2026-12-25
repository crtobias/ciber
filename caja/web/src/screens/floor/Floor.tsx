import { useState } from 'react'
import type { Snapshot } from '@server/types.ts'
import { StationPanel } from '@/domain/floor/StationPanel'
import { StationTile } from '@/domain/floor/StationTile'
import type { Run } from '@/shared/api/useCashier'
import { Button } from '@/shared/ui/Button'
import styles from './Floor.module.css'

type Props = { snapshot: Snapshot; busy: boolean; run: Run; onSetup: () => void }

export function Floor({ snapshot, busy, run, onSetup }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const selected = snapshot.stations.find((station) => station.id === selectedId)

  if (!snapshot.stations.length) {
    return (
      <section className={styles.empty}>
        <h2>Todavía no hay puestos</h2>
        <p>Cargá las PCs y consolas del local para empezar a cobrar tiempo.</p>
        <Button look="primary" onClick={onSetup}>Cargar puestos</Button>
      </section>
    )
  }
  return (
    <div className={styles.layout} data-open={Boolean(selected)}>
      <section className={styles.grid} aria-label="Puestos">
        {snapshot.stations.map((station) => (
          <StationTile key={station.id} station={station} selected={station.id === selectedId} onSelect={() => setSelectedId(station.id)} />
        ))}
      </section>
      {selected && (
        <StationPanel
          key={`${selected.id}-${selected.session?.id ?? 'libre'}`}
          station={selected} snapshot={snapshot} busy={busy} run={run} onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}
