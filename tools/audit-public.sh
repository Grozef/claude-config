#!/usr/bin/env bash
# audit-public.sh — a lancer AVANT tout push de ce depot public.
# Verifie que rien de lie a un projet reel, a la machine ou a l'identite n'est indexe.
#
# La liste des noms de projets n'est pas ecrite en dur : elle est derivee du vault
# a l'execution. Idem pour l'identite (git config) et les chemins (HOME, CLAUDE_VAULT).
# Le depot ne contient donc jamais ce qu'il cherche a exclure.
#
# Usage : audit-public.sh        (depuis la racine du depot)
set -uo pipefail

if [ -f "$HOME/.claude/vault.conf" ]; then . "$HOME/.claude/vault.conf"; fi
vault="${CLAUDE_VAULT:-}"

files=$(git ls-files) || { echo "audit-public: pas un depot git" >&2; exit 1; }
n=$(printf '%s\n' "$files" | wc -l)
# Contenu tiers exclu des controles 2-5 (pas ecrit ici, faux positifs par centaines le
# 2026-09-30 : noms de projets dans les licences, pseudo-IP et "token =" d'archify) : skills
# vendorises de skills-lock.json et fichiers LICENSE*. Anti-troncature et index : tout.
# path.join et pas process.cwd()+"/skills-lock.json" : sous Git Bash, MSYS reecrit l'argument
# qui contient "/skills-lock.json" en chemin Windows, le require echoue en silence et plus
# rien n'est exclu (constate le 2026-11-20 : faux "secrets" d'archify).
vendor=$(node -e 'try{console.log(Object.keys(require(require("path").join(process.cwd(),"skills-lock.json")).skills).join("|"))}catch(e){}' 2>/dev/null)
excl='(^|/)LICENSE[^/]*$'
[ -n "$vendor" ] && excl="$excl|^skills/($vendor)/"
scanned=$(printf '%s\n' "$files" | grep -vE "$excl")
fail=0
ok=0
say() { printf '[%s] %-22s %s\n' "$1" "$2" "$3"; [ "$1" = "OK" ] && ok=$((ok+1)) || fail=$((fail+1)); }

echo "== AUDIT PRE-PUSH ($n fichiers indexes, $(printf '%s\n' "$scanned" | wc -l) scannes 2-5, tiers exclus : ${vendor:-aucun} + LICENSE*) =="

# --- 1. anti-troncature -------------------------------------------------------
# iconv //TRANSLIT s'arrete au premier caractere non convertible : sans -c il rend
# un fichier tronque et TOUS les greps suivants deviennent aveugles apres ce point.
# On le prouve fichier par fichier avant de faire confiance au reste.
trunc=0
while IFS= read -r f; do
  a=$(wc -l < "$f"); b=$(iconv -c -f utf-8 -t ascii//TRANSLIT "$f" 2>/dev/null | wc -l)
  [ "$a" -ne "$b" ] && { echo "    [TRONQUE] $f ($a -> $b)"; trunc=$((trunc+1)); }
done <<< "$files"
[ "$trunc" -eq 0 ] && say OK "anti-troncature" "$n/$n" || say XX "anti-troncature" "$trunc fichier(s) illisibles en entier"

# Desaccentue un fichier indexe. Indispensable : un nom accentue echappe a un motif
# non accentue, et c'est exactement par la que deux fuites sont passees le 2026-07-27.
flat() { iconv -c -f utf-8 -t ascii//TRANSLIT "$1" 2>/dev/null; }

scan() { # scan <libelle> <regex etendue>
  local label="$1" re="$2" hits=""
  while IFS= read -r f; do
    local r; r=$(flat "$f" | grep -inE "$re") && hits+=$(printf '%s\n' "$r" | sed "s#^#    $f:#")$'\n'
  done <<< "$scanned"
  if [ -n "$hits" ]; then say XX "$label" "hits :"; printf '%s' "$hits"; else say OK "$label" "0 hit"; fi
}

# --- 2. noms de projets reels (derives du vault) ------------------------------
# NB 2026-09-04 : `inspection` ajoute — un monorepo porte ce nom, et le mot est un
# nom commun francais ("commande d'inspection" dans les templates de creation). Le filtre est
# un match EXACT sur le nom derive : les noms composes qui contiennent ce mot restent testes.
# Allowlist : termes generiques de l'outillage qui apparaissent aussi comme nom de
# dossier projet. Sans elle, des mots comme "fichiers" ou "cdc" noient les vrais hits.
# 2026-11-20 : + mots courants ou noms d'outillage qui sont aussi des dossiers du vault
# (hero, veille = « la veille », learnings = meta/learnings.md, quasar = framework,
# dbschema = skill public publie volontairement).
# 2027-01-02 : + rapport (dossier sessions/rapport ; le mot noyait le controle sous 61 lignes
# « rapport de phase », « rapport d'audit »...) et seoulkimchi / kimchi (projet de demonstration
# fictif, cite volontairement dans CLAUDE.md et skills/tdd ; `kimchi` = fin du nom de dossier
# dans ~/.claude/projects).
STOP='claude|obsidian|cdc|app|apps|back|front|frontend|saved|www|dev|api|web|src|doc|docs|tmp|new|old|test|tests|fichiers|generator|memory|config|skills|tools|hooks|notes|projet|projets|session|sessions|inspection|vault|hero|veille|learnings|quasar|dbschema|rapport|seoulkimchi|kimchi'
names=$( { [ -n "$vault" ] && ls -1 "$vault/projets" "$vault/sessions" 2>/dev/null
           ls -1 "$HOME/.claude/projects" 2>/dev/null | sed 's/.*-//'
         } | grep -v ':' | tr 'A-Z' 'a-z' | sed 's/[^a-z0-9]//g' \
           | awk 'length($0)>=3' \
           | grep -vxE "$STOP" \
           | sort -u )
if [ -z "$names" ]; then
  say XX "noms de projets" "aucun nom derive — vault absent, controle IMPOSSIBLE"
else
  cnt=$(printf '%s\n' "$names" | wc -l)
  pat=$(printf '%s\n' "$names" | paste -sd'|' -)
  # Mots courants qui contiennent un nom de projet, effaces avant la recherche (2026-11-20 :
  # deux noms courts etaient vus dans un import et dans un nom de classe). Le match reste une
  # sous-chaine : un nom colle a d'autres lettres (prefixe, suffixe, camelCase) doit rester vu.
  common='crypto|exportable'
  hits=""
  while IFS= read -r f; do
    r=$(flat "$f" | sed -E "s/($common)//Ig" | grep -inE "$pat") && hits+=$(printf '%s\n' "$r" | sed "s#^#    $f:#")$'\n'
  done <<< "$scanned"
  if [ -n "$hits" ]; then say XX "noms de projets" "hits ($cnt noms testes) :"; printf '%s' "$hits"
  else say OK "noms de projets" "0 hit ($cnt noms testes)"; fi
fi

# --- 3. chemins machine -------------------------------------------------------
me=$(basename "$HOME")
paths="$me|[A-Za-z]:[/\\\\](Users|home)"
[ -n "$vault" ] && paths="$paths|$(printf '%s' "$vault" | sed 's#[][\.^$*/+?(){}|]#\\&#g')"
scan "chemins machine" "$paths"

# --- 4. identite / IP ---------------------------------------------------------
ident='[0-9]{1,3}(\.[0-9]{1,3}){3}'
for tok in $(git config user.name 2>/dev/null) $(git config user.email 2>/dev/null); do
  t=$(printf '%s' "$tok" | sed 's/[^A-Za-z0-9@._-]//g')
  [ ${#t} -ge 4 ] && ident="$ident|$t"
done
scan "identite / IP" "$ident"

# --- 5. secrets ---------------------------------------------------------------
# "token" et "secret" sont des mots courants ici (token efficiency) : on n'alerte que
# si le mot est SUIVI d'une valeur d'au moins 12 caracteres, pas sur le mot seul.
scan "secrets" '((api[_-]?key|access[_-]?key|secret|passwd|password|token|bearer)[[:space:]]*[:=][[:space:]]*.?[A-Za-z0-9_/+-]{12,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-ant-[A-Za-z0-9-]{20,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY)'

# --- 6. contenu prive indexe --------------------------------------------------
priv=$(printf '%s\n' "$files" | grep -E '^(projects|_archive|skills/cdc/assets/lab)/|^vault(-map)?\.conf$|^(SESSION|TODO)\.md$')
[ -z "$priv" ] && say OK "prive dans l'index" "0 hit" || { say XX "prive dans l'index" "hits :"; printf '%s\n' "$priv" | sed 's/^/    /'; }

echo "== $ok/$((ok+fail)) =="
[ "$fail" -eq 0 ] && echo "push autorise" || echo "PUSH BLOQUE — corriger les [XX] ci-dessus"
exit "$fail"
