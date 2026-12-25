import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto'
import type { Database, Row } from '../storage/database.ts'
import { prepaidCents, usageCents } from './billing.ts'
import { ensure } from './errors.ts'
import type {
  ClosedShift, PaymentMethod, PaymentView, Rate, SessionMode, SessionView, ShiftView, Snapshot, StationKind, StationView,
} from './types.ts'

const MINUTE = 60_000
const PIN_ITERATIONS = 200_000

export type PinLock = { salt: string; hash: string; iterations: number }
export type OnlineCheck = (stationId: number) => boolean

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const signedPesos = (cents: number) => `$${(cents / 100).toLocaleString('es-AR')}`

export class Cyber {
  private readonly db: Database
  private readonly clock: () => number

  constructor(db: Database, clock: () => number = Date.now) {
    this.db = db
    this.clock = clock
  }

  snapshot(isOnline: OnlineCheck): Snapshot {
    const sessions = new Map(this.db.all('SELECT * FROM sessions WHERE closed_at IS NULL').map((row) => [row.station_id, row]))
    return {
      now: this.clock(),
      stations: this.db
        .all('SELECT * FROM stations WHERE active = 1 ORDER BY kind DESC, id')
        .map((row) => this.stationView(row, sessions.get(row.id ?? null), isOnline)),
      rates: this.rates(),
      shift: this.shiftView(),
      closedShifts: this.closedShifts(),
      pinReady: this.pinLock() !== null,
    }
  }

  rates(): Rate[] {
    return this.db.all('SELECT * FROM rates ORDER BY id').map((row) => ({
      id: Number(row.id), name: String(row.name), centsPerHour: Number(row.cents_per_hour), blockMinutes: Number(row.block_minutes),
    }))
  }

  updateRate(id: number, rate: Omit<Rate, 'id'>) {
    const { changes } = this.db.run(
      'UPDATE rates SET name = ?, cents_per_hour = ?, block_minutes = ? WHERE id = ?',
      rate.name, rate.centsPerHour, rate.blockMinutes, id,
    )
    ensure(changes === 1, 'Esa tarifa no existe')
  }

  addRate(rate: Omit<Rate, 'id'>) {
    return this.db.run('INSERT INTO rates (name, cents_per_hour, block_minutes) VALUES (?, ?, ?)', rate.name, rate.centsPerHour, rate.blockMinutes).id
  }

  addStation(name: string, kind: StationKind, rateId: number) {
    this.ensureNameIsFree(name)
    this.ensureRate(rateId)
    return this.db.run('INSERT INTO stations (name, kind, rate_id) VALUES (?, ?, ?)', name, kind, rateId).id
  }

  updateStation(id: number, name: string, rateId: number) {
    this.station(id)
    this.ensureNameIsFree(name, id)
    this.ensureRate(rateId)
    this.db.run('UPDATE stations SET name = ?, rate_id = ? WHERE id = ?', name, rateId, id)
  }

  removeStation(id: number) {
    this.station(id)
    ensure(!this.activeSession(id), 'Cerrá la sesión antes de borrar el puesto')
    this.db.run('UPDATE stations SET active = 0, token_hash = NULL WHERE id = ?', id)
  }

  linkStation(id: number) {
    const station = this.station(id)
    ensure(station.kind === 'pc', 'Las consolas no se vinculan')
    const token = randomBytes(32).toString('hex')
    this.db.run('UPDATE stations SET token_hash = ? WHERE id = ?', sha256(token), id)
    return token
  }

  unlinkStation(id: number) {
    this.station(id)
    this.db.run('UPDATE stations SET token_hash = NULL WHERE id = ?', id)
  }

  recognizes(id: number, token: string) {
    const row = this.db.get('SELECT token_hash FROM stations WHERE id = ? AND active = 1', id)
    if (!row?.token_hash) return false
    return timingSafeEqual(Buffer.from(String(row.token_hash), 'hex'), Buffer.from(sha256(token), 'hex'))
  }

  stationState(id: number): StationView {
    return this.stationView(this.station(id), this.activeSession(id), () => true)
  }

  setPin(pin: string) {
    const salt = randomBytes(16)
    const lock: PinLock = {
      salt: salt.toString('hex'),
      hash: pbkdf2Sync(pin, salt, PIN_ITERATIONS, 32, 'sha256').toString('hex'),
      iterations: PIN_ITERATIONS,
    }
    this.db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', 'pin', JSON.stringify(lock))
  }

  pinLock(): PinLock | null {
    const row = this.db.get('SELECT value FROM settings WHERE key = ?', 'pin')
    return row ? (JSON.parse(String(row.value)) as PinLock) : null
  }

  openShift(openingCents: number) {
    ensure(!this.openShiftRow(), 'La caja ya está abierta')
    this.db.run('INSERT INTO shifts (opened_at, opening_cents) VALUES (?, ?)', this.clock(), openingCents)
  }

  closeShift(countedCents: number) {
    const shift = this.shiftView()
    ensure(shift, 'La caja está cerrada')
    this.db.run(
      'UPDATE shifts SET closed_at = ?, expected_cents = ?, counted_cents = ? WHERE id = ?',
      this.clock(), shift.expectedCashCents, countedCents, shift.id,
    )
  }

  startPrepaid(stationId: number, minutes: number, method: PaymentMethod) {
    return this.db.transaction(() => {
      const { station, rate } = this.freeStation(stationId)
      const now = this.clock()
      const { id } = this.insertSession(stationId, 'prepaid', rate, now, now + minutes * MINUTE, minutes)
      this.charge(id, prepaidCents(rate.centsPerHour, minutes), method, `${station.name} · ${minutes} min`)
      return id
    })
  }

  startOpen(stationId: number) {
    return this.db.transaction(() => {
      const { rate } = this.freeStation(stationId)
      return this.insertSession(stationId, 'open', rate, this.clock(), null, 0).id
    })
  }

  extend(sessionId: number, minutes: number, method: PaymentMethod) {
    this.db.transaction(() => {
      const session = this.session(sessionId)
      ensure(session.mode === 'prepaid', 'El tiempo libre no necesita que le sumes minutos')
      const from = Math.max(this.clock(), Number(session.ends_at))
      this.db.run('UPDATE sessions SET ends_at = ?, paid_minutes = paid_minutes + ? WHERE id = ?', from + minutes * MINUTE, minutes, sessionId)
      const station = this.station(Number(session.station_id))
      this.charge(sessionId, prepaidCents(Number(session.cents_per_hour), minutes), method, `${station.name} · +${minutes} min`)
    })
  }

  move(sessionId: number, targetId: number) {
    this.db.transaction(() => {
      const session = this.session(sessionId)
      ensure(session.stopped_at === null, 'Primero cobrá la sesión')
      const origin = this.station(Number(session.station_id))
      const target = this.station(targetId)
      ensure(origin.kind === target.kind, 'Solo se puede pasar a un puesto del mismo tipo')
      ensure(!this.activeSession(targetId), `${target.name} está ocupado`)
      this.db.run('UPDATE sessions SET station_id = ? WHERE id = ?', targetId, sessionId)
    })
  }

  finishPrepaid(sessionId: number) {
    const session = this.session(sessionId)
    ensure(session.mode === 'prepaid', 'Esta sesión se cobra al cerrar')
    this.db.run('UPDATE sessions SET closed_at = ? WHERE id = ?', this.clock(), sessionId)
  }

  stopOpen(sessionId: number) {
    const session = this.session(sessionId)
    ensure(session.mode === 'open', 'Esta sesión ya está paga')
    this.db.run('UPDATE sessions SET stopped_at = COALESCE(stopped_at, ?) WHERE id = ?', this.clock(), sessionId)
  }

  resumeOpen(sessionId: number) {
    this.session(sessionId)
    this.db.run('UPDATE sessions SET stopped_at = NULL WHERE id = ?', sessionId)
  }

  payOpen(sessionId: number, method: PaymentMethod) {
    this.db.transaction(() => {
      const session = this.session(sessionId)
      ensure(session.stopped_at !== null, 'Primero frená el tiempo')
      const station = this.station(Number(session.station_id))
      const view = this.sessionView(session)
      this.charge(sessionId, view.totalCents, method, `${station.name} · libre ${Math.ceil(view.elapsedMs / MINUTE)} min`)
      this.db.run('UPDATE sessions SET closed_at = ? WHERE id = ?', this.clock(), sessionId)
    })
  }

  voidPayment(paymentId: number) {
    this.db.transaction(() => {
      const payment = this.db.get('SELECT * FROM payments WHERE id = ?', paymentId)
      ensure(payment, 'Ese cobro no existe')
      ensure(payment.voids_id === null, 'Una anulación no se puede anular')
      ensure(!this.db.get('SELECT 1 FROM payments WHERE voids_id = ?', paymentId), 'Ese cobro ya está anulado')
      const concept = `Anulación de ${payment.concept} (${signedPesos(Number(payment.cents))})`
      this.insertPayment(payment.session_id as number | null, -Number(payment.cents), payment.method as PaymentMethod, concept, paymentId)
    })
  }

  closeExpiredPcSessions() {
    const expired = this.db.all(
      `SELECT s.id, s.station_id, s.ends_at FROM sessions s JOIN stations p ON p.id = s.station_id
       WHERE s.closed_at IS NULL AND s.mode = 'prepaid' AND p.kind = 'pc' AND s.ends_at <= ?`,
      this.clock(),
    )
    for (const row of expired) this.db.run('UPDATE sessions SET closed_at = ends_at WHERE id = ?', row.id ?? null)
    return expired.map((row) => Number(row.station_id))
  }

  private stationView(row: Row, session: Row | undefined, isOnline: OnlineCheck): StationView {
    const id = Number(row.id)
    return {
      id,
      name: String(row.name),
      kind: row.kind as StationKind,
      rateId: Number(row.rate_id),
      linked: row.token_hash !== null,
      online: row.token_hash !== null && isOnline(id),
      session: session ? this.sessionView(session) : null,
    }
  }

  private sessionView(row: Row): SessionView {
    const mode = row.mode as SessionMode
    const until = row.stopped_at === null ? this.clock() : Number(row.stopped_at)
    const elapsedMs = Math.max(0, until - Number(row.started_at))
    const remainingMs = mode === 'prepaid' ? Math.max(0, Number(row.ends_at) - this.clock()) : null
    const centsPerHour = Number(row.cents_per_hour)
    const paidMinutes = Number(row.paid_minutes)
    return {
      id: Number(row.id),
      mode,
      startedAt: Number(row.started_at),
      endsAt: row.ends_at as number | null,
      stoppedAt: row.stopped_at as number | null,
      paidMinutes,
      elapsedMs,
      remainingMs,
      centsPerHour,
      totalCents: mode === 'prepaid' ? this.paidFor(Number(row.id)) : usageCents({ centsPerHour, blockMinutes: Number(row.block_minutes) }, elapsedMs),
      phase: row.stopped_at !== null ? 'awaiting-payment' : remainingMs === 0 ? 'expired' : 'running',
    }
  }

  private paidFor(sessionId: number) {
    return Number(this.db.get('SELECT COALESCE(SUM(cents), 0) AS total FROM payments WHERE session_id = ?', sessionId)?.total)
  }

  private shiftView(): ShiftView | null {
    const shift = this.openShiftRow()
    if (!shift) return null
    const rows = this.db.all(
      `SELECT p.*, EXISTS(SELECT 1 FROM payments v WHERE v.voids_id = p.id) AS voided
       FROM payments p WHERE p.shift_id = ? ORDER BY p.id DESC`, shift.id ?? null,
    )
    const payments = rows.map((row): PaymentView => ({
      id: Number(row.id), cents: Number(row.cents), method: row.method as PaymentMethod, concept: String(row.concept),
      at: Number(row.at), voided: row.voided === 1, voidsId: row.voids_id as number | null,
    }))
    const sum = (method: PaymentMethod) => payments.filter((p) => p.method === method).reduce((total, p) => total + p.cents, 0)
    const cashCents = sum('cash')
    const openingCents = Number(shift.opening_cents)
    return {
      id: Number(shift.id), openedAt: Number(shift.opened_at), openingCents, cashCents,
      transferCents: sum('transfer'), expectedCashCents: openingCents + cashCents, payments,
    }
  }

  private closedShifts(): ClosedShift[] {
    return this.db.all(
      `SELECT s.*, (SELECT COALESCE(SUM(cents), 0) FROM payments p WHERE p.shift_id = s.id AND p.method = 'transfer') AS transfer_cents
       FROM shifts s WHERE closed_at IS NOT NULL ORDER BY id DESC LIMIT 14`,
    ).map((row) => ({
      id: Number(row.id), openedAt: Number(row.opened_at), closedAt: Number(row.closed_at),
      expectedCashCents: Number(row.expected_cents), countedCents: Number(row.counted_cents), transferCents: Number(row.transfer_cents),
    }))
  }

  private freeStation(id: number) {
    ensure(this.openShiftRow(), 'Abrí la caja antes de empezar una sesión')
    const station = this.station(id)
    ensure(!this.activeSession(id), `${station.name} ya está ocupado`)
    const rate = this.rates().find((item) => item.id === station.rate_id)
    ensure(rate, 'El puesto no tiene tarifa')
    return { station, rate }
  }

  private insertSession(stationId: number, mode: SessionMode, rate: Rate, start: number, end: number | null, minutes: number) {
    return this.db.run(
      'INSERT INTO sessions (station_id, mode, cents_per_hour, block_minutes, started_at, ends_at, paid_minutes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      stationId, mode, rate.centsPerHour, rate.blockMinutes, start, end, minutes,
    )
  }

  private charge(sessionId: number, cents: number, method: PaymentMethod, concept: string) {
    this.insertPayment(sessionId, cents, method, concept, null)
  }

  private insertPayment(sessionId: number | null, cents: number, method: PaymentMethod, concept: string, voidsId: number | null) {
    const shift = this.openShiftRow()
    ensure(shift, 'Abrí la caja antes de cobrar')
    this.db.run(
      'INSERT INTO payments (shift_id, session_id, cents, method, concept, at, voids_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      shift.id ?? null, sessionId, cents, method, concept, this.clock(), voidsId,
    )
  }

  private openShiftRow() {
    return this.db.get('SELECT * FROM shifts WHERE closed_at IS NULL')
  }

  private station(id: number) {
    const row = this.db.get('SELECT * FROM stations WHERE id = ? AND active = 1', id)
    ensure(row, 'Ese puesto no existe')
    return row
  }

  private activeSession(stationId: number) {
    return this.db.get('SELECT * FROM sessions WHERE station_id = ? AND closed_at IS NULL', stationId)
  }

  private session(id: number) {
    const row = this.db.get('SELECT * FROM sessions WHERE id = ? AND closed_at IS NULL', id)
    ensure(row, 'Esa sesión ya se cerró')
    return row
  }

  private ensureNameIsFree(name: string, exceptId = 0) {
    const taken = this.db.get('SELECT 1 FROM stations WHERE active = 1 AND name = ? AND id <> ?', name, exceptId)
    ensure(!taken, `Ya hay un puesto llamado ${name}`)
  }

  private ensureRate(id: number) {
    ensure(this.db.get('SELECT 1 FROM rates WHERE id = ?', id), 'Esa tarifa no existe')
  }
}
