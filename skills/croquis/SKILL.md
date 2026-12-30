---
name: croquis
description: |
  Illustre une fiche de cours par des croquis SVG 16:9 dans le style d'Ian (ian-xiaohei-illustrations) : une notion = un gag absurde mais juste, joué par son personnage 小黑 (Xiaohei), au trait noir fin sur fond blanc, avec quelques annotations en français. Pour un schéma technique exact (architecture, BDD, séquence), utiliser archify ou dbschema.
  TRIGGER when: "/croquis", "illustre ce cours", "illustre cette fiche", "fais un croquis", "image pour comprendre", "métaphore visuelle"
allowed-tools: Read, Write, Edit, Glob, Grep, Bash
---

# Skill : croquis

**Argument :** $ARGUMENTS (chemin d'une fiche, ou une notion seule)

## 1. Choisir les notions

Lire la fiche en entier. Retenir les points où l'on se trompe ou que l'on confond (image/conteneur, authentifier/autoriser), pas un croquis par section. 1 à 3 croquis pour une fiche courte, 5 au plus.

Pour chaque croquis, écrire :
- après quel titre il va
- l'idée, en une phrase vraie et vérifiable dans la fiche
- la métaphore : l'objet, l'action de Xiaohei, les annotations
- la limite : ce que la métaphore ne dit pas ou dit mal

Demande de type « où illustrer ? » : s'arrêter à cette liste. Demande de type « illustre » : continuer sans attendre.

## 2. Dessiner

Lire `references/style.md`, `references/xiaohei.md` et `assets/lib.mjs`. Regarder deux ou trois images de `references/images-ian/` avec Read avant de tracer : c'est le niveau visé.

Écrire la scène dans un script du scratchpad qui importe `lib.mjs` par son chemin absolu (`file:///...`) et appelle `planche(process.argv[2], alt, dessin, textes)`, puis `node scene.mjs <sortie.svg>`. Les scripts d'`assets/exemples/` montrent comment construire les objets : ne reprendre ni leurs métaphores, ni celles d'Ian.

Destination : `assets/` à côté de la fiche, nom `croquis-<notion>.svg`. Ne pas écraser un croquis existant sans demande.

## 3. Contrôler

```bash
node ~/.claude/skills/croquis/check.mjs <fichier.svg> <apercu.png>
```

Le script refuse les couleurs hors palette, l'absence de crédit à Ian, moins de 3 ou plus de 8 annotations, les textes à moins de 40 px du bord ou superposés, un SVG invalide, puis rend l'aperçu PNG (dans le scratchpad, pas dans le vault). Il ne voit ni un trait qui barre un texte, ni un dessin raté : LIRE le PNG avec Read, puis vérifier :

- on trouve ça un peu bizarre, puis on comprend en une seconde, sans lire la fiche
- à côté d'une image d'Ian, le croquis a l'air de la même main
- le dessin ne dit rien de faux sur la notion
- Xiaohei fait l'action centrale : sans lui, la scène ne tient plus
- les bras touchent ce qu'ils tiennent et ne passent pas devant les yeux
- aucun trait ne traverse un texte, chaque annotation est à côté de ce qu'elle nomme
- ce n'est pas un organigramme avec un personnage posé à côté

| Défaut | Correction |
|---|---|
| Trop chargé | Retirer des objets, garder une action |
| Organigramme | Remplacer les boîtes par un objet que Xiaohei manipule |
| Xiaohei décoratif | Lui donner le geste qui produit le résultat |
| Objet plat ou méconnaissable | Lui donner une épaisseur (dessus, côté, bord), deux ou trois détails, ou en changer |
| Texte trop long | Couper, laisser l'explication à la fiche |

Corriger et relire le PNG jusqu'à ce que tous les points passent. Le croquis n'est ni inséré ni soumis à l'utilisateur avant : juger le rendu est le travail du skill, pas le sien.

## 4. Insérer

Dans la fiche, après le titre concerné, sans toucher au reste du texte :

```markdown
![[croquis-<notion>.svg]]
*<l'idée en une phrase>. Limite : <ce que la métaphore ne dit pas>. Personnage et style : [Ian](https://github.com/helloianneo/ian-xiaohei-illustrations) (MIT).*
```

Fiche fournie par une école (consigne, sujet) : ne pas la modifier, livrer le SVG et la ligne à coller.

## Crédit

Personnage 小黑 (Xiaohei), style et méthode : Ian, [ian-xiaohei-illustrations](https://github.com/helloianneo/ian-xiaohei-illustrations), licence MIT (voir `LICENSE`). Sa notice demande de garder l'attribution : le crédit reste dans le SVG et sous l'image. Dessins en SVG et adaptation française : ce skill.
