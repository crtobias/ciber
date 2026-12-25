import { useState, type FormEvent } from 'react'
import { station } from '@/shared/api/station'
import styles from './Setup.module.css'

export function Setup() {
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    await station.link(address, code).then(() => setCode(''), (reason) => setError(String(reason)))
    setBusy(false)
  }
  return (
    <form className={styles.setup} onSubmit={submit}>
      <h1>Vincular esta PC</h1>
      <p>En la caja entrá a Ajustes, tocá Vincular PC en este puesto y copiá los dos datos.</p>
      <label>Dirección de la caja<input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="192.168.0.10:4101" autoFocus spellCheck={false} /></label>
      <label>Código<input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" maxLength={6} spellCheck={false} /></label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={busy || !address.trim() || code.trim().length !== 6}>{busy ? 'Buscando la caja…' : 'Vincular'}</button>
      <p>Al vincularla se bloquea enseguida y va a abrir sola con Windows. Para salir hace falta el PIN de administrador.</p>
    </form>
  )
}
