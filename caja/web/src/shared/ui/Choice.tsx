import { useId } from 'react'
import styles from './ui.module.css'

type Option<T> = { value: T; label: string; detail?: string }
type Props<T> = { legend: string; options: Option<T>[]; value: T | null; onChange: (value: T) => void }

export function Choice<T extends string | number>({ legend, options, value, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className={styles.choice}>
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
            <span>{option.label}{option.detail && <small>{option.detail}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
