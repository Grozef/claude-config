---
name: clean-context
description: |
  Nettoie DECISIONS.md, CONTEXT.md et audite les CLAUDE.md du projet. Garde les fichiers de contexte legers.
  TRIGGER when: "clean-context", "audit-claude-md", "nettoie le contexte", "verifie les CLAUDE.md", DECISIONS.md > 50 lignes
allowed-tools: Read, Edit, Bash
---

# Skill : clean-context
# Invocation : /clean-context ou /audit-claude-md (alias)

## Etapes

> Le trio de contexte vit dans le premier dossier existant : `docs/documentation_claude/`,
> `documentation_claude/`, racine. `DECISIONS.md`/`CONTEXT.md` ci-dessous s'entendent dans ce
> dossier. Les `CLAUDE.md` restent à la racine (ne pas déplacer).

1. **Nettoyer DECISIONS.md** si > 20 lignes :
   - Garder les 5 entrees les plus recentes
   - Comprimer les anciennes en 1 ligne : `- [DATE] [titre] : [decision en 10 mots]`
   - Limite finale : 40 lignes max

2. **Nettoyer CONTEXT.md** si > 40 lignes :
   - Supprimer sections vides ou redondantes
   - Limite finale : 40 lignes max

3. **Auditer les CLAUDE.md** du projet :
   ```bash
   find . -name "CLAUDE.md" -not -path "*/node_modules/*" -not -path "*/vendor/*" | xargs wc -l 2>/dev/null
   ```
   - Signaler ce qui peut sortir : regle deja dans le CLAUDE.md global, fait que le code contredit, chemin ou commande qui n'existe plus
   - Garder le contexte propre au projet (contraintes, raisons, conventions), quelle que soit la longueur du fichier
   - Proposer les coupes, les appliquer apres accord

4. **Confirmer** : `Contexte nettoye — DECISIONS: X->Y, CONTEXT: X->Y, CLAUDE.md: N fichiers (X coupes proposees)`
