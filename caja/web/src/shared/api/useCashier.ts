import { useCallback, useEffect, useRef, useState } from 'react'
import type { Snapshot } from '@server/types.ts'
import { cashier } from './cashier'

export type Run = (action: () => Promise<Snapshot>) => Promise<boolean>

const POLL = 1_000

export function useCashier() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [offline, setOffline] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const writes = useRef(0)

  useEffect(() => {
    let active = true
    let timer = 0
    const poll = async () => {
      const seen = writes.current
      try {
        const next = await cashier.state()
        if (active && seen === writes.current) setSnapshot(next)
        if (active) setOffline(null)
      } catch (reason) {
        if (active) setOffline((reason as Error).message)
      }
      if (active) timer = window.setTimeout(poll, POLL)
    }
    void poll()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [])

  const run = useCallback<Run>(async (action) => {
    writes.current += 1
    setBusy(true)
    setError(null)
    try {
      const next = await action()
      writes.current += 1
      setSnapshot(next)
      return true
    } catch (reason) {
      setError((reason as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }, [])

  return { snapshot, offline, error, busy, run, clearError: () => setError(null) }
}
