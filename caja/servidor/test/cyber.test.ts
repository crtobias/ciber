import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { billedMinutes, prepaidCents, usageCents } from '../domain/billing.ts'
import { Cyber } from '../domain/cyber.ts'
import { LinkCodes } from '../stations/link-codes.ts'
import { Database } from '../storage/database.ts'

const MINUTE = 60_000
let now = 0
let cyber: Cyber
let pc: number
let otherPc: number
let ps5: number

const station = (id: number) => cyber.snapshot(() => true).stations.find((item) => item.id === id)!
const shift = () => cyber.snapshot(() => true).shift!

beforeEach(() => {
  now = 1_800_000_000_000
  cyber = new Cyber(new Database(':memory:'), () => now)
  pc = cyber.addStation('PC-01', 'pc', 1)
  otherPc = cyber.addStation('PC-02', 'pc', 1)
  ps5 = cyber.addStation('PS5-1', 'console', 2)
  cyber.openShift(1_000_000)
})

test('el tiempo libre se redondea para arriba por fracción', () => {
  assert.equal(billedMinutes(0, 15), 15)
  assert.equal(billedMinutes(15 * MINUTE, 15), 15)
  assert.equal(billedMinutes(15 * MINUTE + 1, 15), 30)
  assert.equal(usageCents({ centsPerHour: 150_000, blockMinutes: 15 }, 61 * MINUTE), 187_500)
})

test('el prepago redondea al peso', () => {
  assert.equal(prepaidCents(100_000, 10), 16_700)
})

test('una sesión prepaga cobra al abrir y se cierra sola al vencer', () => {
  cyber.startPrepaid(pc, 60, 'cash')
  assert.equal(station(pc).session?.remainingMs, 60 * MINUTE)
  assert.equal(shift().cashCents, 150_000)
  now += 60 * MINUTE - 1
  assert.deepEqual(cyber.closeExpiredPcSessions(), [])
  now += 1
  assert.deepEqual(cyber.closeExpiredPcSessions(), [pc])
  assert.equal(station(pc).session, null)
})

test('la consola vencida queda avisando hasta que el cajero la libera', () => {
  cyber.startPrepaid(ps5, 30, 'cash')
  now += 31 * MINUTE
  assert.deepEqual(cyber.closeExpiredPcSessions(), [])
  assert.equal(station(ps5).session?.phase, 'expired')
  cyber.finishPrepaid(station(ps5).session!.id)
  assert.equal(station(ps5).session, null)
})

test('la sesión libre se frena, no sigue sumando y se cobra', () => {
  const id = cyber.startOpen(pc)
  now += 40 * MINUTE
  assert.throws(() => cyber.payOpen(id, 'cash'), /frená/)
  cyber.stopOpen(id)
  now += 60 * MINUTE
  assert.equal(station(pc).session?.phase, 'awaiting-payment')
  assert.equal(station(pc).session?.totalCents, 112_500)
  cyber.payOpen(id, 'transfer')
  assert.equal(station(pc).session, null)
  assert.equal(shift().transferCents, 112_500)
  assert.equal(shift().expectedCashCents, 1_000_000)
})

test('no hay dos sesiones en el mismo puesto y no queda cobro si falla', () => {
  cyber.startOpen(pc)
  assert.throws(() => cyber.startPrepaid(pc, 60, 'cash'), /ocupado/)
  assert.equal(shift().payments.length, 0)
})

test('cambiar la tarifa no toca la sesión abierta', () => {
  const id = cyber.startOpen(pc)
  cyber.updateRate(1, { name: 'PC', centsPerHour: 900_000, blockMinutes: 60 })
  now += 15 * MINUTE
  cyber.stopOpen(id)
  assert.equal(station(pc).session?.totalCents, 37_500)
})

test('sumar tiempo a una consola vencida cuenta desde ahora', () => {
  const id = cyber.startPrepaid(ps5, 30, 'cash')
  now += 50 * MINUTE
  cyber.extend(id, 30, 'cash')
  assert.equal(station(ps5).session?.remainingMs, 30 * MINUTE)
  assert.equal(shift().cashCents, 200_000)
})

test('pasar de puesto conserva el tiempo y respeta el tipo', () => {
  const id = cyber.startPrepaid(pc, 60, 'cash')
  now += 10 * MINUTE
  cyber.move(id, otherPc)
  assert.equal(station(pc).session, null)
  assert.equal(station(otherPc).session?.remainingMs, 50 * MINUTE)
  assert.throws(() => cyber.move(id, ps5), /mismo tipo/)
})

test('un cobro se anula una sola vez y con otro movimiento', () => {
  cyber.startPrepaid(pc, 60, 'cash')
  const payment = shift().payments[0]!
  cyber.voidPayment(payment.id)
  assert.equal(shift().payments.length, 2)
  assert.equal(shift().cashCents, 0)
  assert.throws(() => cyber.voidPayment(payment.id), /ya está anulado/)
  assert.throws(() => cyber.voidPayment(shift().payments[0]!.id), /no se puede anular/)
})

test('el cierre guarda lo esperado y lo contado', () => {
  cyber.startPrepaid(pc, 60, 'cash')
  cyber.closeShift(1_100_000)
  const { shift: open, closedShifts } = cyber.snapshot(() => true)
  assert.equal(open, null)
  assert.equal(closedShifts[0]?.expectedCashCents, 1_150_000)
  assert.equal(closedShifts[0]?.countedCents, 1_100_000)
  assert.throws(() => cyber.startOpen(otherPc), /Abrí la caja/)
})

test('solo entra la PC con su clave', () => {
  const token = cyber.linkStation(pc)
  assert.equal(cyber.recognizes(pc, token), true)
  assert.equal(cyber.recognizes(pc, 'otra'), false)
  assert.equal(cyber.recognizes(otherPc, token), false)
  cyber.unlinkStation(pc)
  assert.equal(cyber.recognizes(pc, token), false)
})

test('el código de vínculo sirve una vez, vence y se quema a los 5 errores', () => {
  const codes = new LinkCodes(() => now)
  const first = codes.issue(pc).code
  assert.equal(codes.redeem(first), pc)
  assert.equal(codes.redeem(first), null)
  const late = codes.issue(pc).code
  now += 11 * MINUTE
  assert.equal(codes.redeem(late), null)
  const guessed = codes.issue(pc).code
  for (let i = 0; i < 5; i += 1) codes.redeem('xxxxxx')
  assert.equal(codes.redeem(guessed), null)
})
