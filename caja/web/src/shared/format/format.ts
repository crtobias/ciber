const pesos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
const hour = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const day = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export const money = (cents: number) => `${cents < 0 ? '−' : ''}$${pesos.format(Math.abs(cents) / 100)}`
export const timeOfDay = (at: number) => hour.format(at)
export const dayAndTime = (at: number) => day.format(at)

export function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  const hours = Math.floor(seconds / 3600)
  return `${hours}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours} h ${rest}` : `${hours} h`
}

export function parsePesos(text: string): number | null {
  const clean = text.trim().replace(/[$\s.]/g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null
  return Math.round(Number(clean) * 100)
}
