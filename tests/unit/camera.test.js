'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculerEchelle, suivre } = require('../../js/camera.js');

test('échelle bornée entre 0,5 et 1,25', () => {
  assert.equal(calculerEchelle(1200), 1);
  assert.equal(calculerEchelle(300), 0.5);
  assert.equal(calculerEchelle(3000), 1.25);
});

test('suit la cible et reste dans le monde', () => {
  assert.deepEqual(suivre({ x: 0, y: 0 }, { x: 600, y: 2000 }, { l: 1200, h: 700 }, { l: 1200, h: 3000 }, 1), { x: 0, y: 1650 });
  assert.deepEqual(suivre({ x: 0, y: 0 }, { x: 600, y: 2950 }, { l: 1200, h: 700 }, { l: 1200, h: 3000 }, 1), { x: 0, y: 2300 });
});

test('centre le monde quand la vue est plus large', () => {
  assert.deepEqual(suivre({ x: 0, y: 0 }, { x: 600, y: 100 }, { l: 1500, h: 700 }, { l: 1200, h: 3000 }, 1), { x: -150, y: 0 });
});

test('lissage', () => {
  assert.deepEqual(suivre({ x: 0, y: 0 }, { x: 600, y: 2000 }, { l: 1200, h: 700 }, { l: 1200, h: 3000 }, 0.5), { x: 0, y: 825 });
});

test('monde moins haut que la vue : collé en haut', () => {
  assert.deepEqual(suivre({ x: 0, y: 0 }, { x: 600, y: 300 }, { l: 1200, h: 900 }, { l: 1200, h: 600 }, 1), { x: 0, y: 0 });
});

test('vue étroite : suit en x', () => {
  assert.deepEqual(suivre({ x: 0, y: 0 }, { x: 1100, y: 0 }, { l: 600, h: 900 }, { l: 1200, h: 600 }, 1), { x: 600, y: 0 });
});
