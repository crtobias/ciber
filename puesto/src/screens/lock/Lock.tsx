import { useStation, type StationView } from '@/shared/api/station'
import { AdminExit } from './AdminExit'
import styles from './Lock.module.css'

const MESSAGES: Record<StationView['reason'], string> = {
  free: 'Pedí tu tiempo en la caja.',
  finished: 'Se terminó el tiempo. Para seguir, pasá por la caja.',
  'awaiting-payment': 'Pasá por la caja a pagar.',
  rejected: 'Esta PC ya no está vinculada. Avisale al encargado.',
}

const STARTING: StationView = {
  phase: 'locked', stationName: 'Ciber', online: true, reason: 'free', mode: null, remainingSeconds: null, elapsedSeconds: 0,
}

export function Lock() {
  const view = useStation() ?? STARTING
  const calling = view.reason === 'finished' || view.reason === 'awaiting-payment'
  return (
    <main className={styles.lock} data-calling={calling}>
      <header>
        {!view.online && <p>Sin conexión con la caja. Reintentando…</p>}
        <AdminExit />
      </header>
      <div className={styles.message}>
        <h1>{view.stationName}</h1>
        <p>{MESSAGES[view.reason]}</p>
      </div>
    </main>
  )
}
