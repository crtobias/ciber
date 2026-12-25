import { useState } from 'react'
import { station } from '@/shared/api/station'
import styles from './Lock.module.css'

export function AdminExit() {
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  const attempt = async (action: (pin: string) => Promise<void>) => {
    setError('')
    await action(pin).then(close, (reason) => setError(String(reason)))
    setPin('')
  }
  const close = () => {
    setOpen(false)
    setPin('')
    setError('')
  }
  if (!open) return <button type="button" className={styles.adminToggle} onClick={() => setOpen(true)}>Administrador</button>
  return (
    <form className={styles.admin} onSubmit={(event) => { event.preventDefault(); void attempt(station.quit) }}>
      <label>PIN de administrador<input type="password" inputMode="numeric" autoFocus value={pin} onChange={(event) => setPin(event.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <div>
        <button className="primary" type="submit" disabled={!pin}>Cerrar el programa</button>
        <button type="button" disabled={!pin} onClick={() => attempt(station.unlink)}>Desvincular la PC</button>
        <button type="button" onClick={close}>Volver</button>
      </div>
    </form>
  )
}
