import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './aide.mjs';

const attendreEtat = (page, e, timeout = 5000) =>
  page.waitForFunction((e) => PDA.game.etat === e, e, { timeout });

async function demarrer(page) {
  await page.click('#ecran-titre [data-commande="jouer"]');
  await attendreEtat(page, 'jeu');
}

/* Fausse manette « standard » : le jeu la lit avec navigator.getGamepads(). */
async function brancherManette(page) {
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    window.__manette = { id: 'test', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__manette], configurable: true });
  });
}
const manette = (page, i, appuye) => page.evaluate(([i, appuye]) => {
  __manette.buttons[i].pressed = appuye;
  __manette.buttons[i].value = appuye ? 1 : 0;
}, [i, appuye]);
const A = 0;
const START = 9;
const DROITE = 15;

/* Presse-papiers et partage natif remplacés par des espions. */
async function espionnerPartage(page, { natif }) {
  await page.evaluate((natif) => {
    window.__partage = null;
    Object.defineProperty(navigator, 'share', {
      value: natif ? async (d) => { window.__partage = d.text; } : undefined,
      configurable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t) => { window.__partage = t; } },
      configurable: true,
    });
  }, natif);
}

async function perdreLesTroisVies(page) {
  for (const v of [2, 1, 0]) {
    await page.evaluate(() => PDA.game.debug.teleporter(600, PDA.game.niveau.hauteur + 150));
    await page.waitForFunction((v) => PDA.game.vies === v, v);
  }
  await attendreEtat(page, 'gameOver');
}

test('manette : A lance la partie, la croix déplace, A saute, Start met en pause', () => scenario(async ({ page }) => {
  await brancherManette(page);
  await manette(page, A, true);
  await page.waitForFunction(() => PDA.game.etat === 'intro' || PDA.game.etat === 'jeu');
  await manette(page, A, false);
  await attendreEtat(page, 'jeu');

  const x0 = await page.evaluate(() => PDA.game.pingouin.x);
  await manette(page, DROITE, true);
  await page.waitForTimeout(500);
  await manette(page, DROITE, false);
  const x1 = await page.evaluate(() => PDA.game.pingouin.x);
  assert.ok(x1 > x0 + 50, `${x0} → ${x1}`);

  await page.waitForFunction(() => PDA.game.pingouin.auSol);
  const y0 = await page.evaluate(() => PDA.game.pingouin.y);
  await manette(page, A, true);
  await page.waitForFunction((y0) => PDA.game.pingouin.y < y0 - 40, y0);
  await manette(page, A, false);

  await manette(page, START, true);
  await attendreEtat(page, 'pause');
  await manette(page, START, false);
  await page.waitForTimeout(100); // le jeu lit la manette une fois par image
  await manette(page, START, true);
  await attendreEtat(page, 'jeu');
  await manette(page, START, false);
}));

test('partager : à la victoire, le résultat est copié avec une ligne par page', () => scenario(async ({ page }) => {
  await espionnerPartage(page, { natif: false });
  await demarrer(page);
  for (const n of [1, 2, 3]) {
    await page.waitForFunction((n) => PDA.game.niveau.numero === n && PDA.game.etat === 'jeu', n);
    await page.evaluate(() => { const i = PDA.game.niveau.igloo; PDA.game.debug.teleporter(i.x + 50, i.y + 50); });
    if (n < 3) {
      await attendreEtat(page, 'niveauFini');
      await page.click('#ecran-niveau [data-commande="suivant"]');
    }
  }
  await attendreEtat(page, 'victoire');
  await page.click('#ecran-victoire [data-commande="partager"]');
  await page.waitForFunction(() => window.__partage !== null);
  const r = await page.evaluate(() => ({
    texte: window.__partage,
    score: PDA.score.formater(PDA.game.score),
    statut: document.querySelector('#ecran-victoire .partage-statut').textContent,
  }));
  assert.match(r.texte, /Glaçon a pris les 3 pages !/);
  assert.match(r.texte, /Page 1 🧊 🐟 \d\/8 ⏱ \d+ s/);
  assert.match(r.texte, /Page 3 🧊/);
  assert.ok(r.texte.endsWith(`Score ${r.score}`), r.texte);
  assert.match(r.statut, /copié/);
}));

test('partager : au Game Over, le partage natif est utilisé s’il existe', () => scenario(async ({ page }) => {
  await espionnerPartage(page, { natif: true });
  await demarrer(page);
  await perdreLesTroisVies(page);
  await page.click('#ecran-gameover [data-commande="partager"]');
  await page.waitForFunction(() => window.__partage !== null);
  const texte = await page.evaluate(() => window.__partage);
  assert.match(texte, /Glaçon a pris 0 page sur 3\./);
  assert.match(texte, /Page 1 💥 🐟 0\/8/);
}));

test('effets : « +100 » s’envole d’un poisson mangé puis disparaît', () => scenario(async ({ page }) => {
  await demarrer(page);
  await page.evaluate(() => { const f = PDA.game.niveau.poissons[0]; PDA.game.debug.teleporter(f.x, f.y); });
  await page.waitForFunction(() => [...document.querySelectorAll('#effets .gain')].some((e) => e.textContent === '+100'));
  await page.waitForFunction(() => !document.querySelector('#effets .gain'), null, { timeout: 2000 });
}));

test('effets : à l’atterrissage, poussière et pingouin écrasé', () => scenario(async ({ page }) => {
  await demarrer(page);
  await page.waitForFunction(() => PDA.game.pingouin.auSol);
  await page.evaluate(() => { const p = PDA.game.pingouin; PDA.game.debug.teleporter(p.x, p.y - 220); });
  await page.waitForFunction(() => document.getElementById('pingouin').classList.contains('atterrit')
    && !!document.querySelector('#effets .poussiere'));
  await page.waitForFunction(() => !document.querySelector('#effets .poussiere'), null, { timeout: 2000 });
}));

test('inspecteur : l’étiquette d’un lien cassé suit le lien qui patrouille', () => scenario(async ({ page }) => {
  await demarrer(page);
  await page.keyboard.press('i');
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const e = PDA.game.niveau.ennemis[0];
    const etiquette = [...document.querySelectorAll('.etiquette[data-balise="a"]')]
      .find((b) => b.dataset.ennemi === '0');
    if (!etiquette) return null;
    const a = e.el.getBoundingClientRect();
    const b = etiquette.getBoundingClientRect();
    return { dx: Math.abs(a.x - b.x), dy: Math.abs(a.y - b.y), parcouru: Math.abs(e.x - e.ox) };
  });
  assert.ok(r, 'étiquette du lien cassé introuvable');
  assert.ok(r.parcouru > 20, `le lien n'a pas bougé : ${JSON.stringify(r)}`);
  // Le lien « trotte » (rotation de ±3°) : sa boîte englobante bouge de 1 à 3 px.
  assert.ok(r.dx < 4 && r.dy < 4, JSON.stringify(r));
}));

test('inspecteur : retour au menu, les étiquettes sont celles de la page 1', () => scenario(async ({ page }) => {
  await page.evaluate(() => PDA.game.debug.allerAuNiveau(3));
  await attendreEtat(page, 'jeu');
  await page.keyboard.press('i');
  await page.keyboard.press('Escape');
  await page.click('#ecran-pause [data-commande="menu"]');
  const r = await page.evaluate(() => {
    const racine = document.querySelector('#monde main.niveau');
    const attendues = [...racine.querySelectorAll('div, p, h1, h2, h3, ul, button, span, hr, a, #igloo')]
      .filter((el) => !el.closest('.cache')).map((el) => el.tagName.toLowerCase());
    const affichees = [...document.querySelectorAll('.etiquette')].map((b) => b.dataset.balise);
    return { nom: racine.dataset.nom, attendues, affichees };
  });
  assert.equal(r.nom, 'Le blog du manchot');
  assert.deepEqual(r.affichees, r.attendues);
}));

test('page 3 : Glaçon n’apparaît qu’au moment de tomber sur la page', () => scenario(async ({ page }) => {
  const pendant = await page.evaluate(() => {
    PDA.game.debug.allerAuNiveau(3);
    return getComputedStyle(document.getElementById('pingouin')).visibility;
  });
  assert.equal(pendant, 'hidden');
  await attendreEtat(page, 'jeu');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('pingouin')).visibility), 'visible');
}));

test('musique : une par page dès la prise, coupée en pause, à la fin et au menu', () => scenario(async ({ page }) => {
  const musique = () => page.evaluate(() => PDA.audio.etatMusique());
  await page.click('#ecran-titre [data-commande="jouer"]');
  assert.equal((await musique()).morceau, null, 'pas de musique avant la prise de la page');
  await attendreEtat(page, 'jeu');
  let m = await musique();
  assert.equal(m.morceau, 1);
  assert.equal(m.joue, true);
  await page.waitForTimeout(800);
  m = await musique();
  if (m.contexte === 'running') assert.ok(m.notes > 0, 'aucune note jouée');

  await page.keyboard.press('Escape');
  assert.equal((await musique()).joue, false, 'la pause coupe la musique');
  await page.keyboard.press('Escape');
  assert.equal((await musique()).joue, true);

  await page.evaluate(() => PDA.game.debug.allerAuNiveau(2));
  assert.equal((await musique()).morceau, null, 'la nouvelle page commence sans musique');
  await attendreEtat(page, 'jeu');
  assert.equal((await musique()).morceau, 2);

  await perdreLesTroisVies(page);
  assert.equal((await musique()).morceau, null, 'le Game Over coupe la musique');
  await page.click('#ecran-gameover [data-commande="menu"]');
  assert.equal((await musique()).morceau, null);
}));
