import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = resolve(rootDir, 'node_modules/stockfish/bin')
const destDir = resolve(rootDir, 'public/stockfish')

const files = [
  'stockfish-19-lite-single.js',
  'stockfish-19-lite-single.wasm',
]

mkdirSync(destDir, { recursive: true })

for (const file of files) {
  copyFileSync(resolve(srcDir, file), resolve(destDir, file))
}
