---
name: review-meta
description: |
  Revue periodique des 3 fichiers meta/ du vault : doublons, entrees obsoletes, tally des causes-racines pour cibler le prochain gate, depouillement de .no-verify.log.
  TRIGGER when: "review-meta", "audit meta", "consolide meta", "nettoie meta/"
allowed-tools: Read, Edit, Write, Glob, Bash
---

# Skill : review-meta
# Invocation : /review-meta [erreurs|learnings|decisions|all]

**Contexte :** $ARGUMENTS

## Mode

- `/review-meta` ou `/review-meta all` → revue des 3 fichiers
- `/review-meta erreurs` ou `learnings` ou `decisions` → un seul fichier

## Etapes

1. **Lire** les fichiers cibles dans `$CLAUDE_VAULT/meta/` :
   - `erreurs.md`
   - `learnings.md`
   - `decisions-recurrentes.md`

2. **Analyser** pour chaque fichier :
   - Compter les entrees totales (`## YYYY-MM-DD` headings)
   - Identifier les entrees anterieures au mois precedent (date dans le titre ; seuil d'archivage des Garde-fous)
   - Detecter doublons potentiels par titre similaire (Levenshtein < 5 ou substring match), archives comprises : `grep -h '^## ' meta/archive-erreurs-*.md` pour erreurs, `meta/archive-[0-9]*.md` pour learnings, `meta/archive-decisions-*.md` pour decisions (titres seuls, sans lire les archives en entier)
   - Detecter redondances thematiques (meme tag wikilink utilise > 3 fois sur des entrees proches)

2bis. **Tally de recurrence (GATE deterministe — sortie dans le contexte AVANT toute conclusion) :**
   `bash ~/.claude/tools/meta-tally.sh`
   (defaut : dossier vault + top 15 ; `meta-tally.sh <dossier> <topN>` pour ajuster). Le tool imprime : volumetrie par fichier, top causes-racines dans `erreurs.md` (signal de defaillance), top tags toutes sources. Ne PAS recompter les tags a la main — lire la sortie du tool. La cause-racine la plus frequente dans `erreurs.md` = candidate prioritaire pour le prochain GATE (cf. `stop-verify.js`, `cdc.sh`).

2ter. **Dette de verification (`~/.claude/.no-verify.log`) :**
   `awk -F'reason="' '{split($2,a,"\""); print a[1]}' ~/.claude/.no-verify.log | sort | uniq -c | sort -rn | head -10`
   Chaque `[NO-VERIFY:]` est un aveu horodate, pas une dispense. Regle : toute raison recurrente (>= 3 fois) ou toute
   entree de plus de 7 jours devient un item `[op]` date dans `TODO.md` via `/todo add` (tag `[moi]` ou
   `[toi]` selon qui peut produire l'artefact), formule comme
   la verification a faire (« produire la capture du globe », pas « revoir le NO-VERIFY »).
   Raison : recopie de checkpoint en checkpoint, un NO-VERIFY perime couvre des livraisons annoncees vertes a tort.

2quater. **Blocages des gates (`~/.claude/.gate-blocks.log`) :**
   `awk -F'gate=' '{split($2,a," "); print a[1]}' ~/.claude/.gate-blocks.log | sort | uniq -c | sort -rn`
   Rapprocher chaque gate des bypass « faux positif » de `.no-verify.log` pour estimer son taux de faux
   positifs.

2quinquies. **Taux d'echappement :** bloc « TAUX D'ECHAPPEMENT » de la sortie de `meta-tally.sh` (ligne `Detecte :`
   des erreurs, format dans `meta/INDEX.md`). Une entree d'erreur sans cette ligne se classe a la lecture avant de
   conclure.

3. **Rapport compact** au format :
```
## review-meta — YYYY-MM-DD

### Recurrence (tally)
- Top cause-racine erreurs.md : [[tag]] (N) — gate existant ? oui/non -> action
- Classe non encore gatee la plus frequente : [[tag]] (N)

### Dette de verification (.no-verify.log + .gate-blocks.log)
- N bypass depuis la derniere revue, top raisons : ... -> M items [op] ouverts dans TODO.md
- Blocages par gate : gate=X (n, dont f faux positifs) ...
- Taux d'echappement par quinzaine : e/t (p %), contre la quinzaine precedente

### erreurs.md
- N entrees, X archivables (avant le mois precedent), Y doublons potentiels
- A archiver : [[date — titre]] ...
- A fusionner : [[date1 — titre1]] + [[date2 — titre2]]

### learnings.md
[idem]

### decisions-recurrentes.md
[idem]
```

4. **Demander confirmation** avant toute modification :
   - "Archiver les N entrees anterieures au mois precedent vers les archives trimestrielles (voir Garde-fous) ? (y/n)"
   - "Fusionner les doublons listes ? (y/n)"

5. **Si OK** :
   - Creer/completer l'archive du TRIMESTRE de chaque entree (`archive-erreurs-YYYY-Qn.md`, `archive-YYYY-Qn.md`, `archive-decisions-YYYY-Qn.md`)
   - Retirer ces entrees du fichier source (Edit precis, pas Write complet)
   - Pour les doublons : fusionner manuellement (Edit) en gardant le plus recent + ajoutant les details du plus ancien

6. **Confirmer** : `meta/ reviewed → erreurs: -N, learnings: -M, decisions: -P. Archives: meta/archive-*YYYY-Qn.md`

## Garde-fous

- **Spillover par AGE** de `erreurs.md`, `learnings.md` (depuis 2026-10-05 ; l'ancien seuil de ~400 lignes etait depasse d'un facteur 3) et `decisions-recurrentes.md` (depuis 2026-10-19) : proposer d'archiver les entrees anterieures au mois precedent (garder le mois courant et le precedent) vers l'archive du TRIMESTRE de l'entree (Q1 = janvier-mars) : `meta/archive-erreurs-YYYY-Qn.md` pour erreurs, `meta/archive-YYYY-Qn.md` pour learnings, `meta/archive-decisions-YYYY-Qn.md` pour decisions, plus recent en haut de l'archive. Les marqueurs `> [... archivees dans ...]` en pied des fichiers actifs nomment les archives a jour. Trier sur la DATE de l'en-tete `## YYYY-MM-DD`, pas sur la position, backup avant, verifier qu'aucune entree `## ` n'est perdue (somme garde+archive = avant). Une entree archivee reste lue partout : le rappel automatique (`hooks/lib/vault-search.js`, regex `JOURNALS`) et `meta-tally.sh` prennent actif + archives. Ne pas donner un autre nom a une archive sans mettre ces deux-la a jour.
- Si fichier source < 50 lignes → pas d'archivage proposé (pas assez de matiere)
- Orphelins : `meta-tally.sh` liste les wikilinks sans note `concepts/` ; creer le stub manquant plutot que retirer le lien. Pas de stub si une note du meme nom existe deja ailleurs (fiche techno ou projet) : deux notes homonymes rendent le lien ambigu. La lecon va dans la note existante si elle est sous `technos/` ou `infra/`, sinon dans un concept au nom distinct (`concepts/<tag>-<sujet>.md`) : le rappel automatique ne scanne que `meta/`, `meta/concepts/`, `infra/` et `technos/` (`SCAN` dans `hooks/lib/vault-search.js`).
- Liens du vault : `node ~/.claude/tools/vault-liens.mjs` (notes orphelines hors series datees et dossiers exclus, liens casses, liens ambigus). Relier une vraie orpheline a sa fiche ou a son hub ; ne la supprimer qu'apres l'avoir lue.
- Si entree contient un wikilink vers un projet `[[projet-actif]]` → ne PAS archiver meme si elle a passe ce seuil (matiere active)
- Toujours faire Read avant Edit (regle never-assume + hook pre-edit-write)
