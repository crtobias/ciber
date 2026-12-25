import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const [target] = process.argv.slice(2)
const api = 'http://localhost:4100/api'

const call = async (path, body = {}, method = 'POST') => {
  const response = await fetch(api + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!response.ok) throw new Error(`${path}: ${await response.text()}`)
  return response.json()
}

await call('/pin', { pin: '246810' }, 'PUT')
await call('/shift/open', { openingCents: 0 })
await call('/stations', { name: 'PC-01', kind: 'pc', rateId: 1 })
const { code } = await call('/stations/1/link-code')

const socket = new WebSocket('ws://127.0.0.1:4101')
let linked
socket.onopen = () => socket.send(JSON.stringify({ type: 'link', code }))
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data)
  if (message.type === 'linked') linked = message
  if (message.type !== 'state') return
  mkdirSync(dirname(target), { recursive: true })
  const { stationId, token } = linked
  writeFileSync(target, JSON.stringify({ server: '127.0.0.1:4101', stationId, token, stationName: message.stationName, pin: message.pin }))
  process.exit(0)
}
