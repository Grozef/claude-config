// Usage : node check.mjs <croquis.svg> <apercu.png>
// Contrôle palette, crédit, annotations, textes hors cadre ou superposés, puis rend le PNG.
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { PALETTE, CREDIT, chrome } from './assets/lib.mjs'

const [src, png] = process.argv.slice(2)
if (!src || !png) { console.error('Usage : node check.mjs <croquis.svg> <apercu.png>'); process.exit(2) }
if (!/\.svg$/i.test(src) || !/\.png$/i.test(png)) { console.error('Attendu : un .svg puis un .png (la sortie est écrasée)'); process.exit(2) }

const svg = readFileSync(src, 'utf8')
const errors = []
// Couleurs cherchées hors des textes : une annotation peut citer « fill: red ».
const trace = svg.replace(/(<text\b[^>]*>)[^<]*/g, '$1').replace(/aria-label="[^"]*"/, '')
for (const c of new Set(trace.match(/#[0-9a-f]{3,8}\b(?=["'; }])/gi) ?? []))
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c) && !PALETTE.includes(c.toLowerCase())) errors.push(`couleur hors palette : ${c}`)
for (const [, c] of trace.matchAll(/\b(?:fill|stroke)\s*[=:]\s*["']?\s*([a-z]+)/gi))
  if (c !== 'none') errors.push(`couleur nommée : ${c} (utiliser les codes de la palette)`)
if (!svg.includes('viewBox="0 0 1600 900"')) errors.push('viewBox différent de 0 0 1600 900')
if (!svg.includes(CREDIT)) errors.push('crédit à Ian absent du SVG')

const dir = mkdtempSync(join(tmpdir(), 'croquis-'))
const run = (...args) => execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
  `--user-data-dir=${join(dir, 'profil')}`, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 })
try {
  // Mesure dans le navigateur : seule la police réelle donne la largeur des textes.
  const page = join(dir, 'mesure.html')
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{width:1600px;height:900px;display:block}</style>${svg}
<script type="text/plain" id="source">${encodeURIComponent(svg)}</script>
<script>const r=[...document.querySelectorAll('svg text')].map(t=>{const b=t.getBoundingClientRect();return{t:t.textContent.trim(),x:b.left,y:b.top,r:b.right,b:b.bottom}})
const s=document.createElement('pre');s.id='mesures';s.textContent=encodeURIComponent(JSON.stringify({r,valide:!new DOMParser().parseFromString(decodeURIComponent(document.getElementById('source').textContent),'image/svg+xml').querySelector('parsererror')}));document.body.append(s)</script>`)
  const found = run('--dump-dom', pathToFileURL(page).href).match(/<pre id="mesures">([^<]*)</)
  if (!found) throw new Error('mesure des textes impossible (SVG mal formé ?)')
  const { r: texts, valide } = JSON.parse(decodeURIComponent(found[1]))
  if (!valide) errors.push('XML invalide : & ou < non échappé, guillemet dans un attribut')
  if (texts.length < 3 || texts.length > 8) errors.push(`${texts.length} annotations (attendu : 3 à 8)`)
  texts.forEach((a, i) => {
    if (a.x < 40 || a.y < 40 || a.r > 1560 || a.b > 860) errors.push(`texte trop près du bord : « ${a.t} »`)
    for (const b of texts.slice(i + 1))
      if (a.x < b.r && b.x < a.r && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 0.5 * Math.min(a.b - a.y, b.b - b.y)) errors.push(`textes superposés : « ${a.t} » et « ${b.t} »`)
  })
  const out = resolve(png)
  rmSync(out, { force: true })
  run('--window-size=1600,900', `--screenshot=${out}`, pathToFileURL(resolve(src)).href)
  if (!existsSync(out)) throw new Error('aperçu PNG non produit (dossier de sortie inexistant ?)')
  console.log(`Aperçu : ${out}`)
} catch (e) { errors.push(e.message) } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }

if (errors.length) { console.error(errors.map(e => `[x] ${e}`).join('\n')); process.exit(1) }
console.log('[OK] contrôles automatiques passés, reste à LIRE le PNG')
