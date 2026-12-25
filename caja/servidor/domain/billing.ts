const MINUTE = 60_000
const PESO = 100

export type RateTerms = { centsPerHour: number; blockMinutes: number }

const roundUpToPeso = (cents: number) => Math.ceil(cents / PESO) * PESO

export function prepaidCents(centsPerHour: number, minutes: number) {
  return roundUpToPeso(Math.round((centsPerHour * minutes) / 60))
}

export function billedMinutes(elapsedMs: number, blockMinutes: number) {
  const minutes = Math.max(1, Math.ceil(elapsedMs / MINUTE))
  return Math.ceil(minutes / blockMinutes) * blockMinutes
}

export function usageCents(rate: RateTerms, elapsedMs: number) {
  return prepaidCents(rate.centsPerHour, billedMinutes(elapsedMs, rate.blockMinutes))
}
