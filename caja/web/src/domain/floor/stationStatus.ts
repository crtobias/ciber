import { clock, money } from '@/shared/format/format'
import type { StationView } from '@server/types.ts'

const SOON = 5 * 60_000

export type Tone = 'free' | 'prepaid' | 'open' | 'soon' | 'due'
export type StationStatus = { tone: Tone; label: string; figure: string; detail: string; left: number }

export function stationStatus({ session }: StationView): StationStatus {
  if (!session) return { tone: 'free', label: 'Libre', figure: '', detail: '', left: 0 }
  if (session.phase === 'awaiting-payment') {
    return { tone: 'due', label: 'Falta cobrar', figure: money(session.totalCents), detail: clock(session.elapsedMs), left: 1 }
  }
  if (session.phase === 'expired') return { tone: 'due', label: 'Terminó el tiempo', figure: '0:00:00', detail: '', left: 1 }
  if (session.mode === 'open') {
    return { tone: 'open', label: 'Tiempo libre', figure: clock(session.elapsedMs), detail: money(session.totalCents), left: 1 }
  }
  const remaining = session.remainingMs ?? 0
  return {
    tone: remaining <= SOON ? 'soon' : 'prepaid',
    label: remaining <= SOON ? 'Por terminar' : 'Le queda',
    figure: clock(remaining),
    detail: '',
    left: Math.min(1, remaining / (session.paidMinutes * 60_000)),
  }
}
