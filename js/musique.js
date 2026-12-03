/* Musique de fond : une partition par page (pur, sans Web Audio ; audio.js la joue).
 * Un pas = une croche. Chaque morceau tourne en boucle sur `longueur` pas :
 * 8 accords de 8 pas, une basse, un arpège et une mélodie (notes MIDI, 60 = do central). */
(function (racine) {
  'use strict';

  // Accords (notes MIDI). Les 4 accords sont joués deux fois : partie A puis partie B de la mélodie.
  const DO = [60, 64, 67], SOL = [55, 59, 62], LAm = [57, 60, 64], FA = [53, 57, 60];
  const FA7 = [53, 57, 60, 64], MIm7 = [52, 55, 59, 62], REm7 = [50, 53, 57, 60], DO7 = [48, 52, 55, 59];
  const REm = [50, 53, 57], SIb = [46, 50, 53], DOn = [48, 52, 55], LAmn = [45, 48, 52];
  const deuxFois = (a) => a.concat(a);

  const MORCEAUX = {
    // Page 1, le matin : enjoué, do majeur (do, sol, la mineur, fa)
    1: {
      nom: 'matin',
      tempo: 116,
      longueur: 64,
      accords: deuxFois([DO, SOL, LAm, FA]),
      basse: { pas: [0, 4], duree: 3, octave: -12 },
      arpege: { motif: [0, 1, 2, 1], pas: 1, octave: 0 },
      voix: {
        basse: { onde: 'triangle', volume: 0.1 },
        arpege: { onde: 'square', volume: 0.016 },
        melodie: { onde: 'triangle', volume: 0.085 },
      },
      melodie: [
        [0, 76, 2], [2, 79, 2], [4, 81, 1], [5, 79, 1], [6, 76, 2],
        [8, 74, 2], [10, 79, 2], [12, 74, 1], [13, 76, 1], [14, 74, 2],
        [16, 72, 2], [18, 76, 2], [20, 81, 2], [22, 79, 2],
        [24, 81, 2], [26, 79, 1], [27, 77, 1], [28, 76, 2], [30, 74, 2],
        [32, 84, 3], [35, 81, 1], [36, 79, 2], [38, 76, 2],
        [40, 79, 2], [42, 74, 2], [44, 79, 1], [45, 81, 1], [46, 79, 2],
        [48, 76, 2], [50, 81, 2], [52, 84, 2], [54, 81, 2],
        [56, 77, 2], [58, 76, 2], [60, 74, 2], [62, 72, 2],
      ],
    },
    // Page 2, le soir : doux et nostalgique, accords de septième qui descendent
    2: {
      nom: 'soir',
      tempo: 92,
      longueur: 64,
      accords: deuxFois([FA7, MIm7, REm7, DO7]),
      basse: { pas: [0], duree: 6, octave: -12 },
      arpege: { motif: [0, 1, 2, 3, 2, 1], pas: 1, octave: 0 },
      voix: {
        basse: { onde: 'triangle', volume: 0.1 },
        arpege: { onde: 'triangle', volume: 0.035 },
        melodie: { onde: 'sine', volume: 0.09 },
      },
      melodie: [
        [0, 76, 3], [3, 72, 1], [4, 69, 4],
        [8, 74, 3], [11, 71, 1], [12, 67, 4],
        [16, 72, 3], [19, 69, 1], [20, 65, 4],
        [24, 76, 2], [26, 74, 2], [28, 71, 4],
        [32, 81, 3], [35, 79, 1], [36, 76, 4],
        [40, 79, 3], [43, 76, 1], [44, 74, 4],
        [48, 77, 3], [51, 76, 1], [52, 72, 4],
        [56, 71, 2], [58, 72, 2], [60, 74, 4],
      ],
    },
    // Page 3, la nuit d'aurore : calme et mystérieux, ré mineur, arpèges en cloches
    3: {
      nom: 'nuit',
      tempo: 80,
      longueur: 64,
      accords: deuxFois([REm, SIb, DOn, LAmn]),
      basse: { pas: [0], duree: 8, octave: 0 },
      arpege: { motif: [0, 1, 2, 3], pas: 2, octave: 12 },
      voix: {
        basse: { onde: 'sine', volume: 0.11 },
        arpege: { onde: 'sine', volume: 0.04 },
        melodie: { onde: 'triangle', volume: 0.065 },
      },
      melodie: [
        [0, 69, 3], [3, 74, 1], [4, 77, 4],
        [8, 77, 2], [10, 74, 2], [12, 70, 4],
        [16, 76, 3], [19, 72, 1], [20, 79, 4],
        [24, 76, 4], [28, 72, 2], [30, 69, 2],
        [32, 81, 4], [36, 77, 2], [38, 74, 2],
        [40, 74, 4], [44, 77, 2], [46, 74, 2],
        [48, 79, 4], [52, 76, 2], [54, 72, 2],
        [56, 72, 2], [58, 76, 2], [60, 69, 4],
      ],
    },
  };

  function frequence(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function dureePas(morceau) {
    return 60 / morceau.tempo / 2;
  }

  /* Pour chaque pas de la boucle, les notes qui y commencent : [{ voix, midi, duree (en pas) }]. */
  function partition(m) {
    const pas = Array.from({ length: m.longueur }, () => []);
    const parAccord = m.longueur / m.accords.length;
    m.accords.forEach((accord, i) => {
      const debut = i * parAccord;
      for (const p of m.basse.pas) {
        pas[debut + p].push({ voix: 'basse', midi: accord[0] + m.basse.octave, duree: Math.min(m.basse.duree, parAccord - p) });
      }
      for (let k = 0, j = 0; k < parAccord; k += m.arpege.pas, j += 1) {
        const indice = m.arpege.motif[j % m.arpege.motif.length];
        const midi = accord[indice % accord.length] + 12 * Math.floor(indice / accord.length) + m.arpege.octave;
        pas[debut + k].push({ voix: 'arpege', midi, duree: m.arpege.pas });
      }
    });
    for (const [p, midi, duree] of m.melodie) pas[p].push({ voix: 'melodie', midi, duree });
    return pas;
  }

  const musique = { MORCEAUX, frequence, dureePas, partition };
  racine.PDA = racine.PDA || {};
  racine.PDA.musique = musique;
  if (typeof module !== 'undefined' && module.exports) module.exports = musique;
})(typeof window !== 'undefined' ? window : globalThis);
