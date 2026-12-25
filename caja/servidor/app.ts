import { mkdirSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { getRequestListener } from '@hono/node-server'
import { Cyber } from './domain/cyber.ts'
import { cashierApi } from './http/cashier-api.ts'
import { StationGateway } from './stations/gateway.ts'
import { LinkCodes } from './stations/link-codes.ts'
import { backUpDaily } from './storage/backups.ts'
import { Database } from './storage/database.ts'

export type AppConfig = { dataDir: string; webRoot: string; cashierPort: number; stationPort: number }

const portOf = (server: Server) => {
  const address = server.address()
  return typeof address === 'object' && address ? address.port : 0
}

const listen = (server: Server, port: number, host: string) =>
  new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, resolve)
  })

const VIRTUAL_NETWORK = /^(bridge|vmenet|utun|docker|veth|br-|vEthernet|VirtualBox|VMware|llw|awdl)/i

const lanAddresses = () =>
  Object.entries(networkInterfaces())
    .filter(([name]) => !VIRTUAL_NETWORK.test(name))
    .flatMap(([, list]) => list ?? [])
    .filter((item) => item.family === 'IPv4' && !item.internal)
    .map((item) => item.address)

export async function startApp(config: AppConfig) {
  mkdirSync(config.dataDir, { recursive: true })
  const database = new Database(join(config.dataDir, 'ciber.sqlite'))
  const cyber = new Cyber(database)
  const codes = new LinkCodes()
  const gateway = new StationGateway(cyber, codes)

  const stationServer = createServer((_, response) => response.writeHead(404).end())
  await listen(stationServer, config.stationPort, '0.0.0.0')
  gateway.attach(stationServer)
  const stationPort = portOf(stationServer)

  const api = cashierApi({ cyber, gateway, codes, stationPort, addresses: lanAddresses, webRoot: config.webRoot })
  const cashierServer = createServer(getRequestListener(api.fetch))
  await listen(cashierServer, config.cashierPort, '127.0.0.1')

  const expiry = setInterval(() => {
    for (const stationId of cyber.closeExpiredPcSessions()) gateway.sync(stationId)
  }, 1_000)
  const backups = backUpDaily(database, config.dataDir)

  return {
    cashierPort: portOf(cashierServer),
    stationPort,
    addresses: lanAddresses(),
    stop: () => {
      clearInterval(expiry)
      clearInterval(backups)
      gateway.stop()
      stationServer.closeAllConnections()
      cashierServer.closeAllConnections()
      stationServer.close()
      cashierServer.close()
      database.close()
    },
  }
}
