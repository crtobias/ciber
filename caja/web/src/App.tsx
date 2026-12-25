import { useState } from 'react'
import { Floor } from '@/screens/floor/Floor'
import { Settings } from '@/screens/settings/Settings'
import { Shift } from '@/screens/shift/Shift'
import { useCashier } from '@/shared/api/useCashier'
import { timeOfDay } from '@/shared/format/format'
import { Button } from '@/shared/ui/Button'
import styles from '@/shared/styles/app.module.css'

const TABS = [['floor', 'Puestos'], ['shift', 'Caja'], ['settings', 'Ajustes']] as const
type Tab = (typeof TABS)[number][0]

export function App() {
  const [tab, setTab] = useState<Tab>('floor')
  const { snapshot, offline, error, busy, run, clearError } = useCashier()
  const inUse = snapshot?.stations.filter((station) => station.session).length ?? 0

  return (
    <div className={styles.app}>
      <header className={styles.top}>
        <nav aria-label="Secciones">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        {snapshot && (
          <p>
            <span>{inUse} de {snapshot.stations.length} en uso</span>
            <span>{snapshot.shift ? 'Caja abierta' : 'Caja cerrada'}</span>
            <time>{timeOfDay(snapshot.now)}</time>
          </p>
        )}
      </header>
      {offline && <p className={styles.alert} role="alert">{offline}</p>}
      {error && <p className={styles.alert} role="alert">{error}<Button look="quiet" onClick={clearError}>Entendido</Button></p>}
      <main className={styles.main}>
        {!snapshot && !offline && <p className={styles.loading}>Abriendo la caja…</p>}
        {snapshot && tab === 'floor' && <Floor snapshot={snapshot} busy={busy} run={run} onSetup={() => setTab('settings')} />}
        {snapshot && tab === 'shift' && <Shift snapshot={snapshot} busy={busy} run={run} />}
        {snapshot && tab === 'settings' && <Settings snapshot={snapshot} busy={busy} run={run} />}
      </main>
    </div>
  )
}
