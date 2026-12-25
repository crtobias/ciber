import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useState } from 'react'

export type StationView = {
  phase: 'setup' | 'locked' | 'running'
  stationName: string
  online: boolean
  reason: 'free' | 'finished' | 'awaiting-payment' | 'rejected'
  mode: 'prepaid' | 'open' | null
  remainingSeconds: number | null
  elapsedSeconds: number
}

const query = new URLSearchParams(location.search)

const sample = (): StationView => ({
  phase: 'locked', stationName: query.get('name') ?? 'PC-07', online: !query.has('offline'),
  reason: (query.get('reason') as StationView['reason']) ?? 'free', mode: query.has('open') ? 'open' : 'prepaid',
  remainingSeconds: query.has('open') ? null : Number(query.get('left') ?? 2700), elapsedSeconds: 1200,
})

export const windowLabel = () => (isTauri() ? getCurrentWindow().label : (query.get('view') ?? 'lock'))

const send = (command: string, args: object) => (isTauri() ? invoke<void>(command, { ...args }) : Promise.reject('Solo anda en la app'))

export const station = {
  link: (address: string, code: string) => send('link', { address, code }),
  quit: (pin: string) => send('quit', { pin }),
  unlink: (pin: string) => send('unlink', { pin }),
  shrinkClock: (small: boolean) => send('shrink_clock', { small }),
}

export function useStation() {
  const [view, setView] = useState<StationView | null>(isTauri() ? null : sample)
  useEffect(() => {
    if (!isTauri()) return
    const stop = listen<StationView>('station', (event) => setView(event.payload))
    void stop.then(() => invoke<StationView>('station')).then(setView, () => undefined)
    return () => void stop.then((unlisten) => unlisten())
  }, [])
  return view
}
