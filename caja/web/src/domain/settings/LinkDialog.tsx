import { useEffect, useRef, useState } from 'react'
import type { StationView } from '@server/types.ts'
import { cashier, type LinkCode } from '@/shared/api/cashier'
import { timeOfDay } from '@/shared/format/format'
import { Button } from '@/shared/ui/Button'
import styles from './settings.module.css'

export function LinkDialog({ station, onClose }: { station: StationView; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [link, setLink] = useState<LinkCode | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    dialog.current?.showModal()
    let active = true
    cashier.linkCode(station.id).then((code) => active && setLink(code), (reason: Error) => active && setError(reason.message))
    return () => { active = false }
  }, [station.id])

  return (
    <dialog ref={dialog} className={styles.dialog} onClose={onClose}>
      <h2>{station.online ? `${station.name} quedó vinculada` : `Vincular ${station.name}`}</h2>
      {error && <p role="alert">{error}</p>}
      {station.online && <p>Ya se bloqueó y espera que la abras desde la caja.</p>}
      {!station.online && link && (
        <>
          <p>Abrí Ciber Puesto en esa PC y escribí estos datos.</p>
          <dl>
            <dt>Dirección de la caja</dt>
            {link.addresses.map((address) => <dd key={address}>{address}</dd>)}
            {!link.addresses.length && <dd>Esta computadora no está en ninguna red</dd>}
            <dt>Código</dt>
            <dd className={styles.code}>{link.code}</dd>
          </dl>
          <p>El código sirve una vez y vence a las {timeOfDay(link.expiresAt)}.</p>
        </>
      )}
      <Button look={station.online ? 'primary' : 'plain'} onClick={() => dialog.current?.close()}>{station.online ? 'Listo' : 'Cerrar'}</Button>
    </dialog>
  )
}
