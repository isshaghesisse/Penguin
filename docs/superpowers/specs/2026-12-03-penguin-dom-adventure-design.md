# Penguin DOM Adventure — Design

Date : 2026-12-03 (Nuit de l'Info, défi « Le pingouin prend la page ! »)

## 1. Intention

Gagner le défi « Le pingouin prend la page ! ». Le jury doit comprendre en
quelques secondes que **la page web elle-même est le niveau** : un pingouin
débarque sur une page HTML normale, la « prend », et chaque balise devient un
élément de jeu. Tout le reste (score, vies, sons, écrans) sert à montrer un jeu
fini et soigné, pas une démo.

## 2. Objectifs

- Effet « waouh » au début de chaque niveau : la page est d'abord une vraie page
  lisible (police système, liens bleus), puis le pingouin tombe dessus, la page
  tremble et se transforme en monde de glace.
- Les balises ont un rôle de jeu fixe et explicable en une phrase :

  | Balise     | Rôle dans le jeu |
  |------------|------------------|
  | `<div>`    | Plateforme : on tombe dessus, on passe à travers par en dessous |
  | `<p>`, `<h1>`–`<h3>` | Obstacle plein : bloque de tous les côtés (mur, bloc) |
  | `<ul>` (+ `<li>`) | Échelle : ↑/↓ pour grimper, les `<li>` sont les barreaux |
  | `<button>` | Mécanisme : le pingouin saute dessus → il s'enfonce et déclenche une action (ouvrir un passage, faire apparaître un pont) |
  | `<span>`   | Poisson à collecter, caché dans le texte des paragraphes |
  | `<hr>`     | Pics de glace : touche = perte d'une vie |
  | `<a>`      | « Lien cassé » (ennemi) qui patrouille ; sauter dessus l'élimine |
  | `<figure id="igloo">` | Igloo d'arrivée : le toucher termine le niveau |

- Mode « inspecteur » (touche **I**) : chaque élément affiche son nom de balise
  (`<div>`, `<p>`…) avec un contour. C'est la preuve pour le jury que tout est
  du vrai HTML.
- Le pingouin, les poissons et l'igloo sont dessinés en CSS (pas d'images).
- 3 niveaux, chacun est un type de page web différent :
  1. **« Le blog du manchot »** (tutoriel) : un article. Les consignes de jeu
     sont écrites dans les paragraphes eux-mêmes (« Appuie sur → pour
     avancer »), et ces paragraphes servent de sol.
  2. **« Formulaire d'inscription »** : champs, boutons, pics `<hr>`, premiers
     liens cassés.
  3. **« Erreur 404 : igloo introuvable »** : page plus haute, montée
     verticale, plusieurs boutons, plus d'ennemis.
- Physique agréable : accélération, saut à hauteur variable, petit délai de
  grâce au bord des plateformes, saut mémorisé juste avant l'atterrissage.
- Score : poisson +100, ennemi +50, bonus de fin de niveau (+1000 + bonus
  temps). Vies restantes ×200 à la fin de la partie.
- 3 vies (cœurs). Perte d'une vie : pics, ennemi touché de côté, chute hors de
  la page. On réapparaît au début du niveau avec 1,5 s d'invincibilité
  (clignotement). 0 vie → Game Over.
- Écrans : démarrage (titre, bouton Jouer, commandes, meilleur score), pause,
  niveau terminé, victoire, Game Over. Faits avec l'élément `<dialog>`.
- Meilleur score dans `localStorage` (« Nouveau record ! » si battu).
- Sons générés avec Web Audio (saut, poisson, bouton, dégât, victoire, Game
  Over), sans fichiers audio. Touche **M** pour couper le son.
- Commandes :
  - Clavier : ←/→ ou Q/D ou A/D pour bouger ; Espace, ↑, Z ou W pour sauter ;
    ↑/↓ sur une échelle ; Échap ou P pour la pause ; I pour l'inspecteur ;
    M pour le son. (AZERTY et QWERTY.)
  - Tactile : boutons ◀ ▶ et saut à l'écran, affichés sur les appareils
    tactiles.

## 3. Non-objectifs

- Pas de Canvas, pas de bibliothèque, pas de framework, pas d'étape de build.
- Pas de serveur, pas de classement en ligne, pas d'éditeur de niveaux, pas de
  multijoueur.
- Pas de plateformes mobiles animées (sauf s'il reste du temps).

## 4. Anti-objectifs (ce qui ferait perdre même si ça « marche »)

- Le jeu ressemble à un jeu Canvas classique et on ne voit plus que c'est une
  page web.
- Le jeu ne se lance pas sur la machine du jury (besoin d'un serveur,
  d'Internet, d'une installation).
- Des contrôles flottants ou imprécis.
- Copier l'apparence d'un jeu connu (pas de blocs « ? », de tuyaux, etc.).

## 5. Contraintes

- Livraison ce soir.
- S'ouvre en double-cliquant sur `index.html` (protocole `file://`), hors ligne,
  dans Chrome, Firefox, Edge et Safari récents. Donc **pas de modules ES**
  (bloqués en `file://` par Chrome) : scripts classiques qui partagent un
  objet global `PDA`.
- Interface en français.
- Respecte `prefers-reduced-motion` (pas de tremblement, transitions courtes).

## 6. Approches envisagées

- **A. Vraie page détournée (retenue)** : chaque niveau est une page lisible ;
  les collisions viennent de la position réelle des éléments. Le plus fidèle
  au défi et le plus surprenant pour un jury. Inconvénient : la mise en page
  doit rester lisible, le level design est plus contraint.
- **B. Monde polaire en balises** : éléments placés librement et habillés en
  glace. Plus simple à équilibrer, mais on ne sent plus que c'est une page web.
  Rejetée : affaiblit le cœur du défi.
- **C. Canvas qui dessine une page** : rejetée, le défi demande le DOM.

L'utilisateur a demandé l'option la plus sûre pour gagner ; A a été choisie.

## 7. Comment ça marche (décisions)

- **Niveaux = HTML réel** : chaque niveau est un `<template id="niveau-N">`
  dans `index.html`. Au chargement d'un niveau, le template est cloné dans le
  conteneur du monde. Les éléments de mise en page utilisent des balises
  sémantiques (`<main>`, `<section>`, `<article>`, `<header>`, `<footer>`,
  `<form>`) qui n'ont **aucun** rôle physique ; ainsi la règle « chaque `<div>`
  est une plateforme » reste vraie sans exception.
- **Monde de largeur fixe** : 1200 px logiques de large, hauteur selon le
  niveau. Il est mis à l'échelle de la fenêtre avec `transform: scale()`. Une
  caméra suit le pingouin (translation du monde). Redimensionner la fenêtre
  change l'échelle, jamais la disposition du niveau.
- **Géométrie** : positions des éléments lues avec `offsetLeft/offsetTop`
  relativement au monde (insensibles au `transform`), puis mises en cache.
  Le cache est recalculé au chargement du niveau et après chaque mécanisme
  (fin de transition CSS).
- **Physique** : pas de temps fixe (60 Hz) avec accumulateur ; collisions
  rectangle contre rectangle, résolues axe par axe. Les fonctions de physique
  sont pures (sans DOM) pour être testables avec Node.
- **Pingouin** : `<div id="pingouin">` composé de sous-éléments CSS, exclu des
  collisions. États visuels par classe : `marche`, `saut`, `grimpe`, `blesse`.
- **Mécanismes** : `<button data-action="afficher" data-cible="#pont">` ;
  actions prévues : `afficher` (retire `hidden`), `cacher`, `basculer`.
- **Ennemis** : chaque `<a>` patrouille sur la surface qui le porte, demi-tour
  au bord ou contre un mur ; déplacement en JS via `transform`.
- **Fichiers** :
  - `index.html` : coquille, HUD, dialogues, templates des niveaux, contrôles
    tactiles.
  - `css/style.css` : look « page normale », look « page prise » (glace),
    pingouin, igloo, poissons, écrans, mode inspecteur.
  - `js/audio.js`, `js/input.js`, `js/physics.js`, `js/world.js` (lecture du
    DOM → géométrie, mécanismes, ennemis), `js/game.js` (boucle, états, score,
    vies, écrans, sauvegarde).
  - `README.md` : présentation du projet (texte fourni par l'équipe) + comment
    jouer.
- **Vérification** : tests Node pour la physique ; tests dans un vrai
  navigateur (Playwright) pour charger chaque niveau, simuler les touches,
  vérifier collecte, dégâts, fin de niveau, et prendre des captures d'écran.

## 8. Laissé au constructeur

- Disposition exacte des 3 niveaux (dans le cadre ci-dessus), nombre de
  poissons par niveau (6 à 10).
- Constantes de physique (gravité, vitesse, hauteur de saut), réglées pour
  être agréables.
- Palette et détails visuels du thème glace, du pingouin et de l'igloo.
- Textes des écrans et des consignes du tutoriel.
