import { Icon } from '@/shared/ui/Icon'
import type { StationView } from '@server/types.ts'
import { stationStatus } from './stationStatus'
import styles from './floor.module.css'

type Props = { station: StationView; selected: boolean; onSelect: () => void }

const connectionNote = (station: StationView) => {
  if (station.kind === 'console' || station.online) return null
  return station.linked ? 'Sin conexión' : 'Sin vincular'
}

export function StationTile({ station, selected, onSelect }: Props) {
  const status = stationStatus(station)
  const note = connectionNote(station)
  return (
    <button type="button" className={`${styles.tile} ${styles[status.tone]}`} aria-pressed={selected} onClick={onSelect}>
      <i className={styles.level} style={{ transform: `scaleX(${status.left})` }} />
      <span className={styles.name}><b>{station.name}</b>
        {note ? <span className={styles.note}><Icon name="unplug" size={16} />{note}</span> : <Icon name={station.kind === 'pc' ? 'monitor' : 'gamepad'} />}
      </span>
      <span className={styles.figure}>{status.figure || status.label}</span>
      <span className={styles.foot}>{status.figure ? status.label : ''}{status.detail && ` · ${status.detail}`}</span>
    </button>
  )
}
