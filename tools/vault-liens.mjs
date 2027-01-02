#!/usr/bin/env node
// vault-liens.mjs — audit des liens du vault Obsidian : notes orphelines (aucun lien entrant),
// liens casses, liens ambigus (plusieurs notes du meme nom).
//
// Usage : node vault-liens.mjs [<vault>] [--tout] [--json <fichier>]
//   <vault>  defaut : $CLAUDE_VAULT, sinon CLAUDE_VAULT de ~/.claude/vault.conf
//   --tout   liste aussi les orphelines des series datees et des dossiers exclus
//
// Deux familles d'orphelines sont NORMALES et seulement comptees :
//   - series datees (notes `AAAA-MM-JJ*` des dossiers SERIES ci-dessous) : atteintes par des vues
//     Dataview / Bases, pas par des liens ;
//   - dossiers exclus d'Obsidian (`userIgnoreFilters` de .obsidian/app.json) : copies figees. Un lien
//     qui en part ne compte pas comme lien entrant d'une note visible.
// Le reste est une vraie orpheline : la relier a sa fiche ou a son hub, ou la supprimer.
//
// Resolution d'un [[lien]] : chemin exact, puis relatif a la note, puis nom de fichier. A nom egal :
// meme dossier, puis hors dossiers exclus, puis chemin le plus court. Un resolveur qui prend « le
// premier du meme nom » donne de faux orphelins (vault, 2027-01-02) : lire la note avant de la jeter.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const flag = n => args.includes(n);
const jsonOut = flag('--json') ? args[args.indexOf('--json') + 1] : null;
const conf = createRequire(import.meta.url)('../hooks/lib/vault-conf.js')(); // ~/.claude/vault.conf
const vault = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--json') || process.env.CLAUDE_VAULT || conf.CLAUDE_VAULT;
if (!vault || !fs.existsSync(vault) || !fs.statSync(vault).isDirectory()) { console.error('vault-liens : vault introuvable (argument, $CLAUDE_VAULT ou ~/.claude/vault.conf)'); process.exit(2); }

const SERIES = ['sessions/', 'journal/', 'rapports/verif-todo/'];
const SKIP = new Set(['.git', '.obsidian', '.trash', '.claude', '.playwright-mcp', 'node_modules']);
let ignored = [];
try { ignored = JSON.parse(fs.readFileSync(path.join(vault, '.obsidian/app.json'), 'utf8')).userIgnoreFilters || []; } catch {}
const isIgnored = f => ignored.some(p => f.startsWith(p));
// Une serie = un dossier de SERIES ET un nom date : un README ou un index du dossier reste une note ordinaire.
const isSerie = f => SERIES.some(p => f.startsWith(p)) && /^\d{4}-\d{2}-\d{2}/.test(f.split('/').pop());

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!fs.existsSync(path.join(p, '.git'))) walk(p); }
    else files.push(path.relative(vault, p).split(path.sep).join('/'));
  }
})(vault);

const md = files.filter(f => /\.md$/i.test(f));
const byBase = new Map(), byPath = new Map();
for (const f of files) {
  const noext = f.replace(/\.md$/i, '');
  const base = noext.split('/').pop().toLowerCase();
  if (!byBase.has(base)) byBase.set(base, []);
  byBase.get(base).push(f);
  byPath.set(noext.toLowerCase(), f);
  byPath.set(f.toLowerCase(), f);
}

// -> { file, ambigu } ; file = null si le lien ne mene nulle part
function resolve(target, from) {
  const t = target.trim().replace(/\\/g, '/');
  if (!t) return { file: from };
  const tl = t.toLowerCase().replace(/\.md$/, '');
  if (byPath.has(tl)) return { file: byPath.get(tl) };
  const rel = path.posix.normalize(path.posix.join(path.posix.dirname(from), t)).toLowerCase().replace(/\.md$/, '');
  if (byPath.has(rel)) return { file: byPath.get(rel) };
  const cands = byBase.get(tl.split('/').pop()) || [];
  if (tl.includes('/')) return { file: cands.find(c => c.toLowerCase().replace(/\.md$/, '').endsWith('/' + tl)) || null };
  if (!cands.length) return { file: null };
  const same = cands.find(c => path.posix.dirname(c) === path.posix.dirname(from));
  if (same) return { file: same };
  const vis = cands.filter(c => !isIgnored(c));
  const pool = vis.length ? vis : cands;
  const best = [...pool].sort((a, b) => a.split('/').length - b.split('/').length || a.length - b.length)[0];
  return { file: best, ambigu: vis.length > 1 ? vis : null };
}

const incoming = new Map(md.map(f => [f, 0]));
const broken = [], ambigus = new Map();
for (const f of md) {
  const txt = fs.readFileSync(path.join(vault, f), 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const targets = [];
  for (const m of txt.matchAll(/!?\[\[([^\]\n]+?)\]\]/g)) targets.push(m[1].split('|')[0].split('#')[0].replace(/\\$/, ''));
  for (const m of txt.matchAll(/\]\(([^)\s]+?)(?:\s+"[^"]*")?\)/g)) {
    let u = m[1];
    if (/^(https?:|mailto:|#|obsidian:|file:)/i.test(u)) continue;
    try { u = decodeURIComponent(u); } catch {}
    targets.push(u.split('#')[0]);
  }
  const seen = new Set();
  for (const t of targets) {
    const r = resolve(t, f);
    if (r.file === null) { if (!isIgnored(f)) broken.push([f, t]); continue; }
    if (r.ambigu && !isIgnored(f)) { const k = t.toLowerCase(); if (!ambigus.has(k)) ambigus.set(k, { cands: r.ambigu, n: 0 }); ambigus.get(k).n++; }
    if (r.file === f || seen.has(r.file)) continue;
    seen.add(r.file);
    // Un lien parti d'un dossier exclu ne relie pas une note visible : Obsidian ne le montre ni dans le graphe ni dans la recherche.
    if (isIgnored(f) && !isIgnored(r.file)) continue;
    if (incoming.has(r.file)) incoming.set(r.file, incoming.get(r.file) + 1);
  }
}

const orph = md.filter(f => incoming.get(f) === 0);
const vraies = orph.filter(f => !isSerie(f) && !isIgnored(f));
const nSerie = orph.filter(isSerie).length, nIgn = orph.filter(f => isIgnored(f) && !isSerie(f)).length;

console.log(`vault-liens : ${md.length} notes | orphelines ${orph.length} = ${vraies.length} vraies + ${nSerie} series datees + ${nIgn} dossiers exclus | liens casses ${broken.length} | liens ambigus ${ambigus.size}`);
console.log(`\n-- VRAIES ORPHELINES (${vraies.length}) : a relier a une fiche ou a un hub, ou a supprimer --`);
for (const f of flag('--tout') ? orph : vraies) console.log('  ' + f);
if (!vraies.length && !flag('--tout')) console.log('  (aucune)');
console.log(`\n-- LIENS CASSES (${broken.length}), par note source --`);
const bySrc = new Map();
for (const [f, t] of broken) { if (!bySrc.has(f)) bySrc.set(f, []); bySrc.get(f).push(t); }
for (const [f, ts] of bySrc) console.log(`  ${f} (${ts.length}) : ${[...new Set(ts)].slice(0, 6).join(', ')}${new Set(ts).size > 6 ? ', ...' : ''}`);
if (!broken.length) console.log('  (aucun)');
console.log(`\n-- LIENS AMBIGUS (${ambigus.size}) : [[nom]] porte par plusieurs notes hors dossiers exclus --`);
for (const [k, v] of [...ambigus].sort((a, b) => b[1].n - a[1].n)) console.log(`  [[${k}]] x${v.n} : ${v.cands.join(' | ')}`);
if (!ambigus.size) console.log('  (aucun)');

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ notes: md.length, vraies, series: nSerie, exclus: nIgn, broken, ambigus: [...ambigus].map(([k, v]) => [k, v.n, v.cands]) }, null, 1));
