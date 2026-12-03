/* Boucle de jeu, états, score, vies, écrans et rendu. */
(function () {
  'use strict';

  const { physics, camera, score: S, world, input, audio } = window.PDA;
  const C = physics.CONST;
  const NB_NIVEAUX = 3;
  const INVINCIBLE = 1.5;
  const DUREE_PRISE = 0.9;
  const ATTENTE_INTRO = 0.7; // on laisse voir la page normale avant l'arrivée de Glaçon
  const MARGE_HUD = 60; // bande réservée au HUD en haut de l'écran (px écran)
  const RIEN = { dir: 0, grimpe: 0, sautAppuye: false, sautTenu: false };

  const $ = (id) => document.getElementById(id);
  const ui = {
    vue: $('vue'),
    monde: $('monde'),
    pingouin: $('pingouin'),
    effets: $('effets'),
    calque: $('calque-inspecteur'),
    hudNiveau: $('hud-niveau'),
    hudVies: $('hud-vies'),
    hudPoissons: $('hud-poissons'),
    hudScore: $('hud-score'),
    titre: $('ecran-titre'),
    pause: $('ecran-pause'),
    finNiveau: $('ecran-niveau'),
    victoire: $('ecran-victoire'),
    gameOver: $('ecran-gameover'),
  };

  const stockage = (() => {
    try { return window.localStorage; } catch (e) { return null; }
  })();

  const jeu = {
    etat: 'menu',
    vies: 3,
    score: 0,
    niveau: null,
    pingouin: physics.creerCorps(0, 0),
    temps: 0,
    invincible: 0,
    finIntro: 0,
    attenteIntro: 0,
    pagePrise: false,
    scoreDebutNiveau: 0,
    pages: [], // bilan de chaque page jouée, pour le partage
    cam: { x: 0, y: 0 },
    echelle: 1,
  };

  /* ---------- Écrans ---------- */

  function fermerDialogues() {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
  }

  function afficher(dialogue) {
    fermerDialogues();
    if (!dialogue.open) dialogue.showModal();
  }

  function majRecordTitre() {
    $('record-titre').textContent = S.formater(S.lireRecord(stockage));
  }

  /* ---------- HUD ---------- */

  function majHud() {
    const n = jeu.niveau;
    if (n) {
      ui.hudNiveau.textContent = `${n.numero}. ${n.nom}`;
      const pris = n.poissons.filter((p) => p.pris).length;
      ui.hudPoissons.textContent = `${pris}/${n.poissons.length}`;
    }
    ui.hudScore.textContent = S.formater(jeu.score);
    ui.hudVies.dataset.vies = String(jeu.vies);
    ui.hudVies.setAttribute('aria-label', `Vies : ${jeu.vies}`);
    [...ui.hudVies.children].forEach((c, i) => c.classList.toggle('perdu', i >= jeu.vies));
  }

  /* ---------- Effets (des éléments DOM éphémères, en coordonnées du monde) ---------- */

  function effet(classe, x, y, texte) {
    const el = document.createElement('b');
    el.className = `effet ${classe}`;
    if (texte) el.textContent = texte;
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    ui.effets.append(el);
    setTimeout(() => el.remove(), 900);
  }

  let minuteurEcrase = 0;
  function atterrir(p, vitesse) {
    if (vitesse < 250) return;
    const cl = ui.pingouin.classList;
    cl.remove('atterrit');
    void ui.pingouin.offsetWidth; // relance l'animation
    cl.add('atterrit');
    clearTimeout(minuteurEcrase);
    minuteurEcrase = setTimeout(() => cl.remove('atterrit'), 200);
    if (vitesse >= 500) {
      effet('poussiere', p.x + p.w / 2, p.y + p.h);
      audio.jouer('atterrissage');
    }
  }

  /* ---------- Niveaux ---------- */

  function replacerAuDepart() {
    const p = jeu.pingouin;
    const d = jeu.niveau.depart;
    p.x = d.x; p.y = d.y; p.vx = 0; p.vy = 0;
    p.auSol = false; p.surEchelle = false; p.coyote = 0; p.tampon = 0;
  }

  function vueMonde() {
    return { l: window.innerWidth / jeu.echelle, h: (window.innerHeight - MARGE_HUD) / jeu.echelle };
  }

  function centrePingouin() {
    const p = jeu.pingouin;
    return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
  }

  function chargerNiveau(numero) {
    fermerDialogues();
    input.reinitialiser();
    // La nouvelle page apparaît normale d'un coup (pas de dégel progressif).
    document.body.classList.add('sans-transition');
    document.body.classList.remove('prise');
    document.body.dataset.page = String(numero); // le ciel de la page : matin, coucher de soleil, nuit
    void document.body.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('sans-transition')));
    ui.vue.classList.remove('secousse');
    ui.effets.replaceChildren();
    audio.changerMusique(null); // la page normale est silencieuse ; la musique vient avec la prise
    ui.pingouin.classList.add('absent'); // Glaçon n'arrive qu'après un instant de page normale
    jeu.niveau = world.charger(numero, ui.monde);
    jeu.temps = 0;
    jeu.invincible = 0;
    jeu.pagePrise = false;
    jeu.finIntro = 0;
    jeu.attenteIntro = ATTENTE_INTRO;
    jeu.scoreDebutNiveau = jeu.score;
    replacerAuDepart();
    jeu.cam = camera.suivre(jeu.cam, centrePingouin(), vueMonde(), { l: world.LARGEUR, h: jeu.niveau.hauteur }, 1);
    jeu.etat = 'intro';
    majHud();
    majInspecteur();
  }

  function prendreLaPage() {
    jeu.pagePrise = true;
    jeu.finIntro = DUREE_PRISE;
    document.body.classList.add('prise');
    ui.vue.classList.remove('secousse');
    void ui.vue.offsetWidth; // relance l'animation
    ui.vue.classList.add('secousse');
    audio.jouer('prise');
    audio.changerMusique(jeu.niveau.numero);
  }

  function demarrer() {
    audio.deverrouiller();
    jeu.score = 0;
    jeu.vies = 3;
    jeu.pages = [];
    chargerNiveau(1);
  }

  function bilanPage(n, perdue) {
    return {
      poissons: n.poissons.filter((f) => f.pris).length,
      total: n.poissons.length,
      temps: jeu.temps,
      perdue,
    };
  }

  function finirNiveau() {
    const n = jeu.niveau;
    const bonus = S.POINTS.NIVEAU + S.bonusTemps(jeu.temps);
    jeu.score += bonus;
    jeu.pages.push(bilanPage(n, false));
    majHud();
    if (n.numero >= NB_NIVEAUX) return victoire();
    jeu.etat = 'niveauFini';
    $('fin-nom').textContent = n.nom;
    $('fin-poissons').textContent = `${n.poissons.filter((p) => p.pris).length}/${n.poissons.length}`;
    $('fin-temps').textContent = `${Math.round(jeu.temps)} s`;
    $('fin-bonus').textContent = `+${bonus}`;
    $('fin-score').textContent = S.formater(jeu.score);
    audio.changerMusique(null);
    majJournee(ui.finNiveau, n.numero);
    audio.jouer('niveau');
    afficher(ui.finNiveau);
  }

  /* Frise de la journée : pages prises, page suivante. */
  function majJournee(dialogue, prises) {
    for (const li of dialogue.querySelectorAll('.journee li')) {
      const n = Number(li.dataset.page);
      li.dataset.etat = n <= prises ? 'prise' : (n === prises + 1 ? 'suivante' : '');
    }
  }

  function bilanFinal(prefixe, dialogue, son) {
    const record = S.enregistrerRecord(stockage, jeu.score);
    $(`${prefixe}-score`).textContent = S.formater(jeu.score);
    $(`${prefixe}-record`).textContent = S.formater(Math.max(jeu.score, S.lireRecord(stockage)));
    dialogue.querySelector('.nouveau-record').hidden = !record;
    dialogue.querySelector('.partage-statut').textContent = '';
    majHud();
    audio.changerMusique(null);
    audio.jouer(son);
    afficher(dialogue);
  }

  function victoire() {
    jeu.etat = 'victoire';
    jeu.score += jeu.vies * S.POINTS.VIE;
    $('victoire-vies').textContent = `${jeu.vies} × ${S.POINTS.VIE}`;
    majJournee(ui.victoire, NB_NIVEAUX);
    bilanFinal('victoire', ui.victoire, 'victoire');
  }

  function gameOver() {
    jeu.etat = 'gameOver';
    jeu.pages.push(bilanPage(jeu.niveau, true));
    bilanFinal('gameover', ui.gameOver, 'gameover');
  }

  /* ---------- Partage du résultat ---------- */

  async function copier(texte, dialogue) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texte);
        return true;
      }
    } catch (e) { /* presse-papiers refusé : on essaie l'ancienne méthode */ }
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.readOnly = true;
    zone.className = 'copie';
    dialogue.append(zone); // dans le dialogue : le reste de la page est inerte
    zone.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    zone.remove();
    return ok;
  }

  async function partager(bouton) {
    const dialogue = bouton && bouton.closest('dialog');
    if (!dialogue) return;
    const statut = dialogue.querySelector('.partage-statut');
    const texte = S.texteDePartage({
      victoire: jeu.etat === 'victoire',
      score: jeu.score,
      nbPages: NB_NIVEAUX,
      pages: jeu.pages,
    });
    statut.textContent = '';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Penguin DOM Adventure', text: texte });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return; // le joueur a fermé la fenêtre de partage
      }
    }
    statut.textContent = (await copier(texte, dialogue))
      ? 'Résultat copié : colle-le où tu veux.'
      : 'Le navigateur bloque la copie : fais plutôt une capture d’écran.';
  }

  /* ---------- Pause ---------- */

  function mettreEnPause() {
    if (jeu.etat !== 'jeu') return;
    jeu.etat = 'pause';
    input.reinitialiser();
    audio.pauseMusique(true);
    afficher(ui.pause);
  }

  function reprendre() {
    if (jeu.etat !== 'pause') return;
    fermerDialogues();
    jeu.etat = 'jeu';
    audio.pauseMusique(false);
  }

  function basculerPause() {
    if (jeu.etat === 'jeu') mettreEnPause();
    else if (jeu.etat === 'pause') reprendre();
  }

  function recommencer() {
    jeu.score = jeu.scoreDebutNiveau;
    chargerNiveau(jeu.niveau.numero);
  }

  function retourMenu() {
    fermerDialogues();
    jeu.etat = 'menu';
    document.body.classList.remove('prise');
    document.body.dataset.page = '1';
    audio.changerMusique(null);
    ui.effets.replaceChildren();
    world.charger(1, ui.monde);
    jeu.niveau = null;
    majInspecteur();
    majRecordTitre();
    afficher(ui.titre);
  }

  /* ---------- Inspecteur ---------- */

  function basculerInspecteur() {
    document.body.classList.toggle('inspecteur');
    majInspecteur();
  }

  const etiquettesEnnemis = new Map(); // indice de l'ennemi → son étiquette

  function majInspecteur() {
    ui.calque.replaceChildren();
    etiquettesEnnemis.clear();
    if (!document.body.classList.contains('inspecteur')) return;
    const racine = ui.monde.querySelector('main.niveau');
    if (!racine) return;
    const ennemis = jeu.niveau ? jeu.niveau.ennemis.map((e) => e.el) : [];
    const elements = racine.querySelectorAll('div, p, h1, h2, h3, ul, button, span, hr, a, #igloo');
    for (const el of elements) {
      if (el.closest('.cache')) continue;
      const r = world.rectDe(el, racine);
      const b = document.createElement('b');
      b.className = 'etiquette';
      b.dataset.balise = el.tagName.toLowerCase();
      const chip = document.createElement('i');
      chip.textContent = el.id === 'igloo' ? '<figure id="igloo">' : `<${el.tagName.toLowerCase()}>`;
      b.append(chip);
      b.style.transform = `translate(${r.x}px, ${r.y}px)`;
      b.style.width = `${r.w}px`;
      b.style.height = `${r.h}px`;
      const i = ennemis.indexOf(el);
      if (i >= 0) {
        b.dataset.ennemi = String(i);
        etiquettesEnnemis.set(i, b);
      }
      ui.calque.append(b);
    }
  }

  /* ---------- Dégâts ---------- */

  function blesser() {
    if (jeu.invincible > 0 || jeu.etat !== 'jeu') return;
    jeu.vies -= 1;
    audio.jouer('degat');
    majHud();
    if (jeu.vies <= 0) return gameOver();
    jeu.invincible = INVINCIBLE;
    jeu.pingouin.vy = -400;
  }

  function tomber() {
    jeu.vies -= 1;
    audio.jouer('degat');
    majHud();
    if (jeu.vies <= 0) return gameOver();
    replacerAuDepart();
    jeu.invincible = INVINCIBLE;
  }

  /* ---------- Mise à jour (pas fixe) ---------- */

  function mettreAJourIntro(dt) {
    const n = jeu.niveau;
    if (jeu.attenteIntro > 0) { jeu.attenteIntro -= dt; return; }
    if (ui.pingouin.classList.contains('absent')) ui.pingouin.classList.remove('absent');
    const vy = jeu.pingouin.vy;
    const ev = physics.avancer(jeu.pingouin, RIEN, n, dt);
    if (ev.atterrit) atterrir(jeu.pingouin, vy);
    if (!jeu.pagePrise && (ev.atterrit || jeu.pingouin.y > n.hauteur)) {
      if (jeu.pingouin.y > n.hauteur) replacerAuDepart();
      prendreLaPage();
    }
    if (jeu.pagePrise) {
      jeu.finIntro -= dt;
      if (jeu.finIntro <= 0) {
        for (const e of n.ennemis) e.el.classList.add('sorti');
        jeu.etat = 'jeu';
      }
    }
  }

  function mettreAJourJeu(dt) {
    const n = jeu.niveau;
    const p = jeu.pingouin;
    jeu.temps += dt;
    if (jeu.invincible > 0) jeu.invincible -= dt;

    const ancienBas = p.y + p.h;
    const vy = p.vy;
    const ev = physics.avancer(p, input.lireIntention(), n, dt);
    if (ev.saute) audio.jouer('saut');
    if (ev.atterrit) atterrir(p, vy);

    if (p.auSol) {
      for (const b of n.boutons) {
        if (b.presse || b.el.closest('.cache')) continue;
        if (Math.abs(p.y + p.h - b.y) <= 2 && p.x + p.w > b.x && p.x < b.x + b.w) {
          world.actionner(n, b);
          audio.jouer('bouton');
          majInspecteur();
        }
      }
    }

    for (const f of n.poissons) {
      if (f.pris || f.el.closest('.cache') || !physics.chevauche(p, f)) continue;
      f.pris = true;
      f.el.classList.add('mange');
      effet('gain', f.x + f.w / 2, f.y, `+${S.POINTS.POISSON}`);
      jeu.score += S.POINTS.POISSON;
      audio.jouer('poisson');
      majHud();
    }

    for (const e of n.ennemis) {
      if (!e.vivant || e.el.closest('.cache')) continue;
      physics.patrouiller(e, dt);
      if (!physics.chevauche(p, e)) continue;
      if (p.vy > 0 && ancienBas <= e.y + 10) {
        e.vivant = false;
        e.el.classList.add('ecrase');
        effet('gain ennemi', e.x + e.w / 2, e.y, `+${S.POINTS.ENNEMI}`);
        jeu.score += S.POINTS.ENNEMI;
        p.vy = -C.REBOND;
        audio.jouer('ennemi');
        majHud();
      } else {
        blesser();
      }
    }
    if (jeu.etat !== 'jeu') return;

    for (const h of n.pics) if (physics.chevauche(p, h)) blesser();
    if (jeu.etat !== 'jeu') return;

    if (p.y > n.hauteur + 100) return tomber();
    if (n.igloo.w && physics.chevauche(p, n.igloo)) finirNiveau();
  }

  /* ---------- Rendu ---------- */

  function rendre(dtImage) {
    const n = jeu.niveau;
    if (!n) {
      // Menu : la page du niveau 1 est affichée en haut, centrée ; pas de pingouin.
      const v = vueMonde();
      const camX = v.l >= world.LARGEUR ? -(v.l - world.LARGEUR) / 2 : (world.LARGEUR - v.l) / 2;
      ui.monde.style.transform = `scale(${jeu.echelle}) translate(${-camX}px, ${MARGE_HUD / jeu.echelle}px)`;
      ui.pingouin.style.transform = 'translate(-999px, -999px)';
      return;
    }
    const lissage = 1 - Math.pow(0.85, Math.max(dtImage, 0) * 60);
    jeu.cam = camera.suivre(jeu.cam, centrePingouin(), vueMonde(), { l: world.LARGEUR, h: n.hauteur }, lissage);
    ui.monde.style.transform = `scale(${jeu.echelle}) translate(${-jeu.cam.x}px, ${MARGE_HUD / jeu.echelle - jeu.cam.y}px)`;

    const p = jeu.pingouin;
    ui.pingouin.style.transform = `translate(${p.x}px, ${p.y}px)`;
    const cl = ui.pingouin.classList;
    cl.toggle('marche', p.auSol && Math.abs(p.vx) > 20);
    cl.toggle('saut', !p.auSol && !p.surEchelle);
    cl.toggle('grimpe', p.surEchelle);
    cl.toggle('gauche', p.direction < 0);
    cl.toggle('blesse', jeu.invincible > 0);

    if (jeu.pagePrise) {
      n.ennemis.forEach((e, i) => {
        const decalage = `${e.x - e.ox}px ${e.y - e.oy}px`;
        e.el.style.translate = decalage;
        e.el.classList.toggle('vers-droite', e.vx > 0);
        const etiquette = etiquettesEnnemis.get(i);
        if (etiquette) {
          etiquette.style.translate = decalage;
          etiquette.classList.toggle('disparu', !e.vivant);
        }
      });
    }
  }

  let precedent = performance.now();
  let accumulateur = 0;

  function boucle(t) {
    const dt = Math.min(Math.max((t - precedent) / 1000, 0), 0.1);
    precedent = t;
    input.sonderManette();
    if (jeu.etat === 'intro' || jeu.etat === 'jeu') {
      accumulateur += dt;
      while (accumulateur >= C.PAS) {
        accumulateur -= C.PAS;
        if (jeu.etat === 'intro') mettreAJourIntro(C.PAS);
        else if (jeu.etat === 'jeu') mettreAJourJeu(C.PAS);
        else { accumulateur = 0; break; }
      }
    } else {
      accumulateur = 0;
    }
    rendre(dt);
    requestAnimationFrame(boucle);
  }

  function redimensionner() {
    jeu.echelle = camera.calculerEchelle(window.innerWidth);
    document.documentElement.style.setProperty('--echelle', String(jeu.echelle));
  }

  /* ---------- Branchements ---------- */

  const COMMANDES = {
    jouer: demarrer,
    rejouer: demarrer,
    reprendre,
    recommencer,
    menu: retourMenu,
    suivant: () => chargerNiveau(jeu.niveau.numero + 1),
    pause: basculerPause,
    son: () => majBoutonSon(audio.basculerSon()),
    inspecteur: basculerInspecteur,
    partager,
  };

  function majBoutonSon(muet) {
    const b = document.querySelector('[data-commande="son"]');
    if (!b) return;
    b.classList.toggle('muet', muet);
    b.setAttribute('aria-pressed', String(muet));
  }

  document.addEventListener('click', (e) => {
    const cible = e.target.closest('[data-commande]');
    if (!cible) return;
    const action = COMMANDES[cible.dataset.commande];
    if (!action) return;
    e.preventDefault();
    if (cible.closest('#hud')) cible.blur();
    action(cible);
  });

  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('cancel', (e) => e.preventDefault()); // Échap passe par basculerPause
  }

  input.attacher({ pause: basculerPause, inspecteur: basculerInspecteur, son: COMMANDES.son });
  input.brancherTactile(document);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') mettreEnPause();
  });
  window.addEventListener('blur', mettreEnPause);
  window.addEventListener('resize', () => { redimensionner(); majInspecteur(); });

  redimensionner();
  world.charger(1, ui.monde); // la page « normale » derrière l'écran titre
  majRecordTitre();
  majBoutonSon(audio.estMuet());
  majHud();
  afficher(ui.titre);
  requestAnimationFrame(boucle);

  jeu.demarrer = demarrer;
  jeu.basculerPause = basculerPause;
  jeu.debug = {
    teleporter(x, y) {
      const p = jeu.pingouin;
      p.x = x; p.y = y; p.vx = 0; p.vy = 0;
      p.auSol = false; p.surEchelle = false;
    },
    allerAuNiveau(numero) {
      audio.deverrouiller();
      if (!jeu.niveau) { jeu.score = 0; jeu.vies = 3; jeu.pages = []; }
      chargerNiveau(numero);
    },
  };
  window.PDA.game = jeu;
})();
