#!/usr/bin/env bash
# Resume du toDo global, chiffres tires du fichier et jamais de ma lecture.
#
#   todo-summary.sh             une ligne par projet : ouverts, plus ancien, a toi / a moi / sans tag
#   todo-summary.sh <projet>    items du bloc, numerotes (match insensible a la casse sur le titre)
#   todo-summary.sh toi|moi     items de ce tag, tous projets
#   todo-summary.sh tout        tous les items
#   todo-summary.sh <n>         l'item numero n
#
# Numero = rang de l'item dans tout le fichier (1 a N), le meme dans tous les modes. Il n'est ecrit
# nulle part : recalcule a chaque appel, il se reattribue quand un item entre ou sort.
# « etat » = empreinte de la liste : si elle a change, les numeros deja affiches sont perimes.
#
# Motif : le 2026-10-19, toDo de 92 items presente en entier puis « verifie » en bloc ;
# le compteur « 88 op » du demarrage a ete recopie comme total. Item compte = ligne
# `- [ ]` ou `- [~]` suivie d'un tag [op]/[idee]/[revue] en debut de ligne, hors index.
# hooks/session-start.js compte aussi un item type INDENTE : ne pas typer les sous-taches.

[ -f "$HOME/.claude/vault.conf" ] && . "$HOME/.claude/vault.conf"
TODO="${CLAUDE_VAULT:-}/TODO.md"
[ -f "$TODO" ] || { echo "(TODO.md introuvable)"; exit 1; }

etat=$(grep -E '^- \[[ ~]\] \[(op|idee|revue)\]' "$TODO" | cksum | cut -d' ' -f1)

awk -v arg="${1:-}" -v etat="$etat" '
  function flush() {
    if (sec == "" || n == 0) return
    printf "%-28s %3d  (plus ancien %s)  %2d a toi  %2d a moi", sec, n, old, toi, moi
    if (none) printf "  /!\\ %d sans tag", none
    printf "\n"
  }
  BEGIN { a = tolower(arg) }
  /^## / {
    if (a == "") flush()
    sec = substr($0, 4); n = toi = moi = none = 0; old = "9999"
    if (sec ~ /^Projets \(index/) sec = ""
    next
  }
  /^- \[[ ~]\] \[(op|idee|revue)\]/ {
    if (sec == "") next
    n++; tot++
    if (match($0, /\([0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]\)/)) { d = substr($0, RSTART + 1, 10); if (d < old) old = d }
    if ($0 ~ /^- \[[ ~]\] \[[a-z]+\] \[toi\]/) { toi++; ttoi++ }
    else if ($0 ~ /^- \[[ ~]\] \[[a-z]+\] \[moi\]/) { moi++; tmoi++ }
    else { none++; tnone++ }
    if (a == "toi" || a == "moi") {
      if ($0 ~ ("^- \\[[ ~]\\] \\[[a-z]+\\] \\[" a "\\]")) print tot ". [" sec "] " $0
    } else if (a == "tout") {
      print tot ". [" sec "] " $0
    } else if (a ~ /^[0-9]+$/) {
      if (tot == a + 0) { print tot ". [" sec "] " $0; nhit = 1 }
    } else if (a != "" && index(tolower(sec), a)) {
      if (!(sec in hit)) { hit[sec] = 1; nhit++ }
      print tot ". " $0
    }
  }
  END {
    # Silence = « rien a faire » : un nom inconnu ou ambigu se dit, avec code d erreur.
    if (a ~ /^[0-9]+$/) {
      if (!nhit) { print "(aucun item " a " : la liste va de 1 a " tot + 0 ")"; exit 2 }
    } else if (a != "" && a != "toi" && a != "moi" && a != "tout") {
      if (nhit == 0) { print "(aucun bloc ## contenant « " arg " » avec des items ouverts)"; exit 2 }
      if (nhit > 1) { printf "/!\\ « %s » couvre %d blocs : preciser le nom\n", arg, nhit; exit 2 }
    }
    if (a == "") {
      flush()
      printf "TOTAL %d items | %d a toi | %d a moi", tot, ttoi, tmoi
      if (tnone) printf " | %d sans tag", tnone
      printf "\n-> /todo list <projet> pour le detail\n"
    }
    print "etat " etat
  }
' "$TODO"
