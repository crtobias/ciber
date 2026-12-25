import { useState, type FormEvent } from 'react'
import type { Rate, Snapshot, StationKind, StationView } from '@server/types.ts'
import { cashier } from '@/shared/api/cashier'
import type { Run } from '@/shared/api/useCashier'
import { Button } from '@/shared/ui/Button'
import { ConfirmButton } from '@/shared/ui/ConfirmButton'
import { SelectField, TextField } from '@/shared/ui/Field'
import styles from './settings.module.css'

type Common = { busy: boolean; run: Run }

const RateOptions = ({ rates }: { rates: Rate[] }) => rates.map((rate) => <option key={rate.id} value={rate.id}>{rate.name}</option>)

const connection = (station: StationView) => {
  if (station.kind === 'console') return 'Consola'
  if (station.online) return 'PC conectada'
  return station.linked ? 'PC sin conexión' : 'PC sin vincular'
}

function StationRow({ station, rates, busy, run, onLink }: Common & { station: StationView; rates: Rate[]; onLink: () => void }) {
  const [name, setName] = useState(station.name)
  const [rateId, setRateId] = useState(station.rateId)
  const changed = name.trim() !== station.name || rateId !== station.rateId
  return (
    <li className={styles.row}>
      <TextField label="Nombre" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
      <SelectField label="Tarifa" value={rateId} onChange={(event) => setRateId(Number(event.target.value))}><RateOptions rates={rates} /></SelectField>
      <p>{connection(station)}</p>
      <div className={styles.actions}>
        {changed && <Button look="primary" disabled={busy || !name.trim()} onClick={() => run(() => cashier.updateStation(station.id, name, rateId))}>Guardar</Button>}
        {station.kind === 'pc' && !station.linked && <Button disabled={busy} onClick={onLink}>Vincular PC</Button>}
        {station.linked && <ConfirmButton label="Desvincular" question="¿Desvincular?" disabled={busy} onConfirm={() => run(() => cashier.unlink(station.id))} />}
        <ConfirmButton label="Borrar" question="¿Borrar?" disabled={busy} onConfirm={() => run(() => cashier.removeStation(station.id))} />
      </div>
    </li>
  )
}

function AddStation({ snapshot, busy, run }: Common & { snapshot: Snapshot }) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<StationKind>('pc')
  const defaultRate = snapshot.rates[kind === 'pc' ? 0 : 1] ?? snapshot.rates[0]!
  const [rateId, setRateId] = useState<number | null>(null)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await run(() => cashier.addStation(name, kind, rateId ?? defaultRate.id))) setName('')
  }
  return (
    <form className={styles.add} onSubmit={submit}>
      <TextField label="Puesto nuevo" placeholder="PC-01" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
      <SelectField label="Tipo" value={kind} onChange={(event) => { setKind(event.target.value as StationKind); setRateId(null) }}>
        <option value="pc">PC</option>
        <option value="console">Consola</option>
      </SelectField>
      <SelectField label="Tarifa" value={rateId ?? defaultRate.id} onChange={(event) => setRateId(Number(event.target.value))}><RateOptions rates={snapshot.rates} /></SelectField>
      <Button type="submit" look="primary" disabled={busy || !name.trim()}>Agregar</Button>
    </form>
  )
}

export function StationSettings({ snapshot, busy, run, onLink }: Common & { snapshot: Snapshot; onLink: (station: StationView) => void }) {
  return (
    <section className={styles.section}>
      <h2>Puestos</h2>
      <AddStation snapshot={snapshot} busy={busy} run={run} />
      <ul className={styles.rows}>
        {snapshot.stations.map((station) => (
          <StationRow key={station.id} station={station} rates={snapshot.rates} busy={busy} run={run} onLink={() => onLink(station)} />
        ))}
      </ul>
    </section>
  )
}
