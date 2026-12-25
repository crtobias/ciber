import { useState } from 'react'
import { prepaidCents } from '@server/billing.ts'
import type { PaymentMethod, SessionView, Snapshot, StationView } from '@server/types.ts'
import { cashier } from '@/shared/api/cashier'
import type { Run } from '@/shared/api/useCashier'
import { clock, duration, money, timeOfDay } from '@/shared/format/format'
import { Button } from '@/shared/ui/Button'
import { ConfirmButton } from '@/shared/ui/ConfirmButton'
import { SelectField } from '@/shared/ui/Field'
import { Icon } from '@/shared/ui/Icon'
import { MethodPicker } from './MethodPicker'
import { TimePicker } from './TimePicker'
import styles from './floor.module.css'

type Common = { busy: boolean; run: Run }
type Props = Common & { station: StationView; snapshot: Snapshot; onClose: () => void }
type InSession = Common & { session: SessionView }

function StartSession({ station, centsPerHour, busy, run }: Common & { station: StationView; centsPerHour: number }) {
  const [minutes, setMinutes] = useState<number | null>(60)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const price = minutes ? money(prepaidCents(centsPerHour, minutes)) : ''
  return (
    <>
      <TimePicker legend="Tiempo" centsPerHour={centsPerHour} onChange={setMinutes} />
      <MethodPicker value={method} onChange={setMethod} />
      <Button look="primary" disabled={busy || !minutes} onClick={() => run(() => cashier.startPrepaid(station.id, minutes!, method))}>
        Cobrar {price} y abrir
      </Button>
      <Button disabled={busy} onClick={() => run(() => cashier.startOpen(station.id))}>Abrir libre y cobrar al final</Button>
    </>
  )
}

function PrepaidSession({ session, busy, run }: InSession) {
  const [minutes, setMinutes] = useState<number | null>(60)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const price = minutes ? money(prepaidCents(session.centsPerHour, minutes)) : ''
  return (
    <>
      <p className={styles.big}>{clock(session.remainingMs ?? 0)}</p>
      <p className={styles.explain}>Pagó {duration(session.paidMinutes)} ({money(session.totalCents)}). Termina a las {timeOfDay(session.endsAt!)}.</p>
      <TimePicker legend="Sumar tiempo" centsPerHour={session.centsPerHour} onChange={setMinutes} />
      <MethodPicker value={method} onChange={setMethod} />
      <Button look="primary" disabled={busy || !minutes} onClick={() => run(() => cashier.extend(session.id, minutes!, method))}>
        Cobrar {price} y sumar
      </Button>
      <ConfirmButton
        label={session.phase === 'expired' ? 'Liberar el puesto' : 'Terminar ahora'}
        question="Tocá de nuevo para terminar"
        disabled={busy}
        onConfirm={() => run(() => cashier.finish(session.id))}
      />
    </>
  )
}

const OpenSession = ({ session, busy, run }: InSession) => (
  <>
    <p className={styles.big}>{clock(session.elapsedMs)}</p>
    <p className={styles.explain}>Empezó a las {timeOfDay(session.startedAt)}. Va {money(session.totalCents)}.</p>
    <Button look="primary" disabled={busy} onClick={() => run(() => cashier.stop(session.id))}>Frenar y cobrar</Button>
  </>
)

function AwaitingPayment({ session, busy, run }: InSession) {
  const [method, setMethod] = useState<PaymentMethod>('cash')
  return (
    <>
      <p className={styles.big}>{money(session.totalCents)}</p>
      <p className={styles.explain}>Jugó {clock(session.elapsedMs)}. El tiempo está frenado.</p>
      <MethodPicker value={method} onChange={setMethod} />
      <Button look="primary" disabled={busy} onClick={() => run(() => cashier.pay(session.id, method))}>Cobrar {money(session.totalCents)}</Button>
      <Button disabled={busy} onClick={() => run(() => cashier.resume(session.id))}>Seguir jugando</Button>
    </>
  )
}

function MoveSession({ station, snapshot, busy, run }: Common & { station: StationView; snapshot: Snapshot }) {
  const [target, setTarget] = useState('')
  const free = snapshot.stations.filter((item) => item.kind === station.kind && !item.session)
  if (!free.length) return null
  return (
    <div className={styles.move}>
      <SelectField label="Pasar a otro puesto" value={target} onChange={(event) => setTarget(event.target.value)}>
        <option value="">Elegí un puesto</option>
        {free.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </SelectField>
      <Button disabled={busy || !target} onClick={() => run(() => cashier.move(station.session!.id, Number(target)))}>Pasar</Button>
    </div>
  )
}

export function StationPanel({ station, snapshot, busy, run, onClose }: Props) {
  const { session } = station
  const rate = snapshot.rates.find((item) => item.id === station.rateId)
  const running = session && session.phase !== 'awaiting-payment'
  return (
    <aside className={styles.panel} aria-label={station.name}>
      <header>
        <h2>{station.name}</h2>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
      </header>
      {station.kind === 'pc' && !station.online && (
        <p className={styles.explain}>{station.linked ? 'Esta PC no responde: el bloqueo no se va a actualizar hasta que vuelva.' : 'Esta PC no está vinculada: la caja cuenta el tiempo, pero no la bloquea.'}</p>
      )}
      {!session && !snapshot.shift && <p className={styles.explain}>La caja está cerrada. Abrila en la pestaña Caja para empezar a cobrar.</p>}
      {!session && snapshot.shift && rate && <StartSession station={station} centsPerHour={rate.centsPerHour} busy={busy} run={run} />}
      {running && session.mode === 'prepaid' && <PrepaidSession session={session} busy={busy} run={run} />}
      {running && session.mode === 'open' && <OpenSession session={session} busy={busy} run={run} />}
      {session?.phase === 'awaiting-payment' && <AwaitingPayment session={session} busy={busy} run={run} />}
      {running && <MoveSession station={station} snapshot={snapshot} busy={busy} run={run} />}
    </aside>
  )
}
