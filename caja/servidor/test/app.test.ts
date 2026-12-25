import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { WebSocket } from 'ws'
import { startApp } from '../app.ts'
import type { Snapshot } from '../domain/types.ts'

type Message = Record<string, unknown> & { type: string }

const dataDir = mkdtempSync(join(tmpdir(), 'ciber-'))
let app: Awaited<ReturnType<typeof startApp>>

before(async () => {
  app = await startApp({ dataDir, webRoot: dataDir, cashierPort: 0, stationPort: 0 })
})
after(() => {
  app.stop()
  rmSync(dataDir, { recursive: true })
})

const call = async (path: string, body: object = {}, httpMethod = 'POST') => {
  const response = await fetch(`http://127.0.0.1:${app.cashierPort}${path}`, {
    method: httpMethod, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  return { status: response.status, body: (await response.json()) as Snapshot & { error: string; code: string } }
}

const connect = (greeting: object) => {
  const socket = new WebSocket(`ws://127.0.0.1:${app.stationPort}`)
  const inbox: Message[] = []
  const waiting: ((message: Message) => void)[] = []
  socket.on('open', () => socket.send(JSON.stringify(greeting)))
  socket.on('message', (raw) => {
    const message = JSON.parse(raw.toString()) as Message
    const resolve = waiting.shift()
    if (resolve) resolve(message)
    else inbox.push(message)
  })
  const next = () => new Promise<Message>((resolve) => {
    const message = inbox.shift()
    if (message) resolve(message)
    else waiting.push(resolve)
  })
  return { socket, next }
}

test('recorrido completo: vincular, abrir, bloquear y desvincular', async () => {
  await call('/api/shift/open', { openingCents: 0 })
  const created = await call('/api/stations', { name: 'PC-01', kind: 'pc', rateId: 1 })
  const id = created.body.stations[0]!.id

  assert.equal((await call(`/api/stations/${id}/link-code`)).status, 409)
  await call('/api/pin', { pin: '246810' }, 'PUT')
  const { code } = (await call(`/api/stations/${id}/link-code`)).body

  const wrong = connect({ type: 'link', code: 'nada' })
  assert.deepEqual(await wrong.next(), { type: 'rejected', reason: 'bad-code' })

  const client = connect({ type: 'link', code })
  const linked = await client.next()
  assert.equal(linked.type, 'linked')
  assert.equal((await client.next()).unlocked, false)

  const opened = await call(`/api/stations/${id}/open`)
  const running = await client.next()
  assert.equal(running.unlocked, true)
  assert.equal(running.mode, 'open')
  assert.equal(opened.body.stations[0]!.online, true)

  await call(`/api/sessions/${opened.body.stations[0]!.session!.id}/stop`)
  const stopped = await client.next()
  assert.equal(stopped.unlocked, false)
  assert.equal(stopped.awaitingPayment, true)

  client.socket.close()
  const again = connect({ type: 'enter', stationId: id, token: linked.token })
  assert.equal((await again.next()).type, 'state')
  const intruder = connect({ type: 'enter', stationId: id, token: 'falsa' })
  assert.equal((await intruder.next()).type, 'rejected')

  await call(`/api/stations/${id}/unlink`)
  assert.equal((await again.next()).type, 'unlinked')
})

test('la caja rechaza otros orígenes, otros hosts y datos malos', async () => {
  const foreign = await fetch(`http://127.0.0.1:${app.cashierPort}/api/shift/open`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://malo.com' }, body: '{}',
  })
  assert.equal(foreign.status, 403)
  const status = await new Promise((resolve) => {
    request({ port: app.cashierPort, host: '127.0.0.1', path: '/api/state', headers: { host: 'malo.com' } }, (r) => { r.resume(); resolve(r.statusCode) }).end()
  })
  assert.equal(status, 403)
  assert.equal((await call('/api/stations', { name: '', kind: 'pc', rateId: 1 })).status, 400)
})

test('la caja no responde por el puerto de las PCs', async () => {
  const response = await fetch(`http://127.0.0.1:${app.stationPort}/api/state`)
  assert.equal(response.status, 404)
})

test('abrir la caja dos veces avisa que el puerto está ocupado', async () => {
  const second = startApp({ dataDir, webRoot: dataDir, cashierPort: 0, stationPort: app.stationPort })
  await assert.rejects(second, { code: 'EADDRINUSE' })
})
