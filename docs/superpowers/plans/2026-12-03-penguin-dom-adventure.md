# Penguin DOM Adventure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un jeu de plateforme jouable en double-cliquant `index.html`, où chaque niveau est une vraie page HTML que le pingouin « prend ».

**Architecture:** Les niveaux sont des `<template>` HTML clonés dans un monde de 1200 px logiques ; la géométrie de collision est lue dans le DOM (`offsetLeft/Top`). La logique pure (physique, caméra, score) est séparée du DOM et testée sous Node ; le reste est testé dans Chrome via Playwright.

**Tech Stack:** HTML5, CSS3, JavaScript classique (pas de modules ES), Web Audio, `localStorage`. Tests : `node --test` + `playwright-core` (Chrome installé, `channel: 'chrome'`).

**Spec:** `docs/superpowers/specs/2026-12-03-penguin-dom-adventure-design.md`

## Global Constraints

- Aucune bibliothèque, aucun Canvas, aucune étape de build dans le jeu ; `playwright-core` sert seulement aux tests.
- Doit marcher en `file://`, hors ligne : scripts classiques qui écrivent dans `window.PDA` ; aucune requête réseau.
- Interface et identifiants en français.
- Monde : `LARGEUR = 1200` px logiques ; échelle = `clamp(innerWidth / 1200, 0.5, 1.25)`.
- Rôles des balises (uniquement à l'intérieur de `main.niveau`) : `div` = plateforme (traversable par en dessous) ; `p, h1, h2, h3, button` = solide ; `ul` = échelle (son haut est aussi une plateforme) ; `span` = poisson ; `hr` = pics ; `a` = lien cassé (ennemi) ; `#igloo` = arrivée. Tout élément dans un ancêtre `.cache` est ignoré.
- Aucun autre `div`/`span`/`a` dans un niveau que ceux qui ont ce rôle ; les dessins CSS utilisent `<i>` ou des pseudo-éléments.
- Le thème « page prise » ne change que la peinture (couleurs, fonds, ombres, rayons, opacité, transform) jamais la boîte (taille, bordure, marge, police) : la géométrie est identique avant et après la prise.
- Positions des éléments de jeu fixées en CSS par `style="--x:..;--y:..;--w:..;--h:.."` (px logiques, relatifs au plus proche ancêtre positionné) : la géométrie ne dépend pas des polices.
- Score : poisson 100, ennemi 50, niveau 1000 + `max(0, round((90 - secondes) × 10))`, vie restante 200 en fin de partie. Clé `localStorage` : `pda-meilleur-score`.
- 3 vies ; invincibilité 1,5 s après un dégât ; chute sous `hauteur + 100` = perte d'une vie et retour au départ.
- Respecte `prefers-reduced-motion`.
- Le dossier n'est pas un dépôt git : pas d'étape de commit (on ne commite que si l'utilisateur le demande).

## Review Focus

- Un niveau impossible à finir (poisson ou igloo inaccessible, surtout derrière un bouton) → analyseur d'accessibilité, Tâches 3 et 7.
- Polices différentes sur la machine du jury (Georgia absente) qui déplacent les plateformes → test « polices forcées », Tâches 4 et 7.
- Changer d'onglet en plein saut : grand delta de temps (traversée du sol) ou touche restée « enfoncée » → delta limité à 0,1 s, pause auto sur `visibilitychange`/`blur`, remise à zéro des touches ; test Tâche 5.
- `localStorage` bloqué (navigation privée, `file://`) → le jeu tourne, record = 0, aucune exception ; test Tâche 2.
- Ouverture par double-clic hors ligne → zéro erreur console, zéro requête non-`file:` ; vérifié par l'aide de test commune (Tâche 4) dans tous les tests navigateur.

---

### Task 1: Physique pure

**Files:**
- Create: `package.json`, `js/physics.js`
- Test: `tests/unit/physics.test.js`

**Interfaces:**
- Produces (`PDA.physics`, aussi `module.exports` sous Node) :
  - `CONST = { GRAVITE: 2200, CHUTE_MAX: 900, VITESSE: 260, ACCEL_SOL: 2400, ACCEL_AIR: 1500, FRICTION: 2600, SAUT: 760, SAUT_COUPE: 300, COYOTE: 0.1, TAMPON_SAUT: 0.12, VITESSE_ECHELLE: 180, REBOND: 520, VITESSE_ENNEMI: 70, PAS: 1/60 }`
  - `type Rect = {x, y, w, h}` ; `chevauche(a: Rect, b: Rect): boolean` (strict : se toucher ≠ chevaucher)
  - `creerCorps(x, y): Corps` → `{x, y, w: 34, h: 44, vx: 0, vy: 0, auSol: false, surEchelle: false, coyote: 0, tampon: 0, direction: 1}`
  - `avancer(corps, intention, env, dt): {saute, atterrit, cogne}` ; `intention = {dir: -1|0|1, grimpe: -1|0|1 (−1 = monter), sautAppuye: bool, sautTenu: bool}` ; `env = {solides: Rect[], plateformes: Rect[], echelles: Rect[], largeur: number}`
  - `patrouiller(ennemi, dt)` ; `ennemi = {x, y, w, h, vx, minX, maxX}`

- [ ] **Step 1: `package.json`** — `private: true`, scripts `"test": "node --test tests/unit"`, `"test:e2e": "node --test tests/e2e"`, devDependency `playwright-core`. Run `npm install`. Expected: `node_modules/playwright-core` existe.

- [ ] **Step 2: Write the failing tests** (`tests/unit/physics.test.js`, `require('../../js/physics.js')`, pas fixe `PAS`, helper `simuler(corps, intention, env, secondes)`)

```js
test('tombe et se pose sur un solide', () => { /* corps (100,0), solide {0,200,400,40} → après 1 s : c.y === 156, c.auSol, c.vy === 0 */ });
test('traverse une plateforme par en dessous puis s’y pose', () => { /* corps auSol sur sol y=400, plateforme y=300 ; saut → finit avec c.y === 256 et c.auSol */ });
test('ne traverse pas un solide par en dessous', () => { /* même cas avec solide → cogne === true à un pas, c.y reste > 340 */ });
test('mur bloque le déplacement horizontal', () => { /* dir 1 pendant 1 s vers solide x=200 → c.x === 166 */ });
test('saut complet monte d’environ 131 px, saut relâché bien moins', () => { /* hauteur max complet ∈ [120,140] ; sautTenu=false après 1 pas → < 60 */ });
test('coyote : saut accepté 0,08 s après le bord, refusé après 0,15 s', () => {});
test('tampon : saut appuyé 0,1 s avant l’atterrissage est exécuté', () => {});
test('échelle : grimpe=-1 monte sans gravité, sortie par le haut posé sur le haut de l’échelle', () => { /* echelle {100,100,60,300} + plateforme identique au haut {100,100,60,1} ; fin : c.y === 56, c.auSol, !c.surEchelle */ });
test('échelle : depuis le haut, grimpe=+1 redescend à travers la plateforme', () => {});
test('bords du monde : x reste dans [0, largeur - w]', () => {});
test('patrouiller fait demi-tour aux bornes', () => { /* {x:0,w:30,vx:-70,minX:0,maxX:200} → vx > 0 ; plus tard x+w <= 200 et vx < 0 */ });
```

- [ ] **Step 3: Run** `npm test` → Expected: FAIL (`Cannot find module '../../js/physics.js'`).

- [ ] **Step 4: Implement `js/physics.js`** — IIFE `(function (racine) {...})(typeof window !== 'undefined' ? window : globalThis)` qui pose `racine.PDA.physics` et `module.exports` si défini. Ordre dans `avancer` : minuteries (coyote = COYOTE si auSol sinon −dt ; tampon = TAMPON_SAUT si sautAppuye sinon −dt) → échelle → vitesses → déplacement X puis résolution contre `solides` et bords → déplacement Y puis résolution contre `solides` puis `plateformes` (seulement si `!surEchelle`, `vy >= 0` et ancien bas `<= p.y`).
  Règles d'échelle non déductibles des tests :
  - Accroche si le centre x du corps est dans l'échelle, `grimpe !== 0`, et (bas > haut de l'échelle + 1) ou (`grimpe === 1` et bas ≥ haut − 1). L'accroche vide le tampon de saut (↑ sert à grimper, pas à sauter).
  - Sur l'échelle : `vx = dir × VITESSE × 0,5`, `vy = grimpe × VITESSE_ECHELLE`, pas de gravité ; un saut décroche avec `vy = −SAUT × 0,8`.
  - En montant, si bas ≤ haut de l'échelle : décroche, bas = haut, `vy = 0`, `auSol = true`.
  Saut coupé : si `!sautTenu` et `vy < −SAUT_COUPE` alors `vy = −SAUT_COUPE`.

- [ ] **Step 5: Run** `npm test` → Expected: 11 tests PASS.

---

### Task 2: Règles pures — caméra et score

**Files:**
- Create: `js/camera.js`, `js/score.js`
- Test: `tests/unit/camera.test.js`, `tests/unit/score.test.js`

**Interfaces:**
- Produces `PDA.camera` :
  - `calculerEchelle(largeurFenetre): number` = `clamp(l / 1200, 0.5, 1.25)`
  - `suivre(cam {x,y}, cible {x,y}, vue {l,h}, monde {l,h}, lissage 0..1): {x,y}` — vise `cible − vue/2`, borné à `[0, monde − vue]` ; si `vue.l ≥ monde.l` alors `x = −(vue.l − monde.l)/2` (centré) ; si `vue.h ≥ monde.h` alors `y = 0` ; puis `cam + (visée − cam) × lissage`.
- Produces `PDA.score` : `POINTS = {POISSON: 100, ENNEMI: 50, NIVEAU: 1000, VIE: 200}`, `CLE_RECORD = 'pda-meilleur-score'`, `bonusTemps(s): number`, `lireRecord(stockage): number`, `enregistrerRecord(stockage, score): boolean` (vrai si nouveau record), `formater(n): string`.

- [ ] **Step 1: Write the failing tests**

```js
assert.equal(calculerEchelle(1200), 1); assert.equal(calculerEchelle(300), 0.5); assert.equal(calculerEchelle(3000), 1.25);
assert.deepEqual(suivre({x:0,y:0}, {x:600,y:2000}, {l:1200,h:700}, {l:1200,h:3000}, 1), {x:0, y:1650});
assert.deepEqual(suivre({x:0,y:0}, {x:600,y:2950}, {l:1200,h:700}, {l:1200,h:3000}, 1), {x:0, y:2300});
assert.deepEqual(suivre({x:0,y:0}, {x:600,y:100}, {l:1500,h:700}, {l:1200,h:3000}, 1), {x:-150, y:0});
assert.deepEqual(suivre({x:0,y:0}, {x:600,y:2000}, {l:1200,h:700}, {l:1200,h:3000}, 0.5), {x:0, y:825});
assert.deepEqual(suivre({x:0,y:0}, {x:600,y:300}, {l:1200,h:900}, {l:1200,h:600}, 1), {x:0, y:0});
assert.equal(bonusTemps(30), 600); assert.equal(bonusTemps(120), 0);
assert.equal(formater(1200), '001200');
// stockage factice {getItem, setItem}
assert.equal(lireRecord(vide), 0); assert.equal(lireRecord({getItem: () => 'abc'}), 0);
assert.equal(enregistrerRecord(s, 500), true); assert.equal(lireRecord(s), 500); assert.equal(enregistrerRecord(s, 300), false); assert.equal(lireRecord(s), 500);
const casse = { getItem() { throw new Error('bloqué'); }, setItem() { throw new Error('bloqué'); } };
assert.equal(lireRecord(casse), 0); assert.doesNotThrow(() => enregistrerRecord(casse, 900));
assert.equal(lireRecord(null), 0);
```

- [ ] **Step 2: Run** `npm test` → Expected: FAIL (modules absents).
- [ ] **Step 3: Implement** `js/camera.js` et `js/score.js` (même enveloppe IIFE que Task 1).
- [ ] **Step 4: Run** `npm test` → Expected: tous PASS.

---

### Task 3: Analyseur d'accessibilité des niveaux (outil de test)

**Files:**
- Create: `tests/outils/atteignable.js` (CommonJS, pas chargé par le jeu)
- Test: `tests/unit/atteignable.test.js`

**Interfaces:**
- Produces `analyser(disposition, regles?) → {poissons: boolean[], igloo: boolean}`
  - `disposition = {depart: {x, y}, elements: [{i, type: 'solide'|'plateforme'|'echelle'|'bouton'|'poisson'|'igloo', x, y, w, h, cache: boolean, action?: 'afficher'|'cacher'|'basculer', cibles?: number[]}]}` (`cibles` = indices `i` touchés par le bouton)
  - `regles` par défaut `{montee: 110, portee: 150}`

- [ ] **Step 1: Write the failing tests** — dispositions synthétiques :
  - deux plateformes même hauteur, écart 100 → igloo posé sur la 2ᵉ : `igloo === true` ; écart 220 → `false`.
  - plateforme 150 px plus haut : `false` ; avec une `echelle` du sol jusqu'à elle : `true`.
  - igloo derrière un pont `cache: true`, bouton atteignable `action: 'afficher', cibles: [pont]` → `true` ; même chose avec bouton inaccessible → `false`.
  - poisson 10 px au-dessus d'une plateforme atteinte → `true` ; poisson 300 px au-dessus de tout → `false`.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** — algorithme :
  1. Surfaces = hauts (`{x1, x2, y}`) des éléments non cachés de type solide, plateforme, bouton, echelle.
  2. Départ = surface de plus petit `y` sous `depart` dont `[x1, x2]` croise `[depart.x, depart.x + 34]`.
  3. Parcours en largeur : A → B si `écart = max(0, B.x1 − A.x2, A.x1 − B.x2)`, `dy = A.y − B.y` ; refusé si `dy > montee` ; sinon accepté si `écart ≤ portee + max(0, −dy) × 0,5`.
  4. Échelle E : atteinte si une surface atteinte croise `[E.x − portee, E.x + E.w + portee]` avec `E.y ≤ S.y ≤ E.y + E.h + montee` ; elle rend atteintes toutes les surfaces qui croisent son x avec `E.y ≤ S.y ≤ E.y + E.h`.
  5. Bouton dont le haut est atteint et pas encore pressé : appliquer l'action aux `cibles`, recommencer depuis l'étape 1 ; s'arrêter quand plus aucun bouton nouveau.
  6. Cible (poisson ou igloo) atteinte si une surface atteinte S vérifie `−5 ≤ S.y − (c.y + c.h) ≤ montee` et `c.x + c.w > S.x1 − 75` et `c.x < S.x2 + 75`.
- [ ] **Step 4: Run** `npm test` → PASS.

---

### Task 4: Coquille HTML, lecture du monde et niveau 1

**Files:**
- Create: `index.html`, `css/page.css`, `js/world.js`
- Test: `tests/e2e/aide.mjs`, `tests/e2e/monde.test.mjs`

**Interfaces:**
- Consumes: `PDA.physics.CONST.VITESSE_ENNEMI`.
- Produces `PDA.world` :
  - `LARGEUR = 1200`
  - `charger(numero: 1|2|3, monde: HTMLElement): Niveau` — clone `#niveau-N` dans `monde` (remplace l'ancien `main.niveau`), lit la géométrie.
  - `Niveau = {el, numero, nom, hauteur, depart: {x, y}, solides: Rect[], plateformes: Rect[], echelles: Rect[], pics: Rect[], boutons: [{el, x, y, w, h, action, cible, presse}], poissons: [{el, x, y, w: 28, h: 22, pris}], ennemis: [{el, x, y, w, h, vx, minX, maxX, ox, oy, vivant}], igloo: Rect}`
  - `rafraichir(niveau)` — relit solides, plateformes, échelles, pics (en ignorant `.cache`).
  - `actionner(niveau, bouton)` — `presse = true`, classe `enfonce`, applique l'action (`afficher` retire `.cache`, `cacher` l'ajoute, `basculer` l'inverse) à `niveau.el.querySelectorAll(bouton.cible)`, puis `rafraichir`.
  - `exporter(niveau): Disposition` — format de la Task 3.
- Produces (aide de test) `ouvrir({largeur?, hauteur?, tactile?}) → {navigateur, page, erreurs: string[], requetes: string[]}` (charge `file://…/index.html` avec `channel: 'chrome'`) et `fermer(ctx)` qui **échoue** si `erreurs` ou une requête non-`file:` existe.

- [ ] **Step 1: Write the failing tests** (`monde.test.mjs`, pour le niveau 1) :
  - `PDA.world.charger(1, monde)` donne `poissons.length` entre 6 et 10, `echelles.length ≥ 1`, `boutons.length ≥ 1`, `igloo.w > 0`, `nom === 'Le blog du manchot'`.
  - Chaque poisson est posé sur son bloc : `poisson.y + 22 + 6 === haut du p/div/h qui contient le span`.
  - `analyser(exporter(niveau))` → tous les poissons et l'igloo `true`.
  - Polices forcées : exporter, injecter `.niveau, .niveau * { font-family: monospace !important; letter-spacing: 2px !important }`, recharger le niveau, exporter → les éléments non-poisson ont des rectangles identiques et les `y` des poissons sont identiques.
- [ ] **Step 2: Run** `npm run test:e2e` → FAIL.
- [ ] **Step 3: `index.html`** — ordre du `<body>` : `#ciel` (fond, vide pour l'instant), `#vue > #monde > (#pingouin, #calque-inspecteur)`, HUD `#hud`, contrôles tactiles `#tactile`, dialogues (`#ecran-titre`, `#ecran-pause`, `#ecran-niveau`, `#ecran-victoire`, `#ecran-gameover`), templates `#niveau-1..3` (2 et 3 : `main.niveau` minimal pour l'instant), puis scripts `physics, camera, score, world, audio, input, game` (les trois derniers créés en Task 5). `<html lang="fr">`, meta viewport, `<title>Penguin DOM Adventure</title>`.
- [ ] **Step 4: Niveau 1 « Le blog du manchot »** — `<main class="niveau" data-nom="Le blog du manchot" data-hauteur="…" data-depart="x,y">`, une page de blog crédible (en-tête avec titre et menu en `div`, article en paragraphes, barre latérale, pied de page avec l'igloo). Les consignes sont le texte même des paragraphes sur lesquels on marche (→/D marcher, Espace sauter, ↑ grimper sur la liste, sauter sur le bouton). Doit contenir : 6–10 poissons cachés dans des mots, au moins 1 `ul` utile, 1 bouton qui révèle un passage `.cache`, au plus 1 `a`, au plus 1 `hr`. Contraintes de construction : marches ≤ 100 px, trous ≤ 140 px, épaisseur ≥ 24 px, haut de chaque `ul` aligné sur une surface où il mène.
- [ ] **Step 5: `css/page.css`** — mise en page commune aux deux modes : `[style*="--x"] { position: absolute; left: calc(var(--x) * 1px); top: …; width: …; height: … }`, `main.niveau { position: relative; width: 1200px; height: calc(var(--h-niveau) * 1px) }`, `span, a { display: inline-block }`, `.cache { visibility: hidden; opacity: 0 }` ; look « page web normale » (fond blanc, texte #222, liens bleus soulignés, bordures grises 1 px) ; pas de règle de boîte réservée à un seul mode.
- [ ] **Step 6: `js/world.js`** — `rectDe(el, racine)` additionne `offsetLeft/Top` le long de `offsetParent` jusqu'à `racine`. Poisson : bloc = `span.closest('p,div,h1,h2,h3')` ; cible `x = centreSpan − 14`, `y = bloc.y − 28` ; écrit `--dx/--dy` (px) sur le span pour l'animation. Ennemi : hôte = `a.closest('p,div,h1,h2,h3')`, départ `y = hôte.y − a.h`, `minX/maxX` = bords de l'hôte, `vx = −VITESSE_ENNEMI`, `ox/oy` = position d'origine. Les hauts des `ul` sont aussi ajoutés aux `plateformes`.
- [ ] **Step 7: Run** `npm run test:e2e` → PASS (et `npm test` toujours PASS).

---

### Task 5: Boucle de jeu, commandes, sons, états

**Files:**
- Create: `js/input.js`, `js/audio.js`, `js/game.js`
- Modify: `index.html` (contenu des dialogues et du HUD)
- Test: `tests/e2e/jeu.test.mjs`

**Interfaces:**
- Consumes: Tasks 1, 2, 4.
- Produces `PDA.input` : `lireIntention(): Intention` (consomme `sautAppuye`), `reinitialiser()`, `attacher({pause, inspecteur, son})`, `brancherTactile(racine)` (boutons `[data-touche="gauche|droite|saut|bas"]`, pointer events). Déplacements par `event.code` : `ArrowLeft/KeyA` gauche, `ArrowRight/KeyD` droite, `ArrowUp/KeyW/Space` saut + monter, `ArrowDown/KeyS` descendre (QWERTY WASD = AZERTY ZQSD). Commandes par `event.key` en minuscules : `escape`/`p` pause, `i` inspecteur, `m` son. `preventDefault` sur flèches et Espace. `blur` → `reinitialiser()`.
- Produces `PDA.audio` : `deverrouiller()`, `jouer(nom)` pour `saut, poisson, bouton, degat, ennemi, prise, niveau, victoire, gameover` (sans effet avant `deverrouiller`, jamais d'exception), `basculerSon(): boolean` (vrai = muet, mémorisé sous `pda-son`).
- Produces `PDA.game` : `etat: 'menu'|'intro'|'jeu'|'pause'|'niveauFini'|'victoire'|'gameOver'`, `vies`, `score`, `niveau`, `pingouin` (Corps), `demarrer()`, `basculerPause()`, `debug: {teleporter(x, y), allerAuNiveau(n)}`.

- [ ] **Step 1: Write the failing tests** (`jeu.test.mjs`) :
  - Clic sur « Jouer » → `etat` passe `intro` puis `jeu` en moins de 4 s ; `body` a la classe `prise`.
  - `ArrowRight` tenu 500 ms → `pingouin.x` augmente ; `KeyA` tenu → diminue.
  - Téléportation sur un poisson → `score` +100, compteur HUD `1/N`, span a la classe `mange`.
  - Téléportation sur un `hr` (niveau 2 via `allerAuNiveau(2)`) → `vies === 2`, puis pas de 2ᵉ perte pendant 1 s.
  - Téléportation sous le monde → `vies` −1 et pingouin revenu au départ.
  - Téléportation au-dessus du bouton → il est `presse` et la cible n'a plus `.cache`.
  - Téléportation sur l'igloo → `#ecran-niveau` ouvert, `score ≥ 1000` ; « Niveau suivant » → `niveau.numero === 2`.
  - `Escape` → `etat === 'pause'` et `#ecran-pause` ouvert ; `Escape` → `jeu`.
  - `visibilitychange` (hidden) → `pause` ; `ArrowRight` enfoncé puis `blur` → `lireIntention().dir === 0`.
  - 3 chutes → `#ecran-gameover` ouvert ; `localStorage['pda-meilleur-score']` égale le score ; après rechargement, `#ecran-titre` affiche ce record.
  - Touche `m` bascule le son ; `i` ajoute `inspecteur` sur `body`.
- [ ] **Step 2: Run** `npm run test:e2e` → FAIL.
- [ ] **Step 3: Implement `input.js` et `audio.js`** — sons synthétisés (oscillateur + enveloppe de gain, < 0,6 s chacun ; `victoire`/`gameover` en petite mélodie de 4–5 notes).
- [ ] **Step 4: Implement `game.js`**
  - Boucle `requestAnimationFrame`, accumulateur, `dt` réel borné à 0,1 s, mises à jour au pas `CONST.PAS`, rendu une fois par image.
  - `intro` : intention nulle, le pingouin tombe depuis `depart` ; à son premier `atterrit` : classe `prise` sur `body`, classe `secousse` sur `#vue` (600 ms), son `prise`, passage à `jeu` après 900 ms.
  - `jeu` : avancer le pingouin ; bouton pressé quand `auSol` et un haut de bouton est à ≤ 2 px sous ses pieds avec chevauchement en x ; poissons (`pris`, classe `mange`, ignore `.cache`) ; ennemis (`patrouiller` ; écrasé si `vy > 0` et ancien bas ≤ haut ennemi + 10 → `vivant = false`, classe `ecrase`, +50, rebond `vy = −REBOND` ; sinon dégât) ; pics → dégât ; chute → dégât + retour au départ ; igloo → fin de niveau.
  - Dégât : ignoré si invincible ; vies −1 ; son ; invincible 1,5 s (classe `blesse`) ; rebond `vy = −400` ; 0 vie → `gameOver`.
  - Fin de niveau : bonus `NIVEAU + bonusTemps`, dialogue avec poissons x/N, temps, bonus. Dernier niveau → `victoire` : `+ vies × VIE`, enregistrer le record. `gameOver` : enregistrer le record. Les deux affichent « Nouveau record ! » si `enregistrerRecord` renvoie vrai.
  - Rendu : échelle via `calculerEchelle` (recalculée sur `resize`), caméra `suivre(…, 0.15)`, `#monde.style.transform = scale(e) translate(−cam.x, −cam.y)`, pingouin et ennemis par `translate` ; classes `marche`, `saut`, `grimpe`, `gauche` sur `#pingouin`.
  - Pause auto sur `visibilitychange` hidden et `blur` si `etat === 'jeu'`. Dialogues ouverts avec `showModal()` ; leur événement `cancel` fait seulement `preventDefault()` (Échap est géré par `basculerPause`).
  - Chaque nouveau niveau repart en mode page normale (retire `prise`).
- [ ] **Step 5: Run** `npm run test:e2e` et `npm test` → PASS.

---

### Task 6: Direction artistique et interface

**Files:**
- Create: `css/glace.css` (thème « page prise » + ciel), `css/acteurs.css` (pingouin, poissons, ennemis, pics, igloo, échelles, boutons), `css/interface.css` (HUD, dialogues, tactile, inspecteur, secousse)
- Modify: `index.html` (balisage du pingouin en `<i>`, icônes SVG du HUD, liens CSS), `js/game.js` (calque inspecteur)
- Test: `tests/e2e/interface.test.mjs`

**Interfaces:**
- Consumes: classes posées par Tasks 4–5 (`prise`, `secousse`, `inspecteur`, `mange`, `ecrase`, `enfonce`, `cache`, `marche`, `saut`, `grimpe`, `gauche`, `blesse`).
- Produces: `PDA.game` met à jour `#calque-inspecteur` : une étiquette `<b class="etiquette">` par élément de jeu avec le texte `<balise>`, placée sur son rectangle.

- [ ] **Step 1: REQUIRED — invoke `frontend-design`** avant d'écrire le CSS ; direction fixée : univers polaire coloré (nuit bleu profond, aurores vert/turquoise/violet, neige), blocs de glace translucides avec chapeau de neige, poissons orange, liens cassés rouge-violet, interface en pastilles bleu nuit, polices système (`system-ui` pour l'interface, `Georgia, serif` pour le texte des pages).
- [ ] **Step 2: Write the failing tests** :
  - Capture d'écran de chaque niveau avant et après la prise (`tests/captures/*.png`, dossier ignoré par la revue) ; le fond de `body` diffère entre les deux.
  - `i` → nombre d'`.etiquette` = nombre d'éléments de jeu ; les étiquettes contiennent `<div>`, `<p>`, `<ul>`, `<button>`, `<span>`.
  - Fenêtre 390×844 tactile → `#tactile` visible ; maintenir `[data-touche="droite"]` 500 ms → `pingouin.x` augmente ; aucun débordement horizontal (`scrollWidth ≤ clientWidth`).
  - Fenêtre 1366×768 → `#tactile` caché.
  - Mouvement réduit (`reducedMotion: 'reduce'`) → `#vue` n'a pas d'animation de secousse.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** — pingouin dessiné en `<i>` (corps, ventre, yeux, bec, ailes, pieds ; dandinement en marche, ailes levées en saut, clignotement si `blesse`) ; poissons = `span::before` qui sortent du mot (`transform: translate(var(--dx), var(--dy))`, délais en cascade) puis s'envolent quand `mange` (le mot reste, barré) ; liens cassés = pilule avec yeux, texte « 404 » ; `hr` = rangée de pics ; `ul` = rails + barreaux ; `button` = levier qui s'enfonce ; igloo dessiné en CSS ; `#ciel` = dégradé + aurores + neige (statique si mouvement réduit), fondu à l'opacité lors de la prise ; écran titre avec le pingouin en grand, tableau des commandes, record.
- [ ] **Step 5: Run** `npm run test:e2e` → PASS. Lire les captures et corriger tout ce qui est laid, illisible ou désaligné.

---

### Task 7: Niveaux 2 et 3

**Files:**
- Modify: `index.html` (templates `#niveau-2`, `#niveau-3`)
- Modify: `tests/e2e/monde.test.mjs` (boucler sur les niveaux 1, 2, 3)

**Interfaces:**
- Consumes: `PDA.world.charger/exporter`, `analyser`.

- [ ] **Step 1: Extend the test** à `[1, 2, 3]` : poissons 6–10, accessibilité complète, polices forcées ; niveau 2 : `pics ≥ 1`, `ennemis ≥ 2`, `boutons ≥ 1` ; niveau 3 : `ennemis ≥ 4`, `boutons ≥ 2`, `hauteur ≥ 2000`, igloo dans le tiers supérieur et départ dans le tiers inférieur.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Niveau 2 « Formulaire d'inscription »** — page de formulaire crédible : lignes de champs en `div`, étiquettes en `p`, bouton « S'inscrire » qui ouvre la suite, cases d'aide, pics dans les trous, liens cassés (« Mot de passe oublié ? ») qui patrouillent.
- [ ] **Step 4: Niveau 3 « Erreur 404 : igloo introuvable »** — page 404 haute : départ en bas, montée par échelles et plateformes, au moins 2 boutons, l'igloo en haut (« Retour à l'accueil »).
- [ ] **Step 5: Run** `npm run test:e2e` → PASS ; relire les captures des trois niveaux.

---

### Task 8: README et vérification finale

**Files:**
- Create: `README.md`

- [ ] **Step 1: `README.md`** — le texte de présentation fourni par l'équipe (inchangé), puis « Comment jouer » (double-cliquer `index.html`), tableau des commandes, tableau balise → rôle, « Pour les développeurs » (`npm install`, `npm test`, `npm run test:e2e`).
- [ ] **Step 2: Run** `npm test && npm run test:e2e` → Expected: tout PASS, zéro erreur console.
- [ ] **Step 3:** Partie complète scriptée (téléportations le long d'un parcours réel des 3 niveaux) jusqu'à l'écran de victoire ; capture de l'écran de victoire.
