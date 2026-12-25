export type StationKind = 'pc' | 'console'
export type SessionMode = 'prepaid' | 'open'
export type PaymentMethod = 'cash' | 'transfer'

export type Rate = { id: number; name: string; centsPerHour: number; blockMinutes: number }

export type SessionView = {
  id: number
  mode: SessionMode
  startedAt: number
  endsAt: number | null
  stoppedAt: number | null
  paidMinutes: number
  elapsedMs: number
  remainingMs: number | null
  totalCents: number
  centsPerHour: number
  phase: 'running' | 'expired' | 'awaiting-payment'
}

export type StationView = {
  id: number
  name: string
  kind: StationKind
  rateId: number
  linked: boolean
  online: boolean
  session: SessionView | null
}

export type PaymentView = {
  id: number
  cents: number
  method: PaymentMethod
  concept: string
  at: number
  voided: boolean
  voidsId: number | null
}

export type ShiftView = {
  id: number
  openedAt: number
  openingCents: number
  cashCents: number
  transferCents: number
  expectedCashCents: number
  payments: PaymentView[]
}

export type ClosedShift = {
  id: number
  openedAt: number
  closedAt: number
  expectedCashCents: number
  countedCents: number
  transferCents: number
}

export type Snapshot = {
  now: number
  stations: StationView[]
  rates: Rate[]
  shift: ShiftView | null
  closedShifts: ClosedShift[]
  pinReady: boolean
}
