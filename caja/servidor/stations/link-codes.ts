import { randomInt } from 'node:crypto'

const LIFETIME = 10 * 60_000
const MAX_FAILURES = 5

type Pending = { stationId: number; code: string; expiresAt: number }

export class LinkCodes {
  private pending: Pending | null = null
  private failures = 0
  private readonly clock: () => number

  constructor(clock: () => number = Date.now) {
    this.clock = clock
  }

  issue(stationId: number) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    this.pending = { stationId, code, expiresAt: this.clock() + LIFETIME }
    this.failures = 0
    return { code, expiresAt: this.pending.expiresAt }
  }

  redeem(code: string): number | null {
    const pending = this.pending
    if (!pending || pending.expiresAt < this.clock()) return null
    if (pending.code !== code) {
      this.failures += 1
      if (this.failures >= MAX_FAILURES) this.pending = null
      return null
    }
    this.pending = null
    return pending.stationId
  }
}
