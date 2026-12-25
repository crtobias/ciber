import '@fontsource-variable/archivo/index.css'
import '@/shared/styles/base.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Clock } from '@/screens/clock/Clock'
import { Lock } from '@/screens/lock/Lock'
import { Setup } from '@/screens/setup/Setup'
import { windowLabel } from '@/shared/api/station'

const SCREENS: Record<string, () => React.ReactNode> = { setup: Setup, lock: Lock, clock: Clock }
const Screen = SCREENS[windowLabel()] ?? Lock

document.addEventListener('contextmenu', (event) => event.preventDefault())
createRoot(document.getElementById('root')!).render(<StrictMode><Screen /></StrictMode>)
