import type { PaymentView } from '@server/types.ts'
import { cashier } from '@/shared/api/cashier'
import type { Run } from '@/shared/api/useCashier'
import { money, timeOfDay } from '@/shared/format/format'
import { ConfirmButton } from '@/shared/ui/ConfirmButton'
import styles from './shift.module.css'

type Props = { payments: PaymentView[]; busy: boolean; run: Run }

export function PaymentList({ payments, busy, run }: Props) {
  if (!payments.length) return <p className={styles.muted}>Todavía no hay cobros en este turno.</p>
  return (
    <ul className={styles.list}>
      {payments.map((payment) => (
        <li key={payment.id} data-voided={payment.voided}>
          <time>{timeOfDay(payment.at)}</time>
          <span className={styles.concept}>{payment.concept}<small>{payment.method === 'cash' ? 'Efectivo' : 'Transferencia'}{payment.voided && ' · anulado'}</small></span>
          <b>{money(payment.cents)}</b>
          <span className={styles.action}>
            {!payment.voided && payment.voidsId === null && (
              <ConfirmButton label="Anular" question="¿Anular?" disabled={busy} onConfirm={() => run(() => cashier.voidPayment(payment.id))} />
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
