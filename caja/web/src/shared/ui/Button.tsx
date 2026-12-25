import type { ButtonHTMLAttributes } from 'react'
import styles from './ui.module.css'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'primary' | 'plain' | 'quiet' | 'danger' }

export const Button = ({ look = 'plain', type = 'button', ...rest }: Props) => (
  <button type={type} className={`${styles.button} ${styles[look]}`} {...rest} />
)
