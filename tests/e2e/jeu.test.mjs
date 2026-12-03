import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { scenario, RACINE } from './aide.mjs';

const etat = (page) => page.evaluate(() => PDA.game.etat);
const attendreEtat = (page, e, timeout = 5000) =>
  page.waitForFunction((e) => PDA.game.etat === e, e, { timeout });

async function demarrer(page) {
  await page.click('#ecran-titre [data-commande="jouer"]');
  await attendreEtat(page, 'jeu');
}

test('Jouer : intro puis jeu, la page est prise', () => scenario(async (ctx) => {
  assert.equal(await etat(ctx.page), 'menu');
  assert.equal(await ctx.page.evaluate(() => document.getElementById('ecran-titre').open), true);
  await ctx.page.click('#ecran-titre [data-commande="jouer"]');
  assert.equal(await etat(ctx.page), 'intro');
  await attendreEtat(ctx.page, 'jeu', 4000);
  assert.equal(await ctx.page.evaluate(() => document.body.classList.contains('prise')), true);
}));

test('déplacements : flèche droite et Q/A (même touche physique)', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  const x0 = await ctx.page.evaluate(() => PDA.game.pingouin.x);
  await ctx.page.keyboard.down('ArrowRight');
  await ctx.page.waitForTimeout(500);
  await ctx.page.keyboard.up('ArrowRight');
  const x1 = await ctx.page.evaluate(() => PDA.game.pingouin.x);
  assert.ok(x1 > x0 + 50, `${x0} → ${x1}`);
  await ctx.page.keyboard.down('KeyA');
  await ctx.page.waitForTimeout(500);
  await ctx.page.keyboard.up('KeyA');
  const x2 = await ctx.page.evaluate(() => PDA.game.pingouin.x);
  assert.ok(x2 < x1 - 50, `${x1} → ${x2}`);
}));

test('poisson : +100, compteur et classe mange', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => { const f = PDA.game.niveau.poissons[0]; PDA.game.debug.teleporter(f.x, f.y); });
  await ctx.page.waitForFunction(() => PDA.game.score === 100);
  const r = await ctx.page.evaluate(() => ({
    hud: document.getElementById('hud-poissons').textContent,
    mange: PDA.game.niveau.poissons[0].el.classList.contains('mange'),
    total: PDA.game.niveau.poissons.length,
  }));
  assert.equal(r.hud, `1/${r.total}`);
  assert.equal(r.mange, true);
}));

test('pics : une vie en moins puis invincibilité', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => { const h = PDA.game.niveau.pics[0]; PDA.game.debug.teleporter(h.x + 100, h.y - 30); });
  await ctx.page.waitForFunction(() => PDA.game.vies === 2);
  await ctx.page.waitForTimeout(1000);
  assert.equal(await ctx.page.evaluate(() => PDA.game.vies), 2);
  assert.equal(await ctx.page.evaluate(() => document.getElementById('hud-vies').dataset.vies), '2');
}));

test('chute hors de la page : une vie en moins et retour au départ', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => PDA.game.debug.teleporter(600, PDA.game.niveau.hauteur + 150));
  await ctx.page.waitForFunction(() => PDA.game.vies === 2);
  const p = await ctx.page.evaluate(() => ({ x: PDA.game.pingouin.x, y: PDA.game.pingouin.y, d: PDA.game.niveau.depart }));
  assert.ok(Math.abs(p.x - p.d.x) < 5, JSON.stringify(p));
  assert.ok(p.y < 200, JSON.stringify(p));
}));

test('bouton : le pingouin saute dessus et le pont apparaît', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => { const b = PDA.game.niveau.boutons[0]; PDA.game.debug.teleporter(b.x + 30, b.y - 60); });
  await ctx.page.waitForFunction(() => PDA.game.niveau.boutons[0].presse === true);
  assert.equal(await ctx.page.evaluate(() => document.querySelector('.niveau #pont').classList.contains('cache')), false);
}));

test('igloo : fin de niveau, bonus, puis niveau suivant', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => { const i = PDA.game.niveau.igloo; PDA.game.debug.teleporter(i.x + 40, i.y + 40); });
  await attendreEtat(ctx.page, 'niveauFini');
  assert.equal(await ctx.page.evaluate(() => document.getElementById('ecran-niveau').open), true);
  assert.ok((await ctx.page.evaluate(() => PDA.game.score)) >= 1000);
  await ctx.page.click('#ecran-niveau [data-commande="suivant"]');
  await ctx.page.waitForFunction(() => PDA.game.niveau.numero === 2);
  await attendreEtat(ctx.page, 'jeu');
}));

test('pause : Échap ouvre puis ferme la pause', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.keyboard.press('Escape');
  assert.equal(await etat(ctx.page), 'pause');
  assert.equal(await ctx.page.evaluate(() => document.getElementById('ecran-pause').open), true);
  await ctx.page.keyboard.press('Escape');
  assert.equal(await etat(ctx.page), 'jeu');
  assert.equal(await ctx.page.evaluate(() => document.getElementById('ecran-pause').open), false);
}));

test('onglet caché : pause auto ; perte du focus : plus de touche enfoncée', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await etat(ctx.page), 'pause');
  await ctx.page.keyboard.down('ArrowRight');
  await ctx.page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await ctx.page.evaluate(() => PDA.input.lireIntention().dir), 0);
  await ctx.page.keyboard.up('ArrowRight');
}));

test('Game Over après 3 chutes, record enregistré et affiché au retour', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  await ctx.page.evaluate(() => { const f = PDA.game.niveau.poissons[0]; PDA.game.debug.teleporter(f.x, f.y); });
  await ctx.page.waitForFunction(() => PDA.game.score === 100);
  for (const v of [2, 1, 0]) {
    await ctx.page.evaluate(() => PDA.game.debug.teleporter(600, PDA.game.niveau.hauteur + 150));
    await ctx.page.waitForFunction((v) => PDA.game.vies === v, v);
  }
  await attendreEtat(ctx.page, 'gameOver');
  assert.equal(await ctx.page.evaluate(() => document.getElementById('ecran-gameover').open), true);
  assert.equal(await ctx.page.evaluate(() => localStorage.getItem('pda-meilleur-score')), '100');
  await ctx.page.reload();
  assert.equal(await ctx.page.textContent('#record-titre'), '000100');
}));

test('touches M (son) et I (inspecteur)', () => scenario(async (ctx) => {
  await demarrer(ctx.page);
  const avant = await ctx.page.evaluate(() => PDA.audio.estMuet());
  await ctx.page.keyboard.press('m');
  assert.equal(await ctx.page.evaluate(() => PDA.audio.estMuet()), !avant);
  await ctx.page.keyboard.press('i');
  assert.equal(await ctx.page.evaluate(() => document.body.classList.contains('inspecteur')), true);
}));

test('partie complète : trois pages prises, écran de victoire et record', () => scenario(async ({ page }) => {
  await demarrer(page);
  for (const n of [1, 2, 3]) {
    await page.waitForFunction((n) => PDA.game.niveau.numero === n && PDA.game.etat === 'jeu', n);
    await page.evaluate(() => { const i = PDA.game.niveau.igloo; PDA.game.debug.teleporter(i.x + 50, i.y + 50); });
    if (n < 3) {
      await page.waitForFunction(() => PDA.game.etat === 'niveauFini');
      await page.click('#ecran-niveau [data-commande="suivant"]');
    }
  }
  await page.waitForFunction(() => PDA.game.etat === 'victoire');
  const r = await page.evaluate(() => ({
    ouvert: document.getElementById('ecran-victoire').open,
    score: PDA.game.score,
    record: localStorage.getItem('pda-meilleur-score'),
    nouveau: !document.querySelector('#ecran-victoire .nouveau-record').hidden,
  }));
  assert.equal(r.ouvert, true);
  assert.ok(r.score >= 3 * 1000 + 3 * 200, `score=${r.score}`);
  assert.equal(r.record, String(r.score));
  assert.equal(r.nouveau, true);
  await page.screenshot({ path: path.join(RACINE, 'tests', 'captures', 'victoire.png') });
  await page.click('#ecran-victoire [data-commande="rejouer"]');
  await page.waitForFunction(() => PDA.game.niveau.numero === 1 && PDA.game.score === 0);
}));

test('Échap répété ne ferme ni l’écran titre ni l’écran Game Over', () => scenario(async ({ page }) => {
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => document.getElementById('ecran-titre').open), true, 'écran titre fermé');
  await demarrer(page);
  for (const v of [2, 1, 0]) {
    await page.evaluate(() => PDA.game.debug.teleporter(600, PDA.game.niveau.hauteur + 150));
    await page.waitForFunction((v) => PDA.game.vies === v, v);
  }
  await page.waitForFunction(() => PDA.game.etat === 'gameOver');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => document.getElementById('ecran-gameover').open), true, 'écran Game Over fermé');
}));
