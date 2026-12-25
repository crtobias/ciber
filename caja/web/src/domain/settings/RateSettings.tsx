import { useState } from 'react'
import type { Rate } from '@server/types.ts'
import { cashier } from '@/shared/api/cashier'
import type { Run } from '@/shared/api/useCashier'
import { parsePesos } from '@/shared/format/format'
import { Button } from '@/shared/ui/Button'
import { SelectField, TextField } from '@/shared/ui/Field'
import styles from './settings.module.css'

type Common = { busy: boolean; run: Run }

const BLOCKS = [1, 5, 10, 15, 30, 60]
const pesosText = (cents: number) => String(cents / 100).replace('.', ',')

function RateRow({ rate, busy, run }: Common & { rate: Rate }) {
  const [name, setName] = useState(rate.name)
  const [price, setPrice] = useState(pesosText(rate.centsPerHour))
  const [blockMinutes, setBlockMinutes] = useState(rate.blockMinutes)
  const centsPerHour = parsePesos(price)
  const changed = name.trim() !== rate.name || centsPerHour !== rate.centsPerHour || blockMinutes !== rate.blockMinutes
  return (
    <li className={styles.row}>
      <TextField label="Tarifa" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
      <TextField label="Precio por hora" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
      <SelectField label="El tiempo libre se cobra cada" value={blockMinutes} onChange={(event) => setBlockMinutes(Number(event.target.value))}>
        {BLOCKS.map((minutes) => <option key={minutes} value={minutes}>{minutes} min</option>)}
      </SelectField>
      <div className={styles.actions}>
        <Button look="primary" disabled={busy || !changed || !centsPerHour || !name.trim()} onClick={() => run(() => cashier.updateRate({ id: rate.id, name, centsPerHour: centsPerHour!, blockMinutes }))}>
          Guardar
        </Button>
      </div>
    </li>
  )
}

export function RateSettings({ rates, busy, run }: Common & { rates: Rate[] }) {
  const addRate = () => run(() => cashier.addRate({ name: `Tarifa ${rates.length + 1}`, centsPerHour: rates[0]!.centsPerHour, blockMinutes: 15 }))
  return (
    <section className={styles.section}>
      <h2>Tarifas</h2>
      <p>Un cambio vale para las sesiones nuevas. Las que ya están abiertas siguen con su precio.</p>
      <ul className={styles.rows}>{rates.map((rate) => <RateRow key={rate.id} rate={rate} busy={busy} run={run} />)}</ul>
      <Button disabled={busy} onClick={addRate}>Agregar tarifa</Button>
    </section>
  )
}
