/* Sons et musique synthétisés avec Web Audio : aucun fichier, fonctionne hors ligne. */
(function (racine) {
  'use strict';

  const CLE_SON = 'pda-son';
  const VOLUME_MUSIQUE = 0.8; // la musique reste sous les bruitages
  const AVANCE = 0.2; // secondes de musique programmées à l'avance
  const partitions = racine.PDA.musique;

  let ctx = null;
  let maitre = null;
  let muet = false;
  try { muet = racine.localStorage.getItem(CLE_SON) === 'muet'; } catch (e) { /* stockage bloqué */ }

  function deverrouiller() {
    try {
      if (!ctx) {
        const AC = racine.AudioContext || racine.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        maitre = ctx.createGain();
        maitre.gain.value = 0.55;
        maitre.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) {
      ctx = null;
    }
  }

  function note(freq, debut, duree, type, volume, glisse, sortie) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, debut);
    if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, debut + duree);
    g.gain.setValueAtTime(0.0001, debut);
    g.gain.exponentialRampToValueAtTime(volume, debut + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    o.connect(g);
    g.connect(sortie || maitre);
    o.start(debut);
    o.stop(debut + duree + 0.03);
  }

  /* Souffle de neige (bruit blanc filtré), pour l'atterrissage. */
  let neige = null;
  function bruit(debut, duree, volume, coupure) {
    if (!neige) {
      const n = Math.floor(ctx.sampleRate * 0.3);
      neige = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = neige.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = neige;
    const filtre = ctx.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = coupure;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, debut);
    g.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    source.connect(filtre);
    filtre.connect(g);
    g.connect(maitre);
    source.start(debut);
    source.stop(debut + duree + 0.02);
  }

  const melodie = (notes, pas, duree, t) =>
    notes.forEach((f, i) => note(f, t + i * pas, duree, 'triangle', 0.16));

  const SONS = {
    saut: (t) => note(330, t, 0.16, 'square', 0.06, 660),
    atterrissage: (t) => { bruit(t, 0.14, 0.25, 650); note(120, t, 0.09, 'sine', 0.09, 60); },
    poisson: (t) => { note(988, t, 0.08, 'triangle', 0.16); note(1319, t + 0.07, 0.14, 'triangle', 0.16); },
    bouton: (t) => { note(196, t, 0.07, 'square', 0.08); note(392, t + 0.07, 0.16, 'square', 0.08); },
    degat: (t) => note(320, t, 0.35, 'sawtooth', 0.1, 70),
    ennemi: (t) => note(700, t, 0.14, 'square', 0.08, 140),
    prise: (t) => { note(98, t, 0.6, 'sawtooth', 0.1, 49); note(523, t + 0.12, 0.45, 'triangle', 0.12, 1568); },
    niveau: (t) => melodie([523, 659, 784, 1047], 0.1, 0.2, t),
    victoire: (t) => melodie([523, 659, 784, 659, 784, 1047], 0.13, 0.28, t),
    gameover: (t) => melodie([392, 330, 262, 196], 0.2, 0.32, t),
  };

  function jouer(nom) {
    if (muet || !ctx || ctx.state !== 'running' || !SONS[nom]) return;
    try { SONS[nom](ctx.currentTime + 0.01); } catch (e) { /* jamais bloquant */ }
  }

  /* ---------- Musique : un morceau par page, programmé un peu à l'avance ---------- */

  let morceau = null; // numéro de page, ou null
  let enPause = false;
  let bus = null; // gain propre au morceau en cours : on le coupe pour couper la musique
  let minuteur = 0;
  let pas = 0;
  let tempsPas = 0;
  let notesJouees = 0;
  const cache = {};

  function nouveauBus() {
    bus = ctx.createGain();
    bus.gain.value = muet ? 0 : VOLUME_MUSIQUE;
    bus.connect(maitre);
    tempsPas = ctx.currentTime + 0.08;
  }

  function couperBus() {
    if (!bus) return;
    const ancien = bus;
    bus = null;
    try {
      const t = ctx.currentTime;
      ancien.gain.cancelScheduledValues(t);
      ancien.gain.setValueAtTime(ancien.gain.value, t);
      ancien.gain.linearRampToValueAtTime(0, t + 0.12);
    } catch (e) { /* déjà coupé */ }
    setTimeout(() => ancien.disconnect(), 400);
  }

  function programmer() {
    if (!ctx || morceau === null || enPause || ctx.state !== 'running') return;
    try {
      if (!bus) nouveauBus();
      const m = partitions.MORCEAUX[morceau];
      const p = cache[morceau] || (cache[morceau] = partitions.partition(m));
      const d = partitions.dureePas(m);
      if (tempsPas < ctx.currentTime) tempsPas = ctx.currentTime + 0.05; // après un onglet en veille
      while (tempsPas < ctx.currentTime + AVANCE) {
        for (const n of p[pas]) {
          const v = m.voix[n.voix];
          note(partitions.frequence(n.midi), tempsPas, n.duree * d * 0.95, v.onde, v.volume, 0, bus);
          notesJouees += 1;
        }
        pas = (pas + 1) % m.longueur;
        tempsPas += d;
      }
    } catch (e) { /* jamais bloquant */ }
  }

  function arreterMinuteur() {
    clearInterval(minuteur);
    minuteur = 0;
  }

  function demarrerMinuteur() {
    arreterMinuteur();
    minuteur = setInterval(programmer, 50);
    programmer();
  }

  /* Joue le morceau de la page `numero` depuis le début ; null coupe la musique. */
  function changerMusique(numero) {
    arreterMinuteur();
    couperBus();
    morceau = partitions && partitions.MORCEAUX[numero] ? numero : null;
    enPause = false;
    pas = 0;
    if (morceau !== null) demarrerMinuteur();
  }

  function pauseMusique(pause) {
    if (morceau === null || pause === enPause) return;
    enPause = pause;
    if (pause) {
      arreterMinuteur();
      couperBus();
    } else {
      demarrerMinuteur();
    }
  }

  function etatMusique() {
    return { morceau, joue: morceau !== null && !enPause, notes: notesJouees, contexte: ctx ? ctx.state : 'absent' };
  }

  function basculerSon() {
    muet = !muet;
    try { racine.localStorage.setItem(CLE_SON, muet ? 'muet' : 'actif'); } catch (e) { /* stockage bloqué */ }
    if (bus) {
      try { bus.gain.setTargetAtTime(muet ? 0 : VOLUME_MUSIQUE, ctx.currentTime, 0.04); } catch (e) { /* rien */ }
    }
    return muet;
  }

  racine.PDA = racine.PDA || {};
  racine.PDA.audio = {
    deverrouiller, jouer, basculerSon, estMuet: () => muet,
    changerMusique, pauseMusique, etatMusique,
  };
})(window);
