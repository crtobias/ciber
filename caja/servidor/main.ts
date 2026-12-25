import { resolve } from 'node:path'
import { startApp } from './app.ts'
import { openInBrowser } from './browser.ts'

const cashierPort = Number(process.env.CASHIER_PORT ?? 4100)
const opensBrowser = process.env.OPEN_BROWSER === '1'
const url = `http://localhost:${cashierPort}`

const isPortTaken = (error: unknown) => (error as NodeJS.ErrnoException).code === 'EADDRINUSE'

async function start() {
  try {
    return await startApp({
      dataDir: process.env.DATA_DIR ?? resolve(import.meta.dirname, '../datos'),
      webRoot: resolve(import.meta.dirname, '../web/dist'),
      cashierPort,
      stationPort: Number(process.env.STATION_PORT ?? 4101),
    })
  } catch (error) {
    if (!isPortTaken(error)) throw error
    console.log('La caja ya estaba abierta.')
    if (opensBrowser) openInBrowser(url)
    return process.exit(0)
  }
}

const app = await start()

console.log(`Caja:     ${url}`)
console.log(`Para PCs: ${app.addresses.map((ip) => `${ip}:${app.stationPort}`).join('  ·  ') || 'sin red'}`)
if (opensBrowser) {
  console.log('\nLa caja está andando. No cierres esta ventana: podés minimizarla.')
  openInBrowser(url)
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    app.stop()
    process.exit(0)
  })
}
