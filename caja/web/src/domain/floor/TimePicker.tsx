import { useState } from 'react'
import { prepaidCents } from '@server/billing.ts'
import { duration, money } from '@/shared/format/format'
import { Choice } from '@/shared/ui/Choice'
import { TextField } from '@/shared/ui/Field'

const PRESETS = [30, 60, 120, 180]
const OTHER = 0
const LIMIT = 24 * 60

type Props = { legend: string; centsPerHour: number; onChange: (minutes: number | null) => void }

const validMinutes = (text: string) => {
  const minutes = Number(text)
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= LIMIT ? minutes : null
}

export function TimePicker({ legend, centsPerHour, onChange }: Props) {
  const [picked, setPicked] = useState(60)
  const [custom, setCustom] = useState('')
  const options = [
    ...PRESETS.map((minutes) => ({ value: minutes, label: duration(minutes), detail: money(prepaidCents(centsPerHour, minutes)) })),
    { value: OTHER, label: 'Otro' },
  ]
  const pick = (value: number) => {
    setPicked(value)
    onChange(value === OTHER ? validMinutes(custom) : value)
  }
  const type = (text: string) => {
    setCustom(text)
    onChange(validMinutes(text))
  }
  return (
    <>
      <Choice legend={legend} options={options} value={picked} onChange={pick} />
      {picked === OTHER && (
        <TextField label="Minutos" inputMode="numeric" autoFocus value={custom} onChange={(event) => type(event.target.value)} />
      )}
    </>
  )
}
