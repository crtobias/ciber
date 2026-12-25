import { spawn } from 'node:child_process'

const OPENERS: Partial<Record<NodeJS.Platform, [string, string[]]>> = {
  win32: ['cmd', ['/c', 'start', '']],
  darwin: ['open', []],
  linux: ['xdg-open', []],
}

export function openInBrowser(url: string) {
  const opener = OPENERS[process.platform]
  if (!opener) return
  const [command, args] = opener
  spawn(command, [...args, url], { stdio: 'ignore', detached: true }).on('error', () => undefined).unref()
}
