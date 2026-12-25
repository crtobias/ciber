import { clock } from '@/shared/api/clock'
import { station, useStation } from '@/shared/api/station'
import styles from './Clock.module.css'

const SOON = 300
const SMALL_HEIGHT = 48

export function Clock() {
  const view = useStation()
  if (!view) return null
  const prepaid = view.remainingSeconds !== null
  const tone = !prepaid ? 'open' : view.remainingSeconds! <= SOON ? 'soon' : 'prepaid'
  const toggle = () => void station.shrinkClock(window.innerHeight > SMALL_HEIGHT)
  return (
    <button type="button" className={styles.clock} data-tone={tone} onClick={toggle} title="Achicar o agrandar">
      <span>{prepaid ? 'Te queda' : 'Tiempo libre'}{!view.online && ' · sin conexión'}</span>
      <b>{clock(view.remainingSeconds ?? view.elapsedSeconds)}</b>
    </button>
  )
}
