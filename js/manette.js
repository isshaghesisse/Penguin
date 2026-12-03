/* Manette (Gamepad API, disposition « standard ») → boutons du jeu (pur, sans DOM).
 * Croix ou stick gauche : se déplacer et grimper. A : sauter / valider. Start : pause. */
(function (racine) {
  'use strict';

  const ZONE_MORTE = 0.5;
  const B = { A: 0, START: 9, HAUT: 12, BAS: 13, GAUCHE: 14, DROITE: 15 };

  function appuye(pad, i) {
    const b = pad.buttons && pad.buttons[i];
    return !!b && (b.pressed || b.value > 0.5);
  }

  function axe(pad, i) {
    const v = pad.axes && pad.axes[i];
    return typeof v === 'number' ? v : 0;
  }

  function lire(pad) {
    if (!pad) return { gauche: false, droite: false, haut: false, bas: false, saut: false, pause: false };
    const x = axe(pad, 0);
    const y = axe(pad, 1);
    return {
      gauche: appuye(pad, B.GAUCHE) || x < -ZONE_MORTE,
      droite: appuye(pad, B.DROITE) || x > ZONE_MORTE,
      haut: appuye(pad, B.HAUT) || y < -ZONE_MORTE,
      bas: appuye(pad, B.BAS) || y > ZONE_MORTE,
      saut: appuye(pad, B.A),
      pause: appuye(pad, B.START),
    };
  }

  function choisir(liste) {
    if (!liste) return null;
    for (const pad of liste) if (pad && pad.connected) return pad;
    return null;
  }

  const manette = { ZONE_MORTE, lire, choisir };
  racine.PDA = racine.PDA || {};
  racine.PDA.manette = manette;
  if (typeof module !== 'undefined' && module.exports) module.exports = manette;
})(typeof window !== 'undefined' ? window : globalThis);
