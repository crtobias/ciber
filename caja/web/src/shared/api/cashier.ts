import type { PaymentMethod, Rate, Snapshot, StationKind } from '@server/types.ts'

export type LinkCode = { code: string; expiresAt: number; addresses: string[] }

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  }).catch(() => {
    throw new Error('La caja no responde. Fijate que el programa siga abierto.')
  })
  const data = await response.json().catch(() => ({ error: 'La caja no responde. Fijate que el programa siga abierto.' }))
  if (!response.ok) throw new Error(data.error)
  return data as T
}

const post = (path: string, body?: object) => request<Snapshot>(path, 'POST', body)

export const cashier = {
  state: () => request<Snapshot>('/state'),
  openShift: (openingCents: number) => post('/shift/open', { openingCents }),
  closeShift: (countedCents: number) => post('/shift/close', { countedCents }),
  voidPayment: (id: number) => post(`/payments/${id}/void`),
  startPrepaid: (stationId: number, minutes: number, method: PaymentMethod) => post(`/stations/${stationId}/prepaid`, { minutes, method }),
  startOpen: (stationId: number) => post(`/stations/${stationId}/open`),
  extend: (sessionId: number, minutes: number, method: PaymentMethod) => post(`/sessions/${sessionId}/extend`, { minutes, method }),
  move: (sessionId: number, stationId: number) => post(`/sessions/${sessionId}/move`, { stationId }),
  finish: (sessionId: number) => post(`/sessions/${sessionId}/finish`),
  stop: (sessionId: number) => post(`/sessions/${sessionId}/stop`),
  resume: (sessionId: number) => post(`/sessions/${sessionId}/resume`),
  pay: (sessionId: number, method: PaymentMethod) => post(`/sessions/${sessionId}/pay`, { method }),
  addStation: (name: string, kind: StationKind, rateId: number) => post('/stations', { name, kind, rateId }),
  updateStation: (id: number, name: string, rateId: number) => request<Snapshot>(`/stations/${id}`, 'PUT', { name, rateId }),
  removeStation: (id: number) => request<Snapshot>(`/stations/${id}`, 'DELETE'),
  linkCode: (id: number) => request<LinkCode>(`/stations/${id}/link-code`, 'POST'),
  unlink: (id: number) => post(`/stations/${id}/unlink`),
  addRate: (rate: Omit<Rate, 'id'>) => post('/rates', rate),
  updateRate: ({ id, ...rate }: Rate) => request<Snapshot>(`/rates/${id}`, 'PUT', rate),
  setPin: (pin: string) => request<Snapshot>('/pin', 'PUT', { pin }),
}
