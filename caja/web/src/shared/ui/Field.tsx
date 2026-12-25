import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import styles from './ui.module.css'

type FieldProps = { label: string; hint?: string }

const Labelled = ({ id, label, hint, children }: FieldProps & { id: string; children: ReactNode }) => (
  <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && <small>{hint}</small>}
  </div>
)

export function TextField({ label, hint, ...input }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return <Labelled id={id} label={label} hint={hint}><input id={id} autoComplete="off" {...input} /></Labelled>
}

export function SelectField({ label, hint, ...select }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return <Labelled id={id} label={label} hint={hint}><select id={id} {...select} /></Labelled>
}
