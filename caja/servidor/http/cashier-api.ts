import { Hono } from 'hono'
import { serveStatic } from '@hono/node-server/serve-static'
import { z } from 'zod'
import type { Cyber } from '../domain/cyber.ts'
import { RuleError } from '../domain/errors.ts'
import type { StationGateway } from '../stations/gateway.ts'
import type { LinkCodes } from '../stations/link-codes.ts'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const MAX_CENTS = 100_000_000_00

const id = z.coerce.number().int().positive()
const cents = z.number().int().min(0).max(MAX_CENTS)
const minutes = z.number().int().min(1).max(24 * 60)
const method = z.enum(['cash', 'transfer'])
const name = z.string().trim().min(1).max(24)
const RateBody = z.object({ name, centsPerHour: cents.min(100), blockMinutes: z.number().int().min(1).max(60) })

const hostnameOf = (value: string) => {
  try {
    return new URL(value).hostname
  } catch {
    return ''
  }
}

export type CashierOptions = {
  cyber: Cyber
  gateway: StationGateway
  codes: LinkCodes
  addresses: () => string[]
  stationPort: number
  webRoot: string
}

export function cashierApi({ cyber, gateway, codes, addresses, stationPort, webRoot }: CashierOptions) {
  const app = new Hono()

  app.use(async (c, next) => {
    const host = hostnameOf(`http://${c.req.header('host') ?? ''}`)
    if (!LOCAL_HOSTS.has(host)) return c.json({ error: 'La caja solo se abre desde esta computadora' }, 403)
    if (c.req.method !== 'GET') {
      const origin = c.req.header('origin')
      if (origin && !LOCAL_HOSTS.has(hostnameOf(origin))) return c.json({ error: 'Origen no permitido' }, 403)
      if (!c.req.header('content-type')?.startsWith('application/json')) return c.json({ error: 'Formato no permitido' }, 415)
    }
    await next()
  })

  app.onError((error, c) => {
    if (error instanceof RuleError) return c.json({ error: error.message }, 409)
    if (error instanceof z.ZodError || error instanceof SyntaxError) return c.json({ error: 'Revisá los datos: hay algo incompleto o fuera de rango' }, 400)
    console.error(error)
    return c.json({ error: 'Algo falló en la caja. Probá de nuevo.' }, 500)
  })

  const changed = () => {
    gateway.syncAll()
    return cyber.snapshot(gateway.isOnline)
  }

  app.get('/api/state', (c) => c.json(cyber.snapshot(gateway.isOnline)))

  app.post('/api/shift/open', async (c) => {
    cyber.openShift(z.object({ openingCents: cents }).parse(await c.req.json()).openingCents)
    return c.json(changed())
  })
  app.post('/api/shift/close', async (c) => {
    cyber.closeShift(z.object({ countedCents: cents }).parse(await c.req.json()).countedCents)
    return c.json(changed())
  })
  app.post('/api/payments/:id/void', (c) => {
    cyber.voidPayment(id.parse(c.req.param('id')))
    return c.json(changed())
  })

  app.post('/api/stations/:id/prepaid', async (c) => {
    const body = z.object({ minutes, method }).parse(await c.req.json())
    cyber.startPrepaid(id.parse(c.req.param('id')), body.minutes, body.method)
    return c.json(changed())
  })
  app.post('/api/stations/:id/open', (c) => {
    cyber.startOpen(id.parse(c.req.param('id')))
    return c.json(changed())
  })

  app.post('/api/sessions/:id/extend', async (c) => {
    const body = z.object({ minutes, method }).parse(await c.req.json())
    cyber.extend(id.parse(c.req.param('id')), body.minutes, body.method)
    return c.json(changed())
  })
  app.post('/api/sessions/:id/move', async (c) => {
    cyber.move(id.parse(c.req.param('id')), z.object({ stationId: id }).parse(await c.req.json()).stationId)
    return c.json(changed())
  })
  app.post('/api/sessions/:id/finish', (c) => {
    cyber.finishPrepaid(id.parse(c.req.param('id')))
    return c.json(changed())
  })
  app.post('/api/sessions/:id/stop', (c) => {
    cyber.stopOpen(id.parse(c.req.param('id')))
    return c.json(changed())
  })
  app.post('/api/sessions/:id/resume', (c) => {
    cyber.resumeOpen(id.parse(c.req.param('id')))
    return c.json(changed())
  })
  app.post('/api/sessions/:id/pay', async (c) => {
    cyber.payOpen(id.parse(c.req.param('id')), z.object({ method }).parse(await c.req.json()).method)
    return c.json(changed())
  })

  app.post('/api/stations', async (c) => {
    const body = z.object({ name, kind: z.enum(['pc', 'console']), rateId: id }).parse(await c.req.json())
    cyber.addStation(body.name, body.kind, body.rateId)
    return c.json(changed())
  })
  app.put('/api/stations/:id', async (c) => {
    const body = z.object({ name, rateId: id }).parse(await c.req.json())
    cyber.updateStation(id.parse(c.req.param('id')), body.name, body.rateId)
    return c.json(changed())
  })
  app.delete('/api/stations/:id', (c) => {
    const stationId = id.parse(c.req.param('id'))
    cyber.removeStation(stationId)
    gateway.release(stationId)
    return c.json(changed())
  })
  app.post('/api/stations/:id/link-code', (c) => {
    if (!cyber.pinLock()) throw new RuleError('Primero elegí el PIN de administrador')
    const stationId = id.parse(c.req.param('id'))
    if (cyber.stationState(stationId).kind !== 'pc') throw new RuleError('Las consolas no se vinculan')
    return c.json({ ...codes.issue(stationId), addresses: addresses().map((ip) => `${ip}:${stationPort}`) })
  })
  app.post('/api/stations/:id/unlink', (c) => {
    const stationId = id.parse(c.req.param('id'))
    cyber.unlinkStation(stationId)
    gateway.release(stationId)
    return c.json(changed())
  })

  app.post('/api/rates', async (c) => {
    cyber.addRate(RateBody.parse(await c.req.json()))
    return c.json(changed())
  })
  app.put('/api/rates/:id', async (c) => {
    cyber.updateRate(id.parse(c.req.param('id')), RateBody.parse(await c.req.json()))
    return c.json(changed())
  })
  app.put('/api/pin', async (c) => {
    cyber.setPin(z.object({ pin: z.string().regex(/^\d{6,12}$/) }).parse(await c.req.json()).pin)
    return c.json(changed())
  })

  app.use('*', serveStatic({ root: webRoot }))
  return app
}
