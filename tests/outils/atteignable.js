'use strict';
/* Analyseur d'accessibilité (outil de test, non chargé par le jeu).
 * Approximation volontairement simple : on raisonne sur les hauts des éléments
 * (surfaces) et sur l'enveloppe de saut du pingouin. Il détecte les niveaux
 * grossièrement impossibles, pas les passages trop serrés. */

const LARGEUR_CORPS = 34;
const HAUTEUR_CORPS = 44;
const SURFACES = new Set(['solide', 'plateforme', 'bouton', 'echelle']);

/* Trajectoire réelle du saut (mêmes constantes que js/physics.js), avec une marge
 * de 15 % : distance horizontale parcourue avant de retomber au niveau `montee`
 * (positive vers le haut, négative pour une descente). */
const SAUT = 760;
const GRAVITE = 2200;
const VITESSE = 260;
const MARGE = 0.85;

function porteeHorizontale(montee) {
  const disc = SAUT * SAUT - 2 * GRAVITE * montee;
  if (disc < 0) return -1;
  const t = (SAUT + Math.sqrt(disc)) / GRAVITE;
  return MARGE * VITESSE * t;
}

const PLEINS = new Set(['solide', 'bouton']);

/* Zones d'appel possibles pour sauter de a vers b. Un bloc plein situé au-dessus
 * de a ne se traverse pas : on saute depuis le côté. */
function zonesDecollage(a, b) {
  if (b.x1 >= a.x2) return [[a.x2 - LARGEUR_CORPS, a.x2]];
  if (b.x2 <= a.x1) return [[a.x1, a.x1 + LARGEUR_CORPS]];
  if (b.y < a.y && PLEINS.has(b.el.type)) {
    const zones = [];
    if (a.x1 <= b.x1 - LARGEUR_CORPS) zones.push([b.x1 - LARGEUR_CORPS, b.x1]);
    if (a.x2 >= b.x2 + LARGEUR_CORPS) zones.push([b.x2, b.x2 + LARGEUR_CORPS]);
    return zones;
  }
  return [[Math.max(a.x1, b.x1), Math.min(a.x2, b.x2)]];
}

/* Un solide qui couvre la zone d'appel et arrête la tête avant la montée voulue. */
function zoneBloquee([z1, z2], a, b, dy, plafonds) {
  if (dy <= 0) return false;
  const tete = a.y - HAUTEUR_CORPS;
  return plafonds.some((t) => t !== a.el && t !== b.el
    && t.x <= z1 && t.x + t.w >= z2
    && t.y + t.h <= tete && t.y + t.h > tete - dy);
}

function lien(a, b, r, plafonds) {
  const ecart = Math.max(0, b.x1 - a.x2, a.x1 - b.x2);
  const dy = a.y - b.y;
  if (dy > r.montee) return false;
  if (ecart > porteeHorizontale(dy)) return false;
  return zonesDecollage(a, b).some((z) => !zoneBloquee(z, a, b, dy, plafonds));
}

function croise(a1, a2, b1, b2) {
  return a1 < b2 && a2 > b1;
}

/* Parties du haut de `e` où le pingouin (44 px de haut) tient debout. */
function morceauxLibres(e, plafonds) {
  let morceaux = [[e.x, e.x + e.w]];
  for (const t of plafonds) {
    if (t === e) continue;
    const basT = t.y + t.h;
    if (!(basT > e.y - HAUTEUR_CORPS && t.y < e.y)) continue;
    const suite = [];
    for (const [a, b] of morceaux) {
      if (t.x >= b || t.x + t.w <= a) { suite.push([a, b]); continue; }
      if (t.x > a) suite.push([a, t.x]);
      if (t.x + t.w < b) suite.push([t.x + t.w, b]);
    }
    morceaux = suite;
  }
  return morceaux.filter(([a, b]) => b - a >= LARGEUR_CORPS);
}

function parcourir(elements, depart, r) {
  const actifs = elements.filter((e) => !e.cache);
  const plafonds = actifs.filter((e) => e.type === 'solide' || e.type === 'bouton');
  const surfaces = [];
  for (const e of actifs) {
    if (!SURFACES.has(e.type)) continue;
    for (const [x1, x2] of morceauxLibres(e, plafonds)) surfaces.push({ el: e, x1, x2, y: e.y });
  }
  const echelles = actifs.filter((e) => e.type === 'echelle');

  const atteint = new Set();
  const premiere = surfaces
    .filter((s) => s.y > depart.y && croise(s.x1, s.x2, depart.x, depart.x + LARGEUR_CORPS))
    .sort((a, b) => a.y - b.y)[0];
  if (!premiere) return { surfaces, atteint };

  const file = [premiere];
  atteint.add(premiere);
  const ajouter = (s) => { if (!atteint.has(s)) { atteint.add(s); file.push(s); } };
  const echellesFaites = new Set();

  while (file.length) {
    const a = file.shift();
    for (const b of surfaces) if (!atteint.has(b) && lien(a, b, r, plafonds)) ajouter(b);
    for (const e of echelles) {
      if (echellesFaites.has(e)) continue;
      const accessible = [...atteint].some((s) =>
        croise(s.x1, s.x2, e.x - r.portee, e.x + e.w + r.portee) && s.y >= e.y && s.y <= e.y + e.h + r.montee);
      if (!accessible) continue;
      echellesFaites.add(e);
      for (const s of surfaces) {
        if (croise(s.x1, s.x2, e.x, e.x + e.w) && s.y >= e.y && s.y <= e.y + e.h) ajouter(s);
      }
    }
  }
  return { surfaces, atteint };
}

/* Une cible (poisson, igloo) est atteinte si l'on peut « sauter » jusqu'à son bas
 * depuis une surface atteinte, avec les mêmes règles que pour une plateforme. */
function cibleAtteinte(c, atteint, r, plafonds) {
  const t = { el: c, x1: c.x, x2: c.x + c.w, y: c.y + c.h };
  for (const s of atteint) {
    if (s.y - t.y < -5) continue;
    if (lien(s, t, r, plafonds)) return true;
  }
  return false;
}

function analyser(disposition, regles) {
  const r = { montee: 115, portee: 150, ...(regles || {}) };
  const elements = disposition.elements.map((e) => ({ ...e }));
  const parIndice = new Map(elements.map((e) => [e.i, e]));
  const presses = new Set();
  let resultat;

  for (;;) {
    resultat = parcourir(elements, disposition.depart, r);
    const nouveau = [...resultat.atteint]
      .map((s) => s.el)
      .find((e) => e.type === 'bouton' && !presses.has(e.i));
    if (!nouveau) break;
    presses.add(nouveau.i);
    for (const i of nouveau.cibles || []) {
      const cible = parIndice.get(i);
      if (!cible) continue;
      if (nouveau.action === 'afficher') cible.cache = false;
      else if (nouveau.action === 'cacher') cible.cache = true;
      else if (nouveau.action === 'basculer') cible.cache = !cible.cache;
    }
  }

  const visibles = elements.filter((e) => !e.cache);
  const plafonds = visibles.filter((e) => PLEINS.has(e.type));
  const poissons = elements.filter((e) => e.type === 'poisson')
    .map((p) => !p.cache && cibleAtteinte(p, resultat.atteint, r, plafonds));
  const igloo = visibles.find((e) => e.type === 'igloo');
  return { poissons, igloo: igloo ? cibleAtteinte(igloo, resultat.atteint, r, plafonds) : false };
}

module.exports = { analyser };
