// Smoke check del deploy: recorre lo que sale en dist/ y dice PASS o FAIL por chequeo.
// Solo módulos de Node. Se corre después de `npm run build`.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(frontend, 'dist')
const read = path => (existsSync(path) ? readFileSync(path, 'utf8') : '')

let failed = 0
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`)
  if (!ok) failed++
}

for (const file of ['index.html', 'mural-mesa24.html', 'decision-log.html', 'presentacion_urbis.mp4']) {
  check(`dist/${file} existe`, existsSync(join(dist, file)))
}

check('lienzo con el título «Lienzo Mesa 24»', read(join(dist, 'mural-mesa24.html')).includes('<title>Lienzo Mesa 24'))

const entriesMatch = read(join(dist, 'decision-log.html')).match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/)
let entries = 0
try { entries = JSON.parse(entriesMatch?.[1] ?? '').length } catch { entries = -1 }
const rows = read(join(frontend, '..', 'harness', 'decision-log.md')).split('\n').filter(line => /^\| \d/.test(line)).length
check(`decision log: ${entries} entradas en el HTML = ${rows} filas en el .md`, rows > 0 && entries === rows)

const assets = join(dist, 'assets')
const bundle = existsSync(assets)
  ? readdirSync(assets).filter(file => file.endsWith('.js')).map(file => read(join(assets, file))).join('')
  : ''
check('header enlaza a /mural-mesa24.html y /decision-log.html', bundle.includes('/mural-mesa24.html') && bundle.includes('/decision-log.html'))

console.log(failed ? `${failed} chequeo(s) en FAIL` : 'Todos los chequeos en PASS')
process.exitCode = failed ? 1 : 0
