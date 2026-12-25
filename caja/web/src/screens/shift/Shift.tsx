import type { Snapshot } from '@server/types.ts'
import { differenceText } from '@/domain/shift/differenceText'
import { MoneyForm } from '@/domain/shift/MoneyForm'
import { PaymentList } from '@/domain/shift/PaymentList'
import { cashier } from '@/shared/api/cashier'
import type { Run } from '@/shared/api/useCashier'
import { dayAndTime, money, timeOfDay } from '@/shared/format/format'
import styles from './Shift.module.css'

type Props = { snapshot: Snapshot; busy: boolean; run: Run }

export function Shift({ snapshot, busy, run }: Props) {
  const { shift, closedShifts } = snapshot
  return (
    <div className={styles.page}>
      {!shift && (
        <section>
          <h2>Abrir la caja</h2>
          <MoneyForm key="open" label="Efectivo con el que arrancás" action="Abrir caja" busy={busy} onSubmit={(cents) => run(() => cashier.openShift(cents))} />
        </section>
      )}
      {shift && (
        <>
          <section>
            <h2>Turno desde las {timeOfDay(shift.openedAt)}</h2>
            <dl className={styles.totals}>
              <div><dt>Tiene que haber en efectivo</dt><dd>{money(shift.expectedCashCents)}</dd></div>
              <div><dt>Inicial</dt><dd>{money(shift.openingCents)}</dd></div>
              <div><dt>Cobrado en efectivo</dt><dd>{money(shift.cashCents)}</dd></div>
              <div><dt>Transferencias</dt><dd>{money(shift.transferCents)}</dd></div>
            </dl>
          </section>
          <section>
            <h3>Cobros</h3>
            <PaymentList payments={shift.payments} busy={busy} run={run} />
          </section>
          <section>
            <h3>Cerrar la caja</h3>
            <MoneyForm key="close" label="Efectivo que contaste" action="Cerrar caja" busy={busy} onSubmit={(cents) => run(() => cashier.closeShift(cents))}>
              {(cents) => cents !== null && <p>{differenceText(cents, shift.expectedCashCents)}</p>}
            </MoneyForm>
          </section>
        </>
      )}
      {closedShifts.length > 0 && (
        <section>
          <h3>Turnos anteriores</h3>
          <ul className={styles.history}>
            {closedShifts.map((past) => (
              <li key={past.id}>
                <span>{dayAndTime(past.openedAt)} a {timeOfDay(past.closedAt)}</span>
                <span>Contado {money(past.countedCents)} · Transferencias {money(past.transferCents)}</span>
                <b>{differenceText(past.countedCents, past.expectedCashCents)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
