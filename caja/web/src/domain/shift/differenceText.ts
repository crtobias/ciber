import { money } from '@/shared/format/format'

export function differenceText(countedCents: number, expectedCents: number) {
  const difference = countedCents - expectedCents
  if (difference === 0) return 'Cierra justo'
  return difference > 0 ? `Sobran ${money(difference)}` : `Faltan ${money(-difference)}`
}
