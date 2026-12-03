/* Caméra : échelle du monde et suivi du pingouin (pur, sans DOM). */
(function (racine) {
  'use strict';

  const LARGEUR_MONDE = 1200;

  function borner(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function calculerEchelle(largeurFenetre) {
    return borner(largeurFenetre / LARGEUR_MONDE, 0.5, 1.25);
  }

  function axe(cam, cible, vue, monde, centrer) {
    if (vue >= monde) return centrer ? -(vue - monde) / 2 : 0;
    return borner(cible - vue / 2, 0, monde - vue);
  }

  function suivre(cam, cible, vue, monde, lissage) {
    const viseeX = axe(cam.x, cible.x, vue.l, monde.l, true);
    const viseeY = axe(cam.y, cible.y, vue.h, monde.h, false);
    return {
      x: cam.x + (viseeX - cam.x) * lissage,
      y: cam.y + (viseeY - cam.y) * lissage,
    };
  }

  const camera = { calculerEchelle, suivre };
  racine.PDA = racine.PDA || {};
  racine.PDA.camera = camera;
  if (typeof module !== 'undefined' && module.exports) module.exports = camera;
})(typeof window !== 'undefined' ? window : globalThis);
