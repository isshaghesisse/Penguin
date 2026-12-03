'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { planifier } = require('../outils/planificateur.js');

let n = 0;
const el = (type, x, y, w, h, extra = {}) => ({ i: n++, type, x, y, w, h, cache: false, ...extra });
const igloo = (s) => el('igloo', s.x + 20, s.y - 80, 80, 80);

test('saut horizontal de 120 px : faisable ; 300 px : impossible', () => {
  const a = el('solide', 0, 400, 300, 40);
  const b = el('solide', 420, 400, 300, 40);
  assert.equal(planifier({ depart: { x: 40, y: 300 }, elements: [a, b, igloo(b)] }, { hauteur: 600 }).igloo, true);
  const c = el('solide', 600, 400, 300, 40);
  assert.equal(planifier({ depart: { x: 40, y: 300 }, elements: [a, c, igloo(c)] }, { hauteur: 600 }).igloo, false);
});

test('marche de 200 px : impossible sans échelle, possible avec', () => {
  const sol = el('solide', 0, 400, 600, 40);
  const haut = el('plateforme', 300, 200, 300, 30);
  assert.equal(planifier({ depart: { x: 40, y: 300 }, elements: [sol, haut, igloo(haut)] }, { hauteur: 600 }).igloo, false);
  const ech = el('echelle', 200, 200, 100, 200);
  assert.equal(planifier({ depart: { x: 40, y: 300 }, elements: [sol, haut, ech, igloo(haut)] }, { hauteur: 600 }).igloo, true);
});

test('bouton qui révèle un pont', () => {
  const a = el('solide', 0, 400, 300, 40);
  const pont = el('plateforme', 300, 400, 300, 30, { cache: true });
  const b = el('solide', 600, 400, 300, 40);
  const bouton = el('bouton', 150, 360, 80, 40, { action: 'afficher', cibles: [pont.i] });
  const ig = igloo(b);
  assert.equal(planifier({ depart: { x: 40, y: 300 }, elements: [a, pont, b, bouton, ig] }, { hauteur: 600 }).igloo, true);
  const sansCible = el('bouton', 150, 360, 80, 40, { action: 'afficher', cibles: [] });
  assert.equal(planifier({ depart: { x: 40, y: 300 }, elements: [a, { ...pont, i: 99 }, b, sansCible, ig] }, { hauteur: 600 }).igloo, false);
});

test('poisson posé sur une plateforme atteinte', () => {
  const a = el('solide', 0, 400, 600, 40);
  const p1 = el('poisson', 300, 372, 28, 22);
  const p2 = el('poisson', 300, 100, 28, 22);
  assert.deepEqual(planifier({ depart: { x: 40, y: 300 }, elements: [a, p1, p2] }, { hauteur: 600 }).poissons, [true, false]);
});
