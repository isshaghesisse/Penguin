'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../js/musique.js');

test('fréquence des notes (MIDI → Hz)', () => {
  assert.equal(M.frequence(69), 440);
  assert.equal(M.frequence(81), 880);
  assert.ok(Math.abs(M.frequence(60) - 261.63) < 0.01);
});

test('un morceau par page, chacun avec son tempo', () => {
  assert.deepEqual(Object.keys(M.MORCEAUX).sort(), ['1', '2', '3']);
  const tempos = [1, 2, 3].map((n) => M.MORCEAUX[n].tempo);
  assert.equal(new Set(tempos).size, 3);
  assert.ok(tempos[0] > tempos[1] && tempos[1] > tempos[2], 'du matin enjoué à la nuit calme');
});

test('durée d’un pas : une croche au tempo du morceau', () => {
  assert.equal(M.dureePas({ tempo: 120 }), 0.25);
  assert.equal(M.dureePas({ tempo: 60 }), 0.5);
});

test('partition : chaque pas liste ses notes, toutes jouables et dans la boucle', () => {
  for (const n of [1, 2, 3]) {
    const m = M.MORCEAUX[n];
    const p = M.partition(m);
    assert.equal(p.length, m.longueur, `morceau ${n}`);
    let total = 0;
    p.forEach((notes, pas) => {
      for (const note of notes) {
        total += 1;
        assert.ok(['basse', 'arpege', 'melodie'].includes(note.voix), note.voix);
        assert.ok(note.midi >= 28 && note.midi <= 100, `midi ${note.midi}`);
        assert.ok(note.duree >= 1 && pas + note.duree <= m.longueur, `pas ${pas} durée ${note.duree}`);
      }
    });
    const voix = new Set(p.flat().map((x) => x.voix));
    assert.deepEqual([...voix].sort(), ['arpege', 'basse', 'melodie'], `morceau ${n}`);
    assert.ok(total >= m.longueur, `morceau ${n} trop vide : ${total} notes`);
  }
});

test('les trois morceaux ont des mélodies différentes', () => {
  const air = (n) => JSON.stringify(M.partition(M.MORCEAUX[n]).map((notes) => notes.filter((x) => x.voix === 'melodie')));
  assert.notEqual(air(1), air(2));
  assert.notEqual(air(2), air(3));
  assert.notEqual(air(1), air(3));
});
