/* Physique pure du pingouin : aucun accès au DOM.
 * Unités : pixels logiques du monde et secondes. */
(function (racine) {
  'use strict';

  const CONST = {
    GRAVITE: 2200,
    CHUTE_MAX: 900,
    VITESSE: 260,
    ACCEL_SOL: 2400,
    ACCEL_AIR: 1500,
    FRICTION: 2600,
    SAUT: 760,
    SAUT_COUPE: 300,
    COYOTE: 0.1,
    TAMPON_SAUT: 0.12,
    VITESSE_ECHELLE: 180,
    REBOND: 520,
    VITESSE_ENNEMI: 70,
    PAS: 1 / 60,
  };

  function chevauche(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function creerCorps(x, y) {
    return { x, y, w: 34, h: 44, vx: 0, vy: 0, auSol: false, surEchelle: false, coyote: 0, tampon: 0, direction: 1 };
  }

  function approcher(valeur, cible, delta) {
    if (valeur < cible) return Math.min(valeur + delta, cible);
    if (valeur > cible) return Math.max(valeur - delta, cible);
    return valeur;
  }

  function echelleSous(corps, echelles, grimpe) {
    const centre = corps.x + corps.w / 2;
    const bas = corps.y + corps.h;
    for (const e of echelles) {
      if (centre < e.x || centre > e.x + e.w) continue;
      if (corps.y >= e.y + e.h) continue;
      if (bas > e.y + 1) return e;
      if (grimpe === 1 && bas >= e.y - 1) return e;
    }
    return null;
  }

  function avancer(corps, intention, env, dt) {
    const ev = { saute: false, atterrit: false, cogne: false };
    const etaitAuSol = corps.auSol;

    corps.coyote = corps.auSol ? CONST.COYOTE : corps.coyote - dt;
    corps.tampon = intention.sautAppuye ? CONST.TAMPON_SAUT : corps.tampon - dt;
    if (intention.dir !== 0) corps.direction = intention.dir;

    // Échelles
    const echelle = echelleSous(corps, env.echelles, intention.grimpe);
    if (!corps.surEchelle && echelle && intention.grimpe !== 0) {
      corps.surEchelle = true;
      corps.tampon = 0;
    }
    if (corps.surEchelle && !echelle) corps.surEchelle = false;

    if (corps.surEchelle) {
      corps.vx = intention.dir * CONST.VITESSE * 0.5;
      corps.vy = intention.grimpe * CONST.VITESSE_ECHELLE;
      if (corps.tampon > 0) {
        corps.surEchelle = false;
        corps.vy = -CONST.SAUT * 0.8;
        corps.tampon = 0;
        ev.saute = true;
      }
    } else {
      const cible = intention.dir * CONST.VITESSE;
      let accel = corps.auSol ? CONST.ACCEL_SOL : CONST.ACCEL_AIR;
      if (intention.dir === 0 && corps.auSol) accel = CONST.FRICTION;
      corps.vx = approcher(corps.vx, cible, accel * dt);
      corps.vy = Math.min(corps.vy + CONST.GRAVITE * dt, CONST.CHUTE_MAX);
      if (corps.tampon > 0 && corps.coyote > 0) {
        corps.vy = -CONST.SAUT;
        corps.tampon = 0;
        corps.coyote = 0;
        ev.saute = true;
      }
      if (!intention.sautTenu && corps.vy < -CONST.SAUT_COUPE) corps.vy = -CONST.SAUT_COUPE;
    }

    // Axe X
    corps.x += corps.vx * dt;
    for (const s of env.solides) {
      if (!chevauche(corps, s)) continue;
      if (corps.vx > 0) corps.x = s.x - corps.w;
      else if (corps.vx < 0) corps.x = s.x + s.w;
      corps.vx = 0;
    }
    if (corps.x < 0) { corps.x = 0; corps.vx = 0; }
    if (corps.x > env.largeur - corps.w) { corps.x = env.largeur - corps.w; corps.vx = 0; }

    // Axe Y
    const ancienBas = corps.y + corps.h;
    corps.y += corps.vy * dt;
    corps.auSol = false;
    for (const s of env.solides) {
      if (!chevauche(corps, s)) continue;
      if (corps.vy > 0) {
        corps.y = s.y - corps.h;
        corps.vy = 0;
        corps.auSol = true;
      } else if (corps.vy < 0) {
        corps.y = s.y + s.h;
        corps.vy = 0;
        ev.cogne = true;
      }
    }
    if (!corps.surEchelle && corps.vy >= 0) {
      for (const p of env.plateformes) {
        const bas = corps.y + corps.h;
        if (corps.x + corps.w <= p.x || corps.x >= p.x + p.w) continue;
        if (ancienBas <= p.y && bas >= p.y) {
          corps.y = p.y - corps.h;
          corps.vy = 0;
          corps.auSol = true;
        }
      }
    }

    // Sortie par le haut de l'échelle
    if (corps.surEchelle && echelle && intention.grimpe === -1 && corps.y + corps.h <= echelle.y) {
      corps.surEchelle = false;
      corps.y = echelle.y - corps.h;
      corps.vy = 0;
      corps.auSol = true;
    }

    if (corps.auSol && !etaitAuSol) ev.atterrit = true;
    return ev;
  }

  function patrouiller(ennemi, dt) {
    ennemi.x += ennemi.vx * dt;
    if (ennemi.x < ennemi.minX) {
      ennemi.x = ennemi.minX;
      ennemi.vx = Math.abs(ennemi.vx);
    } else if (ennemi.x + ennemi.w > ennemi.maxX) {
      ennemi.x = ennemi.maxX - ennemi.w;
      ennemi.vx = -Math.abs(ennemi.vx);
    }
  }

  const physics = { CONST, chevauche, creerCorps, avancer, patrouiller };
  racine.PDA = racine.PDA || {};
  racine.PDA.physics = physics;
  if (typeof module !== 'undefined' && module.exports) module.exports = physics;
})(typeof window !== 'undefined' ? window : globalThis);
