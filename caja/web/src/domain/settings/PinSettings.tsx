import { useState, type FormEvent } from 'react'
import { cashier } from '@/shared/api/cashier'
import type { Run } from '@/shared/api/useCashier'
import { Button } from '@/shared/ui/Button'
import { TextField } from '@/shared/ui/Field'
import styles from './settings.module.css'

export function PinSettings({ ready, busy, run }: { ready: boolean; busy: boolean; run: Run }) {
  const [pin, setPin] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await run(() => cashier.setPin(pin))) setPin('')
  }
  return (
    <section className={styles.section}>
      <h2>PIN de administrador</h2>
      <p>{ready ? 'Ya hay un PIN. Si escribís otro, lo reemplaza.' : 'Elegilo antes de vincular PCs.'} Sirve para salir del bloqueo desde la misma PC, aunque la caja esté apagada.</p>
      <form className={styles.pin} onSubmit={submit}>
        <TextField label="PIN nuevo" hint="De 6 a 12 números" type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={(event) => setPin(event.target.value)} />
        <Button type="submit" look="primary" disabled={busy || !/^\d{6,12}$/.test(pin)}>Guardar PIN</Button>
      </form>
    </section>
  )
}
