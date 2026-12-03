'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../js/physics.js');

const PAS = P.CONST.PAS;
const RIEN = { dir: 0, grimpe: 0, sautAppuye: false, sautTenu: false };
const env = (o = {}) => ({ solides: [], plateformes: [], echelles: [], largeur: 1200, ...o });

function simuler(corps, intention, e, secondes) {
  const n = Math.round(secondes / PAS);
  let dernier;
  for (let i = 0; i < n; i++) {
    const it = typeof intention === 'function' ? intention(i) : intention;
    dernier = P.avancer(corps, it, e, PAS);
  }
  return dernier;
}

function poseSur(y, x = 100) {
  const c = P.creerCorps(x, y - 44);
  c.auSol = true;
  return c;
}

test('tombe et se pose sur un solide', () => {
  const c = P.creerCorps(100, 0);
  simuler(c, RIEN, env({ solides: [{ x: 0, y: 200, w: 400, h: 40 }] }), 1);
  assert.equal(c.y, 156);
  assert.equal(c.auSol, true);
  assert.equal(c.vy, 0);
});

test('traverse une plateforme par en dessous puis s’y pose', () => {
  const c = poseSur(400);
  const e = env({ solides: [{ x: 0, y: 400, w: 400, h: 40 }], plateformes: [{ x: 0, y: 300, w: 400, h: 30 }] });
  simuler(c, (i) => ({ dir: 0, grimpe: 0, sautAppuye: i === 0, sautTenu: true }), e, 1.5);
  assert.equal(c.y, 256);
  assert.equal(c.auSol, true);
});

test('ne traverse pas un solide par en dessous', () => {
  const c = poseSur(400);
  const e = env({ solides: [{ x: 0, y: 400, w: 400, h: 40 }, { x: 0, y: 300, w: 400, h: 30 }] });
  let cogne = false;
  let minY = Infinity;
  for (let i = 0; i < 90; i++) {
    const ev = P.avancer(c, { dir: 0, grimpe: 0, sautAppuye: i === 0, sautTenu: true }, e, PAS);
    if (ev.cogne) cogne = true;
    minY = Math.min(minY, c.y);
  }
  assert.equal(cogne, true);
  assert.ok(minY >= 330, `minY=${minY}`);
});

test('mur bloque le déplacement horizontal', () => {
  const c = poseSur(400, 100);
  const e = env({ solides: [{ x: 0, y: 400, w: 600, h: 40 }, { x: 200, y: 200, w: 40, h: 200 }] });
  simuler(c, { dir: 1, grimpe: 0, sautAppuye: false, sautTenu: false }, e, 1);
  assert.equal(c.x, 166);
});

function hauteurDeSaut(tenirPas) {
  const c = poseSur(400);
  const e = env({ solides: [{ x: 0, y: 400, w: 600, h: 40 }] });
  let minY = c.y;
  for (let i = 0; i < 90; i++) {
    P.avancer(c, { dir: 0, grimpe: 0, sautAppuye: i === 0, sautTenu: i < tenirPas }, e, PAS);
    minY = Math.min(minY, c.y);
  }
  return 356 - minY;
}

test('saut complet monte d’environ 131 px, saut relâché bien moins', () => {
  const complet = hauteurDeSaut(1000);
  assert.ok(complet >= 120 && complet <= 140, `complet=${complet}`);
  const court = hauteurDeSaut(1);
  assert.ok(court < 60, `court=${court}`);
});

function sautApresBord(delai) {
  // plateforme qui s'arrête à x=200 ; le corps marche vers la droite et dépasse le bord
  const e = env({ solides: [{ x: 0, y: 400, w: 200, h: 40 }] });
  const c = poseSur(400, 160);
  c.vx = P.CONST.VITESSE;
  const attente = Math.round(delai / PAS);
  let quitte = null;
  for (let i = 0; i < 120; i++) {
    const appuie = quitte !== null && i === quitte + attente;
    const ev = P.avancer(c, { dir: 1, grimpe: 0, sautAppuye: appuie, sautTenu: true }, e, PAS);
    if (quitte === null && !c.auSol) quitte = i;
    if (ev.saute) return true;
  }
  return false;
}

test('coyote : saut accepté 0,08 s après le bord, refusé après 0,15 s', () => {
  assert.equal(sautApresBord(0.08), true);
  assert.equal(sautApresBord(0.15), false);
});

test('tampon : saut appuyé 0,1 s avant l’atterrissage est exécuté', () => {
  const e = env({ solides: [{ x: 0, y: 400, w: 600, h: 40 }] });
  const c = P.creerCorps(100, 200);
  let appui = null;
  let saute = false;
  for (let i = 0; i < 120; i++) {
    // instant où le corps touchera le sol dans ~0,1 s : on vise bas proche du sol
    let appuie = false;
    if (appui === null && c.vy > 0 && c.y + c.h + c.vy * 0.1 >= 400) { appui = i; appuie = true; }
    const ev = P.avancer(c, { dir: 0, grimpe: 0, sautAppuye: appuie, sautTenu: true }, e, PAS);
    if (ev.saute) { saute = true; break; }
  }
  assert.notEqual(appui, null);
  assert.equal(saute, true);
});

const ECHELLE = { x: 100, y: 100, w: 60, h: 300 };
const envEchelle = () => env({
  solides: [{ x: 0, y: 400, w: 600, h: 40 }],
  plateformes: [{ x: 100, y: 100, w: 60, h: 1 }],
  echelles: [ECHELLE],
});

test('échelle : grimpe=-1 monte sans gravité, sortie par le haut posé sur le haut de l’échelle', () => {
  const c = poseSur(400, 113);
  const e = envEchelle();
  P.avancer(c, { dir: 0, grimpe: -1, sautAppuye: true, sautTenu: true }, e, PAS);
  assert.equal(c.surEchelle, true);
  assert.ok(c.vy < 0);
  simuler(c, { dir: 0, grimpe: -1, sautAppuye: false, sautTenu: true }, e, 3);
  assert.equal(c.y, 56);
  assert.equal(c.auSol, true);
  assert.equal(c.surEchelle, false);
});

test('échelle : depuis le haut, grimpe=+1 redescend à travers la plateforme', () => {
  const c = poseSur(100, 113);
  const e = envEchelle();
  simuler(c, RIEN, e, 0.2);
  assert.equal(c.y, 56);
  simuler(c, { dir: 0, grimpe: 1, sautAppuye: false, sautTenu: false }, e, 0.5);
  assert.ok(c.y > 100, `y=${c.y}`);
  assert.equal(c.surEchelle, true);
});

test('bords du monde : x reste dans [0, largeur - w]', () => {
  const e = env({ solides: [{ x: 0, y: 400, w: 1200, h: 40 }] });
  const c = poseSur(400, 20);
  simuler(c, { dir: -1, grimpe: 0, sautAppuye: false, sautTenu: false }, e, 1);
  assert.equal(c.x, 0);
  const d = poseSur(400, 1100);
  simuler(d, { dir: 1, grimpe: 0, sautAppuye: false, sautTenu: false }, e, 1);
  assert.equal(d.x, 1200 - 34);
});

test('patrouiller fait demi-tour aux bornes', () => {
  const en = { x: 0, y: 0, w: 30, h: 30, vx: -70, minX: 0, maxX: 200 };
  P.patrouiller(en, PAS);
  assert.ok(en.vx > 0);
  assert.equal(en.x, 0);
  for (let i = 0; i < 240; i++) P.patrouiller(en, PAS);
  assert.ok(en.x + en.w <= 200);
  assert.ok(en.vx < 0 || en.x + en.w < 200);
  let demiTour = false;
  for (let i = 0; i < 400; i++) { P.patrouiller(en, PAS); if (en.vx < 0) demiTour = true; }
  assert.equal(demiTour, true);
});

test('chevauche est strict : se toucher ne compte pas', () => {
  assert.equal(P.chevauche({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), false);
  assert.equal(P.chevauche({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 10, h: 10 }), true);
});
