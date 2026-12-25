import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Database } from './database.ts'

const KEEP = 14
const HOUR = 3_600_000

export function backUpToday(database: Database, dataDir: string, now = new Date()) {
  const folder = join(dataDir, 'copias')
  mkdirSync(folder, { recursive: true })
  const target = join(folder, `ciber-${now.toLocaleDateString('sv-SE')}.sqlite`)
  if (!existsSync(target)) database.copyTo(target)
  const copies = readdirSync(folder).filter((name) => /^ciber-[\d-]+\.sqlite$/.test(name)).sort()
  for (const old of copies.slice(0, -KEEP)) rmSync(join(folder, old))
}

export function backUpDaily(database: Database, dataDir: string) {
  const attempt = () => {
    try {
      backUpToday(database, dataDir)
    } catch (error) {
      console.error('No se pudo hacer la copia de la base', error)
    }
  }
  attempt()
  return setInterval(attempt, HOUR)
}
