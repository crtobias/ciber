import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const TARGET = 'x86_64-pc-windows-gnu'
const root = import.meta.dirname
const bundle = join(root, 'target', TARGET, 'release/bundle/nsis')
const output = join(root, '../instaladores')

execFileSync('npx', ['tauri', 'build', '--target', TARGET], { cwd: root, stdio: 'inherit', env: { ...process.env, LC_ALL: 'en_US.UTF-8' } })
mkdirSync(output, { recursive: true })
for (const file of readdirSync(bundle).filter((name) => name.endsWith('.exe'))) {
  cpSync(join(bundle, file), join(output, file))
  console.log(join(output, file))
}
