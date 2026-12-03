'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyser } = require('../outils/atteignable.js');

let n = 0;
const el = (type, x, y, w, h, extra = {}) => ({ i: n++, type, x, y, w, h, cache: false, ...extra });
const igloo = (surface) => el('igloo', surface.x + 10, surface.y - 80, 80, 80);

test('deux plateformes proches : igloo atteint ; trop loin : non', () => {
  const a = el('solide', 0, 400, 300, 40);
  const b = el('plateforme', 400, 400, 300, 40);
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, b, igloo(b)] }).igloo, true);
  const c = el('plateforme', 520, 400, 300, 40);
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, c, igloo(c)] }).igloo, false);
});

test('marche de 150 px : impossible sans échelle, possible avec', () => {
  const sol = el('solide', 0, 400, 400, 40);
  const haut = el('plateforme', 200, 250, 300, 30);
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [sol, haut, igloo(haut)] }).igloo, false);
  const ech = el('echelle', 150, 250, 60, 150);
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [sol, haut, ech, igloo(haut)] }).igloo, true);
});

test('pont caché révélé par un bouton atteignable', () => {
  const a = el('solide', 0, 400, 300, 40);
  const pont = el('plateforme', 300, 400, 300, 30, { cache: true });
  const b = el('solide', 700, 400, 300, 40);
  const bouton = el('bouton', 200, 370, 60, 30, { action: 'afficher', cibles: [pont.i] });
  const ig = igloo(b);
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, pont, b, bouton, ig] }).igloo, true);
  const boutonLoin = el('bouton', 200, 100, 60, 30, { action: 'afficher', cibles: [pont.i] });
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, pont, b, boutonLoin, ig] }).igloo, false);
});

test('bouton qui cache un mur', () => {
  const a = el('solide', 0, 400, 1200, 40);
  const bouton = el('bouton', 100, 370, 60, 30, { action: 'cacher', cibles: [] });
  const res = analyser({ depart: { x: 50, y: -60 }, elements: [a, bouton] });
  assert.equal(res.igloo, false);
});

test('poissons : posé au-dessus d’une plateforme atteinte oui, flottant très haut non', () => {
  const a = el('solide', 0, 400, 600, 40);
  const p1 = el('poisson', 100, 400 - 28, 28, 22);
  const p2 = el('poisson', 300, 50, 28, 22);
  const res = analyser({ depart: { x: 50, y: -60 }, elements: [a, p1, p2] });
  assert.deepEqual(res.poissons, [true, false]);
});

test('surface couverte par un solide trop bas : non utilisable', () => {
  const sol = el('solide', 0, 400, 600, 40);
  const toit = el('solide', 0, 300, 600, 70); // dégagement 30 px < 44
  const p = el('poisson', 300, 400 - 28, 28, 22);
  const res = analyser({ depart: { x: 50, y: 350 }, elements: [sol, toit, p] });
  assert.deepEqual(res.poissons, [false]);
  const toitHaut = el('solide', 0, 250, 600, 70); // dégagement 80 px
  const p2 = el('poisson', 300, 400 - 28, 28, 22);
  const res2 = analyser({ depart: { x: 50, y: 350 }, elements: [sol, toitHaut, p2] });
  assert.deepEqual(res2.poissons, [true]);
});

test('une plateforme au-dessus ne bloque pas (on la traverse)', () => {
  const sol = el('solide', 0, 400, 600, 40);
  const div = el('plateforme', 0, 330, 600, 40);
  const p = el('poisson', 300, 400 - 28, 28, 22);
  const res = analyser({ depart: { x: 50, y: 350 }, elements: [sol, div, p] });
  assert.deepEqual(res.poissons, [true]);
});

test('portée réaliste : monter de 100 px réduit l’écart franchissable', () => {
  const a = el('solide', 0, 400, 300, 40);
  const loin = el('plateforme', 440, 300, 300, 30); // écart 140, montée 100 : impossible en vrai
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, loin, igloo(loin)] }).igloo, false);
  const proche = el('plateforme', 390, 300, 300, 30); // écart 90, montée 100 : possible
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, proche, igloo(proche)] }).igloo, true);
});

test('portée en descente : plus large mais pas infinie', () => {
  const a = el('solide', 0, 400, 300, 40);
  const bas = el('plateforme', 480, 600, 300, 30); // écart 180, descente 200 : possible
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, bas, igloo(bas)] }).igloo, true);
  const tropLoin = el('plateforme', 560, 600, 300, 30); // écart 260 : impossible
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, tropLoin, igloo(tropLoin)] }).igloo, false);
});

test('plafond au-dessus du point d’appel : le saut se cogne', () => {
  const a = el('solide', 0, 400, 300, 40);
  const b = el('plateforme', 330, 310, 300, 30); // montée 90, écart 30
  assert.equal(analyser({ depart: { x: 50, y: -60 }, elements: [a, b, igloo(b)] }).igloo, true);
  const toit = el('solide', 0, 300, 330, 40); // couvre tout le sol ; bas à 340 : la tête (356) ne monte que de 16 px
  assert.equal(analyser({ depart: { x: 50, y: 350 }, elements: [a, b, toit, igloo(b)] }).igloo, false);
});

test('on ne traverse pas un bloc plein par en dessous, on le contourne', () => {
  const a = el('solide', 0, 400, 300, 40);
  const bloc = el('solide', 100, 300, 100, 40); // juste au-dessus du milieu de a, on peut monter par le côté
  assert.equal(analyser({ depart: { x: 20, y: -60 }, elements: [a, bloc, igloo(bloc)] }).igloo, true);
  const large = el('solide', 0, 300, 300, 40); // couvre a entièrement : impossible
  assert.equal(analyser({ depart: { x: 20, y: 350 }, elements: [a, large, igloo(large)] }).igloo, false);
});
