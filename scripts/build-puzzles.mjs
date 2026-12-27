// One-off: stream the Lichess puzzle DB (CC0), keep a small curated subset.
// Usage: node scripts/build-puzzles.mjs  -> writes public/puzzles.json
import https from 'node:https'
import zlib from 'node:zlib'
import readline from 'node:readline'
import fs from 'node:fs'

const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const MIN_RATING = 500
const MAX_RATING = 2000
const BUCKET = 100 // rating bucket width
const PER_BUCKET = 200 // -> 15 buckets * 200 = 3000 puzzles

const buckets = new Map()
let scanned = 0

function wanted(cols) {
  const rating = Number(cols[3])
  const rd = Number(cols[4])
  const pop = Number(cols[5])
  const plays = Number(cols[6])
  return (
    rating >= MIN_RATING && rating < MAX_RATING &&
    rd <= 90 && pop >= 85 && plays >= 300
  )
}

function done() {
  for (let r = MIN_RATING; r < MAX_RATING; r += BUCKET) {
    if ((buckets.get(r)?.length ?? 0) < PER_BUCKET) return false
  }
  return true
}

https.get(URL, (res) => {
  if (res.statusCode !== 200) {
    console.error('HTTP', res.statusCode)
    process.exit(1)
  }
  const rl = readline.createInterface({ input: res.pipe(zlib.createZstdDecompress()) })
  rl.on('line', (line) => {
    scanned++
    if (scanned === 1) return // header
    const cols = line.split(',')
    if (!wanted(cols)) return
    const rating = Number(cols[3])
    const key = Math.floor(rating / BUCKET) * BUCKET
    const list = buckets.get(key) ?? []
    if (list.length >= PER_BUCKET) return
    list.push({
      id: cols[0],
      fen: cols[1],
      moves: cols[2].split(' '),
      rating,
      themes: cols[7].split(' ').filter(Boolean),
    })
    buckets.set(key, list)
    if (done()) {
      rl.close()
      res.destroy()
    }
  })
  rl.on('close', () => {
    const all = [...buckets.values()].flat().sort((a, b) => a.rating - b.rating)
    fs.mkdirSync('public', { recursive: true })
    fs.writeFileSync('public/puzzles.json', JSON.stringify(all))
    console.log(`scanned ${scanned} lines, kept ${all.length} puzzles`)
    process.exit(0)
  })
}).on('error', (e) => {
  console.error(e)
  process.exit(1)
})
