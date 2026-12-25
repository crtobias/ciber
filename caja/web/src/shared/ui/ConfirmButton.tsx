import { useEffect, useState } from 'react'
import { Button } from './Button'

type Props = { label: string; question: string; onConfirm: () => void; disabled?: boolean }

const FORGET = 4_000

export function ConfirmButton({ label, question, onConfirm, disabled }: Props) {
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (!asking) return
    const timer = window.setTimeout(() => setAsking(false), FORGET)
    return () => window.clearTimeout(timer)
  }, [asking])

  const press = () => {
    if (asking) onConfirm()
    setAsking(!asking)
  }
  return <Button look={asking ? 'danger' : 'quiet'} disabled={disabled} onClick={press}>{asking ? question : label}</Button>
}
