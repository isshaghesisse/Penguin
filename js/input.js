/* Commandes : clavier (AZERTY et QWERTY), manette et boutons tactiles.
 * Les déplacements utilisent event.code (position physique : ZQSD = WASD),
 * les commandes utilisent event.key (lettre imprimée : I, M, P). */
(function (racine) {
  'use strict';

  const CODES = {
    ArrowLeft: 'gauche', KeyA: 'gauche',
    ArrowRight: 'droite', KeyD: 'droite',
    ArrowUp: 'haut', KeyW: 'haut',
    Space: 'saut',
    ArrowDown: 'bas', KeyS: 'bas',
  };

  const touches = { gauche: false, droite: false, haut: false, bas: false, saut: false };
  let sautAppuye = false;
  let rappels = {};
  const manette = racine.PDA.manette;
  let pad = manette.lire(null); // état de la manette à cette image
  let padAvant = pad; // état à l'image précédente (pour détecter les appuis)

  function appuyer(nom) {
    if ((nom === 'haut' || nom === 'saut') && !touches[nom]) sautAppuye = true;
    touches[nom] = true;
  }

  function relacher(nom) {
    touches[nom] = false;
  }

  function reinitialiser() {
    for (const k of Object.keys(touches)) touches[k] = false;
    sautAppuye = false;
  }

  function lireIntention() {
    const droite = touches.droite || pad.droite;
    const gauche = touches.gauche || pad.gauche;
    const intention = {
      dir: (droite ? 1 : 0) - (gauche ? 1 : 0),
      grimpe: (touches.haut || pad.haut) ? -1 : ((touches.bas || pad.bas) ? 1 : 0),
      sautAppuye,
      sautTenu: touches.haut || touches.saut || pad.saut,
    };
    sautAppuye = false;
    return intention;
  }

  const dialogueOuvert = () => !!document.querySelector('dialog[open]');

  /* Dans un écran : la croix passe d'un bouton à l'autre, A appuie sur le bouton choisi. */
  function naviguerEcran(dialogue, sens) {
    const choix = [...dialogue.querySelectorAll('button, summary')].filter((b) => b.offsetParent !== null);
    if (!choix.length) return;
    const i = choix.indexOf(document.activeElement);
    const suivant = choix[(i + sens + choix.length) % choix.length];
    suivant.focus({ focusVisible: true });
  }

  function validerEcran(dialogue) {
    const actif = document.activeElement;
    const cible = actif && dialogue.contains(actif) && actif.matches('button, summary')
      ? actif
      : dialogue.querySelector('.principal');
    if (cible) cible.click();
  }

  /* À appeler à chaque image : lit la manette (l'API Gamepad ne prévient pas des appuis). */
  function sonderManette() {
    let liste = null;
    try { liste = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { liste = null; }
    padAvant = pad;
    pad = manette.lire(manette.choisir(liste));
    const nouveau = (nom) => pad[nom] && !padAvant[nom];

    if (nouveau('pause') && rappels.pause) rappels.pause();
    const dialogue = document.querySelector('dialog[open]');
    if (dialogue) {
      if (nouveau('haut')) naviguerEcran(dialogue, -1);
      if (nouveau('bas')) naviguerEcran(dialogue, 1);
      if (nouveau('saut')) validerEcran(dialogue);
      return;
    }
    if (nouveau('saut')) sautAppuye = true;
  }

  function surTouche(e) {
    const nom = CODES[e.code];
    if (nom) {
      if (dialogueOuvert()) return; // laisse Espace/Entrée activer les boutons des écrans
      e.preventDefault();
      if (!e.repeat) appuyer(nom);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = (e.key || '').toLowerCase();
    if (k === 'escape' || k === 'p') {
      e.preventDefault();
      if (rappels.pause) rappels.pause();
    } else if (k === 'i') {
      if (rappels.inspecteur) rappels.inspecteur();
    } else if (k === 'm') {
      if (rappels.son) rappels.son();
    }
  }

  function surRelache(e) {
    const nom = CODES[e.code];
    if (nom) relacher(nom);
  }

  function attacher(r) {
    rappels = r || {};
    window.addEventListener('keydown', surTouche);
    window.addEventListener('keyup', surRelache);
    window.addEventListener('blur', reinitialiser);
  }

  function brancherTactile(racineEl) {
    for (const b of racineEl.querySelectorAll('[data-touche]')) {
      const nom = b.dataset.touche;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà relâché */ }
        appuyer(nom);
        b.classList.add('actif');
      });
      const fin = () => { relacher(nom); b.classList.remove('actif'); };
      b.addEventListener('pointerup', fin);
      b.addEventListener('pointercancel', fin);
      b.addEventListener('lostpointercapture', fin);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  racine.PDA = racine.PDA || {};
  racine.PDA.input = { touches, lireIntention, reinitialiser, attacher, brancherTactile, sonderManette };
})(window);
