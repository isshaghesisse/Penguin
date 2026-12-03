'use strict';
/* Planificateur (outil de test) : rejoue le vrai moteur physique (js/physics.js)
 * pour vérifier qu'un niveau peut être fini. Depuis chaque position où le pingouin
 * est posé, il essaie une palette de gestes (marcher, sauter avec ou sans élan,
 * plus ou moins longtemps, lâcher la direction en l'air, grimper, descendre).
 * Les dangers (pics, liens cassés) sont ignorés : on vérifie la géométrie. */

const P = require('../../js/physics.js');

const PAS = P.CONST.PAS;
const MAX_IMAGES = 300;
const GRILLE = 8;

function envDe(elements, largeur) {
  const vis = elements.filter((e) => !e.cache);
  const r = (e) => ({ x: e.x, y: e.y, w: e.w, h: e.h });
  const echelles = vis.filter((e) => e.type === 'echelle').map(r);
  return {
    solides: vis.filter((e) => e.type === 'solide' || e.type === 'bouton').map(r),
    plateformes: vis.filter((e) => e.type === 'plateforme').map(r)
      .concat(echelles.map((e) => ({ x: e.x, y: e.y, w: e.w, h: 1 }))),
    echelles,
    largeur,
  };
}

const intention = (dir, saut, tenu, grimpe = 0) => ({ dir, grimpe, sautAppuye: saut, sautTenu: tenu });

/* Gestes : fonction (image) → intention, ou null pour « arrêter quand posé ». */
function gestes() {
  const liste = [];
  for (const dir of [-1, 1]) {
    for (const n of [6, 18]) liste.push({ marche: n, f: (i) => (i < n ? intention(dir, false, false) : null) });
    liste.push({ f: (i) => intention(i < 120 ? dir : 0, false, false) }); // marcher jusqu'à tomber
    for (const elan of [0, 8, 16]) {
      for (const tenue of [4, 10, 40]) {
        for (const air of [dir, 0]) {
          liste.push({
            f: (i) => intention(i < elan ? dir : (i < elan + 3 ? dir : air), i === elan, i >= elan && i < elan + tenue),
          });
        }
      }
    }
  }
  for (const tenue of [10, 40]) liste.push({ f: (i) => intention(0, i === 0, i < tenue) });
  liste.push({ f: (i) => intention(0, i === 0, i < 400, -1) }); // ↑ : grimper
  liste.push({ f: () => intention(0, false, false, 1) }); // ↓ : descendre
  return liste;
}
const GESTES = gestes();

function copier(c) { return { ...c }; }

function touche(c, r) {
  return c.x < r.x + r.w && c.x + c.w > r.x && c.y < r.y + r.h && c.y + c.h > r.y;
}

/* Joue un geste ; renvoie le corps posé à la fin (ou null si chute hors du monde). */
function jouer(depart, geste, env, ctx) {
  const c = copier(depart);
  let quitteSol = false;
  for (let i = 0; i < MAX_IMAGES; i++) {
    const it = geste.f(i);
    if (it === null) return c.auSol ? c : null;
    P.avancer(c, it, env, PAS);
    for (const cible of ctx.cibles) if (!cible.vu && touche(c, cible)) cible.vu = true;
    if (c.y > ctx.hauteur + 100) return null;
    if (!c.auSol) quitteSol = true;
    if (quitteSol && c.auSol && !c.surEchelle) return c;
  }
  return c.auSol ? c : null;
}

function cle(c) {
  return `${Math.round(c.x / GRILLE)}:${Math.round(c.y)}`;
}

function explorer(elements, disposition, opts, cibles) {
  const env = envDe(elements, opts.largeur);
  const ctx = { cibles, hauteur: opts.hauteur };
  const boutons = elements.filter((e) => e.type === 'bouton' && !e.cache);
  const presses = new Set();

  const corps = P.creerCorps(disposition.depart.x, disposition.depart.y);
  const posee = jouer(corps, { f: () => intention(0, false, false) }, env, ctx);
  if (!posee) return presses;

  const vus = new Set([cle(posee)]);
  const file = [posee];
  while (file.length) {
    const etat = file.shift();
    for (const b of boutons) {
      if (Math.abs(etat.y + etat.h - b.y) <= 2 && etat.x + etat.w > b.x && etat.x < b.x + b.w) presses.add(b.i);
    }
    for (const g of GESTES) {
      const fin = jouer(etat, g, env, ctx);
      if (!fin) continue;
      fin.vx = 0; fin.vy = 0; fin.coyote = 0; fin.tampon = 0;
      const k = cle(fin);
      if (vus.has(k)) continue;
      vus.add(k);
      file.push(fin);
    }
  }
  return presses;
}

function planifier(disposition, options) {
  const opts = { largeur: 1200, hauteur: 2000, ...(options || {}) };
  const elements = disposition.elements.map((e) => ({ ...e }));
  const parIndice = new Map(elements.map((e) => [e.i, e]));
  const cibles = elements.filter((e) => e.type === 'poisson' || e.type === 'igloo')
    .map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h, el: e, vu: false }));
  const dejaPresses = new Set();

  for (;;) {
    for (const c of cibles) c.vu = false;
    const actifs = cibles.filter((c) => !c.el.cache);
    const presses = explorer(elements, disposition, opts, actifs);
    const nouveaux = [...presses].filter((i) => !dejaPresses.has(i));
    if (!nouveaux.length) break;
    for (const i of nouveaux) {
      dejaPresses.add(i);
      const b = parIndice.get(i);
      for (const j of b.cibles || []) {
        const cible = parIndice.get(j);
        if (!cible) continue;
        if (b.action === 'afficher') cible.cache = false;
        else if (b.action === 'cacher') cible.cache = true;
        else cible.cache = !cible.cache;
      }
    }
  }

  const poissons = cibles.filter((c) => c.el.type === 'poisson').map((c) => c.vu && !c.el.cache);
  const igloo = cibles.find((c) => c.el.type === 'igloo');
  return { poissons, igloo: !!(igloo && igloo.vu && !igloo.el.cache) };
}

module.exports = { planifier };
