import { useState, type FormEvent, type ReactNode } from 'react'
import { parsePesos } from '@/shared/format/format'
import { Button } from '@/shared/ui/Button'
import { TextField } from '@/shared/ui/Field'
import styles from './shift.module.css'

type Props = { label: string; action: string; busy: boolean; onSubmit: (cents: number) => void; children?: (cents: number | null) => ReactNode }

export function MoneyForm({ label, action, busy, onSubmit, children }: Props) {
  const [text, setText] = useState('')
  const cents = parsePesos(text)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (cents !== null) onSubmit(cents)
  }
  return (
    <form className={styles.form} onSubmit={submit}>
      <TextField label={label} inputMode="decimal" value={text} onChange={(event) => setText(event.target.value)} />
      {children?.(cents)}
      <Button type="submit" look="primary" disabled={busy || cents === null}>{action}</Button>
    </form>
  )
}
