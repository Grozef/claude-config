// Outils de dessin des croquis. Une scène = un script qui importe ce fichier (voir exemples/).
// Personnage 小黑 (Xiaohei) et style : Ian, https://github.com/helloianneo/ian-xiaohei-illustrations (MIT, voir LICENSE).
import { writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

export const K = '#111111', O = '#f07a1a', R = '#e03131', B = '#1c7ed6', W = '#ffffff'
export const PALETTE = [K, O, R, B, W]
export const CREDIT = 'github.com/helloianneo/ian-xiaohei-illustrations'

// Textes et alt échappés : « a && b » ou « run <id> » s'écrivent tels quels.
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// p tracé, e ellipse, t texte, g groupe (1er argument : transform), fl flèche (tracé, pointe x y, angle en degrés).
// Options : f remplissage, s trait, w épaisseur, d pointillés, z taille, a ancrage, r rotation du texte.
// Les tracés s'écrivent avec des M absolus : l'encrage découpe à chaque M.
export const p = (d, o = {}) => `<path d="${d}" fill="${o.f ?? 'none'}" stroke="${o.s ?? K}" stroke-width="${o.w ?? 3.2}"${o.d ? ` stroke-dasharray="${o.d}"` : ''}/>`
export const e = (x, y, rx, ry, o = {}) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${o.f ?? W}" stroke="${o.s ?? K}" stroke-width="${o.w ?? 3.2}"/>`
export const t = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.z ?? 38}" fill="${o.f ?? K}" text-anchor="${o.a ?? 'middle'}"${o.r ? ` transform="rotate(${o.r} ${x} ${y})"` : ''}>${xml(s)}</text>`
export const g = (tr, ...k) => `<g transform="${tr}">${k.join('')}</g>`
// Flèche au feutre : tracé + deux traits de pointe orientés par l'angle a (degrés)
export const fl = (d, x, y, a, o = {}) => { const h = (s) => { const r = (a + s) * Math.PI / 180; return `M${x} ${y} L${(x - 20 * Math.cos(r)).toFixed(1)} ${(y - 20 * Math.sin(r)).toFixed(1)}` }; return p(d, { w: 3.4, s: O, ...o }) + p(h(28) + ' ' + h(-28), { w: 3.4, s: O, ...o, d: undefined }) }

// Xiaohei : (x, y) = sol entre les pieds, look 1 droite / -1 gauche, lean inclinaison en degrés. Corps de x - 76 à x + 76,
// de y - 275 à y - 55, yeux vers y - 214. Les bras se tracent dans la scène : p(tracé, { w: 4.2 }) + main(x, y).
export const xiaohei = (x, y, look = 1, lean = 0) => g(`translate(${x} ${y})`,
  p('M-26 -62 L-30 -3 L-46 0 M24 -62 L26 -3 L42 0', { w: 4 }),
  g(`rotate(${lean} 0 -60)`,
    p('M-52 -62 C-80 -78 -76 -150 -64 -206 C-54 -262 -20 -280 12 -274 C52 -268 68 -226 72 -168 C76 -112 76 -72 48 -58 C18 -48 -24 -50 -52 -62 Z', { f: K }),
    p('M-70 -120 C-74 -160 -66 -210 -56 -232 M75 -96 C76 -130 74 -170 66 -204', { w: 2 }),
    [-17, 17].map(d => e(look * 20 + d, -214, 10.5, 11, { w: 0.5 }) + e(look * 23 + d, -213, 3.4, 3.6, { f: K, w: 0.5 })).join('')))
export const main = (x, y) => e(x, y, 8, 8, { f: K, w: 1 })
export const sol = (x, y) => p(`M${x} ${y} h14 M${x + 32} ${y + 5} h9 M${x + 60} ${y - 1} h18 M${x + 98} ${y + 4} h8`, { w: 2.6 })

const page = (alt, dessin, textes) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" role="img" aria-label="${xml(alt)}">
<!-- Personnage 小黑 (Xiaohei) et style : Ian, github.com/helloianneo/ian-xiaohei-illustrations, licence MIT. Dessin adapté. -->
<style>text{font-family:"Segoe Print","Bradley Hand",cursive}</style>
<rect width="1600" height="900" fill="${W}"/>
<g id="dessin" stroke-linecap="round" stroke-linejoin="round">${dessin}</g><!-- fin dessin -->
${textes}
</svg>`

export const chrome = [process.env.CHROME_BIN, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p))
if (!chrome) throw new Error('Chrome ou Edge introuvable : définir CHROME_BIN')

// Encrage : chaque tracé est échantillonné puis déplacé par un bruit doux commun à la feuille (ce qui se touche se touche
// encore). Pas de filtre SVG : il crénelle le trait.
function encrer() {
  const svg = document.querySelector('svg'), base = svg.getScreenCTM().inverse()
  const h = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1 }
  const bruit = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = v => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j)
    return (h(i, j, s) * (1 - a) + h(i + 1, j, s) * a) * (1 - b) + (h(i, j + 1, s) * (1 - a) + h(i + 1, j + 1, s) * a) * b }
  const dep = (x, y, s) => 4 * bruit(x / 95, y / 95, s) + 1.1 * bruit(x / 24, y / 24, s + 9)
  let out = ''
  for (const el of document.querySelectorAll('#dessin path, #dessin ellipse')) {
    const m = base.multiply(el.getScreenCTM()), k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), at = n => el.getAttribute(n)
    let d = at('d')
    if (el.tagName === 'ellipse') { const [x, y, a, b] = ['cx', 'cy', 'rx', 'ry'].map(n => +at(n)); d = `M${x - a} ${y} A${a} ${b} 0 1 1 ${x + a} ${y} A${a} ${b} 0 1 1 ${x - a} ${y} Z` }
    let r = ''
    for (const sub of d.split(/(?=M)/)) {
      const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', sub)
      const L = q.getTotalLength(), n = Math.max(24, Math.ceil(L * k / 5))
      for (let i = 0; i <= n; i++) { const o = q.getPointAtLength(L * i / n).matrixTransform(m)
        r += (i ? 'L' : 'M') + (o.x + dep(o.x, o.y, 1)).toFixed(1) + ' ' + (o.y + dep(o.x, o.y, 2)).toFixed(1) }
      if (/Z\s*$/.test(sub)) r += 'Z'
    }
    out += `<path d="${r}" fill="${at('fill')}" stroke="${at('stroke')}" stroke-width="${(at('stroke-width') * k).toFixed(1)}"${at('stroke-dasharray') ? ` stroke-dasharray="${at('stroke-dasharray').split(/[ ,]+/).map(v => (v * k).toFixed(1)).join(' ')}"` : ''}/>\n`
  }
  const s = document.createElement('pre'); s.id = 'encre'; s.textContent = encodeURIComponent(out); document.body.append(s)
}

// dessin : tracés (tremblés). textes : t(...) laissés nets, posés par-dessus.
export function planche(fichier, alt, dessin, textes) {
  if (!fichier) throw new Error('Usage : node <scene.mjs> <sortie.svg>')
  if (dessin.includes('<text')) throw new Error('t(...) va dans textes, pas dans dessin')
  const svg = page(alt, dessin, textes), dir = mkdtempSync(join(tmpdir(), 'croquis-'))
  try {
    const html = join(dir, 'encre.html')
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>body{margin:0}svg{width:1600px;height:900px;display:block}</style>${svg}<script>(${encrer})()</script>`)
    const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(dir, 'profil')}`, '--dump-dom', pathToFileURL(html).href],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000, maxBuffer: 64e6 })
    const encre = dom.match(/<pre id="encre">([^<]+)</)
    if (!encre) throw new Error('aucun tracé encré (SVG mal formé ?)')
    const a = svg.indexOf('>', svg.indexOf('<g id="dessin"')) + 1, b = svg.indexOf('</g><!-- fin dessin -->')
    writeFileSync(fichier, svg.slice(0, a) + '\n' + decodeURIComponent(encre[1]) + svg.slice(b))
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
}
