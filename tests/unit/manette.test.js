'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../js/manette.js');

/* Manette au format « standard » du navigateur (17 boutons, 4 axes). */
function manette({ axes = [0, 0, 0, 0], appuyes = [] } = {}) {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: appuyes.includes(i), value: appuyes.includes(i) ? 1 : 0 }));
  return { connected: true, mapping: 'standard', axes, buttons };
}

const RIEN = { gauche: false, droite: false, haut: false, bas: false, saut: false, pause: false };

test('sans manette, rien n’est appuyé', () => {
  assert.deepEqual(M.lire(null), RIEN);
  assert.deepEqual(M.lire(undefined), RIEN);
});

test('croix directionnelle', () => {
  assert.deepEqual(M.lire(manette({ appuyes: [14] })), { ...RIEN, gauche: true });
  assert.deepEqual(M.lire(manette({ appuyes: [15] })), { ...RIEN, droite: true });
  assert.deepEqual(M.lire(manette({ appuyes: [12] })), { ...RIEN, haut: true });
  assert.deepEqual(M.lire(manette({ appuyes: [13] })), { ...RIEN, bas: true });
});

test('stick gauche, avec une zone morte', () => {
  assert.deepEqual(M.lire(manette({ axes: [-0.3, 0.25, 0, 0] })), RIEN);
  assert.deepEqual(M.lire(manette({ axes: [-0.8, 0, 0, 0] })), { ...RIEN, gauche: true });
  assert.deepEqual(M.lire(manette({ axes: [0.9, 0, 0, 0] })), { ...RIEN, droite: true });
  assert.deepEqual(M.lire(manette({ axes: [0, -0.7, 0, 0] })), { ...RIEN, haut: true });
  assert.deepEqual(M.lire(manette({ axes: [0, 0.7, 0, 0] })), { ...RIEN, bas: true });
});

test('A saute, Start met en pause', () => {
  assert.deepEqual(M.lire(manette({ appuyes: [0] })), { ...RIEN, saut: true });
  assert.deepEqual(M.lire(manette({ appuyes: [9] })), { ...RIEN, pause: true });
});

test('choisir : la première manette branchée', () => {
  const m = manette();
  assert.equal(M.choisir([null, { connected: false }, m]), m);
  assert.equal(M.choisir([]), null);
  assert.equal(M.choisir(null), null);
});
