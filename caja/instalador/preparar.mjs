import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const caja = join(import.meta.dirname, '..')
const paquete = join(caja, 'paquete')
const license = join(dirname(process.execPath), 'LICENSE')

mkdirSync(paquete, { recursive: true })
cpSync(join(caja, 'web/dist'), join(paquete, 'web/dist'), { recursive: true })
if (process.platform === 'win32') cpSync(process.execPath, join(paquete, 'node.exe'))
if (existsSync(license)) cpSync(license, join(paquete, 'LICENCIA-NODE.txt'))
