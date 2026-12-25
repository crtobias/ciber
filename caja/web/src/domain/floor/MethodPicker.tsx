import { Choice } from '@/shared/ui/Choice'
import type { PaymentMethod } from '@server/types.ts'

const OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'transfer', label: 'Transferencia' },
]

export const MethodPicker = ({ value, onChange }: { value: PaymentMethod; onChange: (method: PaymentMethod) => void }) => (
  <Choice legend="Cómo paga" options={OPTIONS} value={value} onChange={onChange} />
)
