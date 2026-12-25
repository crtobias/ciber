import type { Server } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import { z } from 'zod'
import type { Cyber } from '../domain/cyber.ts'
import type { LinkCodes } from './link-codes.ts'

const RESYNC = 5_000
const GREETING_LIMIT = 10_000
const MAX_MESSAGE = 4_096

const Greeting = z.discriminatedUnion('type', [
  z.object({ type: z.literal('link'), code: z.string().max(12) }),
  z.object({ type: z.literal('enter'), stationId: z.number().int(), token: z.string().max(128) }),
])

type Connection = { socket: WebSocket; alive: boolean }

const parse = (raw: string) => {
  try {
    return Greeting.safeParse(JSON.parse(raw)).data ?? null
  } catch {
    return null
  }
}

export class StationGateway {
  private readonly connections = new Map<number, Connection>()
  private readonly cyber: Cyber
  private readonly codes: LinkCodes
  private timer: NodeJS.Timeout | null = null

  constructor(cyber: Cyber, codes: LinkCodes) {
    this.cyber = cyber
    this.codes = codes
  }

  attach(server: Server) {
    const sockets = new WebSocketServer({ server, maxPayload: MAX_MESSAGE })
    sockets.on('connection', (socket) => this.greet(socket))
    this.timer = setInterval(() => this.checkConnections(), RESYNC)
  }

  isOnline = (stationId: number) => this.connections.has(stationId)

  sync(stationId: number) {
    const connection = this.connections.get(stationId)
    if (connection) this.sendState(connection.socket, stationId)
  }

  syncAll() {
    for (const id of this.connections.keys()) this.sync(id)
  }

  release(stationId: number) {
    const connection = this.connections.get(stationId)
    if (!connection) return
    this.send(connection.socket, { type: 'unlinked' })
    connection.socket.close()
    this.connections.delete(stationId)
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    for (const { socket } of this.connections.values()) socket.terminate()
  }

  private greet(socket: WebSocket) {
    const deadline = setTimeout(() => socket.terminate(), GREETING_LIMIT)
    socket.on('error', () => socket.terminate())
    socket.once('message', (raw) => {
      clearTimeout(deadline)
      const greeting = parse(raw.toString())
      if (!greeting) return socket.terminate()
      if (greeting.type === 'link') return this.link(socket, greeting.code)
      if (!this.cyber.recognizes(greeting.stationId, greeting.token)) return this.reject(socket, 'unknown-station')
      this.accept(socket, greeting.stationId)
    })
    socket.once('close', () => clearTimeout(deadline))
  }

  private link(socket: WebSocket, code: string) {
    const stationId = this.codes.redeem(code)
    if (stationId === null) return this.reject(socket, 'bad-code')
    this.connections.get(stationId)?.socket.terminate()
    const token = this.cyber.linkStation(stationId)
    this.send(socket, { type: 'linked', stationId, token })
    this.accept(socket, stationId)
  }

  private accept(socket: WebSocket, stationId: number) {
    const previous = this.connections.get(stationId)
    const connection = { socket, alive: true }
    this.connections.set(stationId, connection)
    previous?.socket.terminate()
    socket.on('pong', () => { connection.alive = true })
    socket.on('close', () => {
      if (this.connections.get(stationId) === connection) this.connections.delete(stationId)
    })
    this.sendState(socket, stationId)
  }

  private reject(socket: WebSocket, reason: string) {
    this.send(socket, { type: 'rejected', reason })
    socket.close()
  }

  private checkConnections() {
    for (const [id, connection] of this.connections) {
      if (!connection.alive) {
        connection.socket.terminate()
        this.connections.delete(id)
        continue
      }
      connection.alive = false
      connection.socket.ping()
      this.sendState(connection.socket, id)
    }
  }

  private sendState(socket: WebSocket, stationId: number) {
    const { name, session } = this.cyber.stationState(stationId)
    this.send(socket, {
      type: 'state',
      stationName: name,
      unlocked: session?.phase === 'running',
      mode: session?.mode ?? null,
      remainingMs: session?.remainingMs ?? null,
      elapsedMs: session?.elapsedMs ?? 0,
      awaitingPayment: session?.phase === 'awaiting-payment',
      pin: this.cyber.pinLock(),
    })
  }

  private send(socket: WebSocket, message: object) {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message))
  }
}
