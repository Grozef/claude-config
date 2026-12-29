---
name: refactor
description: |
  Refactoring ciblé. Blocs modifiés uniquement, marqueurs de position inclus.
  TRIGGER when: "refactorise", "simplifie", "nettoie", "réorganise", "réécris ça", "améliore ce code"
---

# Skill : Refactoring

**Contexte** — le lire d'abord dans le projet (code source, appelants pour la signature publique, tests existants, versions). Demander en une seule fois seulement ce que le projet ne dit pas : l'objectif s'il est ambigu (lisibilité, performance, découplage).

**Interne, non affiché :** isoler les seuls blocs qui changent réellement ; ne rien restructurer hors du périmètre demandé ; conserver le style de nommage existant, sauf si c'est précisément ce qu'on corrige.

## Sortie — blocs modifiés uniquement

```php
// fichier: path/to/File.php  ~ligne 45
// AVANT → supprimé
// APRÈS ↓
public function refactoredMethod(Type $param): ReturnType
{
    // nouveau code seulement
}
```

Plusieurs emplacements : séparés par `---`. Bloc déplacé vers un nouveau fichier : l'annoncer par `// NOUVEAU fichier: path/to/NewService.php`.

## Règles

- Jamais de code inchangé en sortie.
- Plus de 5 fichiers touchés : demander confirmation du périmètre avant de continuer.
- Rupture d'une interface publique : la signaler en `[ATTENTION]` AVANT le code.
