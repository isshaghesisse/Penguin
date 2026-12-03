# 🐧 Penguin DOM Adventure – Le pingouin prend la page !

## Présentation du projet

**Penguin DOM Adventure** est un jeu vidéo interactif de plateforme développé dans le cadre de la Nuit de l'Info, autour du défi « Le pingouin prend la page ! ».

Le concept consiste à transformer une page Web HTML classique en un véritable univers de jeu. Le joueur contrôle un petit pingouin qui doit explorer la page, franchir différents obstacles, collecter des poissons et atteindre son igloo.

L'originalité du projet repose sur le détournement des éléments HTML traditionnels pour en faire des composants de gameplay. Les `<div>` deviennent des plateformes, les `<p>` des obstacles, les `<ul>` des échelles, les `<button>` des mécanismes interactifs et les `<span>` des objets à collecter.

## Objectif principal

Créer une expérience ludique, originale et immersive qui démontre comment les technologies fondamentales du Web peuvent être utilisées pour développer un véritable jeu directement dans le DOM, sans nécessiter de moteur de jeu externe.

## Fonctionnalités principales

- Déplacement du pingouin à l'aide du clavier et des commandes tactiles.
- Système de saut et de déplacement avec gestion de la physique.
- Interaction avec les éléments HTML utilisés comme plateformes, murs et obstacles.
- Collecte de poissons et système de score.
- Gestion des collisions et des vies.
- Plusieurs niveaux et défis progressifs.
- Animations, effets visuels et effets sonores.
- Interface de démarrage, pause, victoire et Game Over.
- Sauvegarde du meilleur score.

## Technologies utilisées

- **HTML5 :** structure du terrain et éléments interactifs.
- **CSS3 :** conception graphique, animations et effets visuels.
- **JavaScript :** logique du jeu, déplacements, physique et interactions.
- **DOM API :** manipulation dynamique des éléments HTML.
- **LocalStorage :** conservation des meilleurs scores.

## Expérience utilisateur

Le jeu propose une aventure dans un univers polaire coloré et dynamique. Le joueur doit faire preuve d'agilité et de stratégie pour progresser dans les différents niveaux, découvrir les interactions cachées de la page et aider le pingouin à retrouver son igloo.

## Originalité du projet

Contrairement aux jeux Web classiques qui utilisent uniquement un Canvas ou un moteur graphique dédié, Penguin DOM Adventure exploite directement les éléments HTML comme composants du monde virtuel.

Le projet met ainsi en valeur la créativité, la maîtrise du DOM, les animations CSS et les possibilités interactives de JavaScript.

**Notre ambition : transformer chaque élément de la page Web en une nouvelle opportunité de jouer !**

---

## Comment jouer

Double-cliquez sur `index.html`. Le jeu s'ouvre dans le navigateur, sans installation, sans serveur et sans Internet (Chrome, Firefox, Edge ou Safari récents).

Chaque niveau commence comme une page web ordinaire. Glaçon tombe dessus, la page tremble et gèle : chaque balise devient un morceau du jeu. Ramassez les poissons cachés dans le texte et rejoignez l'igloo.

| Action | Clavier |
|---|---|
| Marcher | `←` `→` ou `Q` `D` (`A` `D` en QWERTY) |
| Sauter (maintenir = plus haut) | `Espace`, `↑` ou `Z` (`W` en QWERTY) |
| Grimper / descendre une liste | `↑` `↓` ou `Z` `S` |
| Pause | `Échap` ou `P` |
| Voir les balises (inspecteur) | `I` |
| Couper le son | `M` |

Une manette (Xbox, PlayStation, Switch Pro…) marche aussi : croix ou stick pour bouger et grimper, `A` pour sauter, `Start` pour la pause. Dans les écrans, la croix choisit un bouton et `A` le valide.

Sur téléphone ou tablette, des boutons apparaissent à l'écran (mode paysage conseillé).

### Ce que deviennent les balises

| Balise | Rôle dans le jeu |
|---|---|
| `<div>` | Plateforme : on la traverse par en dessous et on se pose dessus |
| `<p>`, `<h1>`, `<h2>`, `<h3>` | Bloc de glace plein : il bloque de tous les côtés |
| `<ul>` | Échelle : les `<li>` sont les barreaux |
| `<button>` | Mécanisme : sauter dessus ouvre un passage |
| `<span>` | Poisson caché dans un mot (+100) |
| `<hr>` | Pics de glace (une vie en moins) |
| `<a>` | Lien cassé qui patrouille : lui sauter dessus l'élimine (+50) |
| `<figure id="igloo">` | L'igloo : fin du niveau |

### Les trois pages

L'aventure dure une journée polaire : chaque page a son heure et son ciel.

1. **Le blog du manchot** (le matin, sous le soleil) : le tutoriel. Les consignes sont écrites dans les paragraphes sur lesquels on marche.
2. **Formulaire d'inscription** (le soir, au coucher de soleil) : champs de formulaire, jauge de mot de passe hérissée de pics, liens « Mot de passe oublié ? » qui patrouillent.
3. **Erreur 404 : igloo introuvable** (la nuit, sous l'aurore boréale) : une page haute à remonter, deux boutons à trouver et des liens morts partout.

Les couleurs gardent le même sens sur les trois pages : blanc-bleu pour le terrain, menthe pour ce qu'on actionne, orange pour les poissons, framboise pour le danger.

### Score

Poisson +100, lien cassé +50, page terminée +1000 et un bonus de temps (jusqu'à +900), +200 par vie restante à la fin. Le meilleur score est gardé dans le navigateur (`localStorage`).

À la fin de la partie, le bouton **Partager** ouvre le partage du téléphone, ou copie le résultat pour le coller dans une discussion :

```
🐧 Penguin DOM Adventure
Glaçon a pris les 3 pages !
Page 1 🧊 🐟 8/8 ⏱ 41 s
Page 2 🧊 🐟 6/8 ⏱ 58 s
Page 3 🧊 🐟 7/8 ⏱ 96 s
Score 012345
```

## Comment c'est fait

- `index.html` contient l'interface et les trois niveaux, chacun dans un `<template>`. Un niveau est du HTML ordinaire ; seules les positions des blocs sont fixées en CSS (`style="--x:…;--y:…;--w:…;--h:…"`), pour que le niveau soit identique quelles que soient les polices installées.
- `js/world.js` lit la position réelle des éléments dans le DOM et en fait la géométrie du jeu.
- `js/physics.js` : physique (gravité, saut à hauteur variable, tolérance au bord des plateformes, échelles), sans accès au DOM.
- `js/game.js` : boucle de jeu à pas fixe, états, score, vies, écrans (`<dialog>`), caméra, inspecteur.
- `js/input.js`, `js/manette.js` : commandes (clavier AZERTY/QWERTY, manette via l'API Gamepad, tactile).
- `js/audio.js`, `js/musique.js` : bruitages et musique synthétisés avec Web Audio, sans aucun fichier audio. Chaque page a sa musique, qui démarre quand Glaçon prend la page : enjouée le matin, douce le soir, calme et mystérieuse la nuit. `M` coupe tout.
- Les effets (« +100 », poussière de neige à l'atterrissage) sont eux aussi des éléments DOM éphémères, animés en CSS.
- `css/` : la page normale (`page.css`), la page gelée et le ciel de chaque page (`glace.css`, selon `body[data-page]`), le pingouin, les poissons, les liens cassés et l'igloo entièrement dessinés en CSS (`acteurs.css`), l'interface (`interface.css`).

## Pour les développeurs

```bash
npm install          # uniquement pour les tests (playwright-core)
npm test             # tests unitaires : physique, caméra, score, manette, outils de vérification
npm run test:e2e     # tests dans Chrome : parcours de jeu, interface, niveaux
```

Les tests de niveaux vérifient que chaque poisson et chaque igloo peuvent être atteints, en rejouant le vrai moteur physique (`tests/outils/planificateur.js`). Les captures d'écran des tests sont écrites dans `tests/captures/`.
