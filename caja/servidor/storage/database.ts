import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS rates (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, cents_per_hour INTEGER NOT NULL, block_minutes INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS stations (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('pc','console')),
  rate_id INTEGER NOT NULL REFERENCES rates(id), token_hash TEXT, active INTEGER NOT NULL DEFAULT 1
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS station_name ON stations(name) WHERE active = 1;
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY, station_id INTEGER NOT NULL REFERENCES stations(id),
  mode TEXT NOT NULL CHECK (mode IN ('prepaid','open')),
  cents_per_hour INTEGER NOT NULL, block_minutes INTEGER NOT NULL,
  started_at INTEGER NOT NULL, ends_at INTEGER, stopped_at INTEGER, closed_at INTEGER,
  paid_minutes INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS one_session_per_station ON sessions(station_id) WHERE closed_at IS NULL;
CREATE TABLE IF NOT EXISTS shifts (
  id INTEGER PRIMARY KEY, opened_at INTEGER NOT NULL, opening_cents INTEGER NOT NULL,
  closed_at INTEGER, expected_cents INTEGER, counted_cents INTEGER
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS one_open_shift ON shifts((1)) WHERE closed_at IS NULL;
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, shift_id INTEGER NOT NULL REFERENCES shifts(id),
  session_id INTEGER REFERENCES sessions(id), cents INTEGER NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('cash','transfer')), concept TEXT NOT NULL, at INTEGER NOT NULL,
  voids_id INTEGER UNIQUE REFERENCES payments(id)
) STRICT;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
`

const EXAMPLE_RATES = [
  ['PC', 150_000, 15],
  ['Consola', 200_000, 15],
] as const

export type Row = Record<string, number | string | null>

export class Database {
  private readonly sqlite: DatabaseSync

  constructor(path: string) {
    this.sqlite = new DatabaseSync(path)
    this.sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;')
    this.sqlite.exec(SCHEMA)
    this.seedRates()
  }

  all(sql: string, ...params: SQLInputValue[]) {
    return this.sqlite.prepare(sql).all(...params) as Row[]
  }

  get(sql: string, ...params: SQLInputValue[]) {
    return this.sqlite.prepare(sql).get(...params) as Row | undefined
  }

  run(sql: string, ...params: SQLInputValue[]) {
    const result = this.sqlite.prepare(sql).run(...params)
    return { id: Number(result.lastInsertRowid), changes: Number(result.changes) }
  }

  transaction<T>(work: () => T): T {
    this.sqlite.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      this.sqlite.exec('COMMIT')
      return result
    } catch (error) {
      this.sqlite.exec('ROLLBACK')
      throw error
    }
  }

  copyTo(path: string) {
    this.sqlite.prepare('VACUUM INTO ?').run(path)
  }

  close() {
    this.sqlite.close()
  }

  private seedRates() {
    if (this.get('SELECT 1 FROM rates LIMIT 1')) return
    for (const rate of EXAMPLE_RATES) {
      this.run('INSERT INTO rates (name, cents_per_hour, block_minutes) VALUES (?, ?, ?)', ...rate)
    }
  }
}
