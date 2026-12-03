/* Barème, bonus et meilleur score (pur ; le stockage est injecté). */
(function (racine) {
  'use strict';

  const POINTS = { POISSON: 100, ENNEMI: 50, NIVEAU: 1000, VIE: 200 };
  const CLE_RECORD = 'pda-meilleur-score';

  function bonusTemps(secondes) {
    return Math.max(0, Math.round((90 - secondes) * 10));
  }

  function lireRecord(stockage) {
    try {
      const n = parseInt(stockage.getItem(CLE_RECORD), 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (e) {
      return 0;
    }
  }

  function enregistrerRecord(stockage, score) {
    if (score <= lireRecord(stockage)) return false;
    try {
      stockage.setItem(CLE_RECORD, String(score));
    } catch (e) {
      /* stockage indisponible : le record reste valable pour cette partie */
    }
    return true;
  }

  function formater(n) {
    return String(Math.max(0, Math.round(n))).padStart(6, '0');
  }

  /* Résultat à partager (une ligne par page jouée), sans URL : le jeu marche hors ligne.
   * pages : [{ poissons, total, temps, perdue? }] */
  function texteDePartage({ victoire, score: points, nbPages, pages }) {
    const prises = pages.filter((p) => !p.perdue).length;
    const resume = victoire
      ? `Glaçon a pris les ${nbPages} pages !`
      : `Glaçon a pris ${prises} page${prises > 1 ? 's' : ''} sur ${nbPages}.`;
    const lignes = pages.map((p, i) => (p.perdue
      ? `Page ${i + 1} 💥 🐟 ${p.poissons}/${p.total}`
      : `Page ${i + 1} 🧊 🐟 ${p.poissons}/${p.total} ⏱ ${Math.round(p.temps)} s`));
    return ['🐧 Penguin DOM Adventure', resume, ...lignes, `Score ${formater(points)}`].join('\n');
  }

  const score = { POINTS, CLE_RECORD, bonusTemps, lireRecord, enregistrerRecord, formater, texteDePartage };
  racine.PDA = racine.PDA || {};
  racine.PDA.score = score;
  if (typeof module !== 'undefined' && module.exports) module.exports = score;
})(typeof window !== 'undefined' ? window : globalThis);
