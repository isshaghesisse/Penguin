'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../js/score.js');

function stockageMemoire() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('points du barème', () => {
  assert.deepEqual(S.POINTS, { POISSON: 100, ENNEMI: 50, NIVEAU: 1000, VIE: 200 });
  assert.equal(S.CLE_RECORD, 'pda-meilleur-score');
});

test('bonus de temps', () => {
  assert.equal(S.bonusTemps(30), 600);
  assert.equal(S.bonusTemps(120), 0);
  assert.equal(S.bonusTemps(0), 900);
});

test('texte de partage : victoire, une ligne par page', () => {
  const texte = S.texteDePartage({
    victoire: true,
    score: 12345,
    nbPages: 3,
    pages: [
      { poissons: 8, total: 8, temps: 41.2 },
      { poissons: 6, total: 8, temps: 58 },
      { poissons: 7, total: 8, temps: 95.6 },
    ],
  });
  assert.equal(texte, [
    '🐧 Penguin DOM Adventure',
    'Glaçon a pris les 3 pages !',
    'Page 1 🧊 🐟 8/8 ⏱ 41 s',
    'Page 2 🧊 🐟 6/8 ⏱ 58 s',
    'Page 3 🧊 🐟 7/8 ⏱ 96 s',
    'Score 012345',
  ].join('\n'));
});

test('texte de partage : Game Over, la page perdue est marquée', () => {
  const texte = S.texteDePartage({
    victoire: false,
    score: 1900,
    nbPages: 3,
    pages: [
      { poissons: 8, total: 8, temps: 41 },
      { poissons: 2, total: 8, temps: 20, perdue: true },
    ],
  });
  assert.equal(texte, [
    '🐧 Penguin DOM Adventure',
    'Glaçon a pris 1 page sur 3.',
    'Page 1 🧊 🐟 8/8 ⏱ 41 s',
    'Page 2 💥 🐟 2/8',
    'Score 001900',
  ].join('\n'));
  assert.match(S.texteDePartage({ victoire: false, score: 0, nbPages: 3, pages: [] }), /a pris 0 page sur 3\./);
  assert.match(S.texteDePartage({
    victoire: false, score: 0, nbPages: 3,
    pages: [{ poissons: 0, total: 8, temps: 9 }, { poissons: 0, total: 8, temps: 9 }],
  }), /a pris 2 pages sur 3\./);
});

test('formater sur 6 chiffres', () => {
  assert.equal(S.formater(1200), '001200');
  assert.equal(S.formater(0), '000000');
});

test('record : lecture et enregistrement', () => {
  const s = stockageMemoire();
  assert.equal(S.lireRecord(s), 0);
  assert.equal(S.lireRecord({ getItem: () => 'abc' }), 0);
  assert.equal(S.enregistrerRecord(s, 500), true);
  assert.equal(S.lireRecord(s), 500);
  assert.equal(S.enregistrerRecord(s, 300), false);
  assert.equal(S.lireRecord(s), 500);
});

test('stockage bloqué ou absent : aucune exception', () => {
  const casse = { getItem() { throw new Error('bloqué'); }, setItem() { throw new Error('bloqué'); } };
  assert.equal(S.lireRecord(casse), 0);
  assert.doesNotThrow(() => S.enregistrerRecord(casse, 900));
  assert.equal(S.lireRecord(null), 0);
  assert.doesNotThrow(() => S.enregistrerRecord(undefined, 900));
});
