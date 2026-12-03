/* Le monde : transforme le HTML d'un niveau en géométrie de jeu.
 * Rôles des balises (uniquement dans main.niveau) :
 *   div → plateforme · p, h1, h2, h3, button → solide · ul → échelle
 *   span → poisson · hr → pics · a → lien cassé · #igloo → arrivée */
(function (racine) {
  'use strict';

  const LARGEUR = 1200;
  const SEL_BLOC = 'p,div,h1,h2,h3';
  const SEL_SOLIDE = 'p,h1,h2,h3,button';
  const POISSON = { w: 28, h: 22, marge: 6 };

  function vitesseEnnemi() {
    return (racine.PDA && racine.PDA.physics) ? racine.PDA.physics.CONST.VITESSE_ENNEMI : 70;
  }

  /* Rectangle d'un élément dans le repère du niveau, sans tenir compte des transform. */
  function rectDe(el, racineEl) {
    let x = 0;
    let y = 0;
    let n = el;
    while (n && n !== racineEl) {
      x += n.offsetLeft;
      y += n.offsetTop;
      const parent = n.offsetParent;
      if (parent && parent !== racineEl) {
        x += parent.clientLeft;
        y += parent.clientTop;
      }
      n = parent;
    }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }

  const visible = (e) => !e.closest('.cache');

  function rects(niveau, selecteur) {
    return [...niveau.el.querySelectorAll(selecteur)].filter(visible).map((e) => rectDe(e, niveau.el));
  }

  function rafraichir(niveau) {
    niveau.echelles = rects(niveau, 'ul');
    niveau.solides = rects(niveau, SEL_SOLIDE);
    niveau.plateformes = rects(niveau, 'div').concat(niveau.echelles.map((e) => ({ x: e.x, y: e.y, w: e.w, h: 1 })));
    niveau.pics = rects(niveau, 'hr');
  }

  function lirePoissons(el) {
    return [...el.querySelectorAll('span')].map((span) => {
      const bloc = span.closest(SEL_BLOC);
      const rs = rectDe(span, el);
      const rb = bloc ? rectDe(bloc, el) : rs;
      const centre = rs.x + rs.w / 2 - POISSON.w / 2;
      const x = Math.round(Math.min(Math.max(centre, rb.x), rb.x + rb.w - POISSON.w));
      const y = rb.y - POISSON.h - POISSON.marge;
      span.style.setProperty('--dx', `${x - rs.x}px`);
      span.style.setProperty('--dy', `${y - rs.y}px`);
      return { el: span, x, y, w: POISSON.w, h: POISSON.h, pris: false };
    });
  }

  function lireEnnemis(el) {
    return [...el.querySelectorAll('a')].map((a) => {
      const hote = a.closest(SEL_BLOC);
      const ra = rectDe(a, el);
      const rh = hote ? rectDe(hote, el) : ra;
      const x = Math.min(Math.max(ra.x, rh.x), rh.x + rh.w - ra.w);
      return {
        el: a, x, y: rh.y - ra.h, w: ra.w, h: ra.h,
        vx: -vitesseEnnemi(), minX: rh.x, maxX: rh.x + rh.w,
        ox: ra.x, oy: ra.y, vivant: true,
      };
    });
  }

  function charger(numero, monde) {
    const modele = document.getElementById(`niveau-${numero}`);
    if (!modele) throw new Error(`Niveau introuvable : ${numero}`);
    const ancien = monde.querySelector('main.niveau');
    if (ancien) ancien.remove();
    const el = modele.content.firstElementChild.cloneNode(true);
    el.inert = true; // le joueur ne clique pas dans la page : c'est le pingouin qui joue
    monde.insertBefore(el, monde.firstChild);

    const [dx, dy] = (el.dataset.depart || '60,-80').split(',').map(Number);
    const igloo = el.querySelector('#igloo');
    const niveau = {
      el,
      numero,
      nom: el.dataset.nom || '',
      hauteur: el.offsetHeight,
      depart: { x: dx, y: dy },
      igloo: igloo ? rectDe(igloo, el) : { x: 0, y: 0, w: 0, h: 0 },
    };
    rafraichir(niveau);
    niveau.boutons = [...el.querySelectorAll('button')].map((b) => ({
      el: b, ...rectDe(b, el),
      action: b.dataset.action || 'afficher', cible: b.dataset.cible || '', presse: false,
    }));
    niveau.poissons = lirePoissons(el);
    niveau.ennemis = lireEnnemis(el);
    return niveau;
  }

  function actionner(niveau, bouton) {
    if (bouton.presse) return;
    bouton.presse = true;
    bouton.el.classList.add('enfonce');
    if (bouton.cible) {
      for (const c of niveau.el.querySelectorAll(bouton.cible)) {
        if (bouton.action === 'afficher') c.classList.remove('cache');
        else if (bouton.action === 'cacher') c.classList.add('cache');
        else c.classList.toggle('cache');
      }
    }
    rafraichir(niveau);
  }

  /* Disposition sérialisable pour l'analyseur d'accessibilité (tests). */
  function exporter(niveau) {
    const elements = [];
    const indices = new Map();
    const ajouter = (noeud, type, r) => {
      const i = elements.length;
      indices.set(noeud, i);
      elements.push({ i, type, x: r.x, y: r.y, w: r.w, h: r.h, cache: !!noeud.closest('.cache') });
      return elements[i];
    };
    const racineEl = niveau.el;
    for (const n of racineEl.querySelectorAll('p,h1,h2,h3')) ajouter(n, 'solide', rectDe(n, racineEl));
    for (const n of racineEl.querySelectorAll('div')) ajouter(n, 'plateforme', rectDe(n, racineEl));
    for (const n of racineEl.querySelectorAll('ul')) ajouter(n, 'echelle', rectDe(n, racineEl));
    const boutons = [...racineEl.querySelectorAll('button')].map((n) => {
      const e = ajouter(n, 'bouton', rectDe(n, racineEl));
      e.action = n.dataset.action || 'afficher';
      return [n, e];
    });
    for (const p of niveau.poissons) ajouter(p.el, 'poisson', p);
    const igloo = racineEl.querySelector('#igloo');
    if (igloo) ajouter(igloo, 'igloo', rectDe(igloo, racineEl));

    for (const [n, e] of boutons) {
      const cibles = n.dataset.cible ? [...racineEl.querySelectorAll(n.dataset.cible)] : [];
      e.cibles = [];
      for (const [noeud, i] of indices) {
        if (cibles.some((c) => c === noeud || c.contains(noeud))) e.cibles.push(i);
      }
    }
    return { depart: { ...niveau.depart }, elements };
  }

  racine.PDA = racine.PDA || {};
  racine.PDA.world = { LARGEUR, charger, rafraichir, actionner, exporter, rectDe };
})(window);
