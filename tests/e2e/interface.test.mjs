import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { scenario, RACINE } from './aide.mjs';

const CAPTURES = path.join(RACINE, 'tests', 'captures');

async function demarrer(page) {
  await page.click('#ecran-titre [data-commande="jouer"]');
  await page.waitForFunction(() => PDA.game.etat === 'jeu');
}

test('captures avant et après la prise, pour chaque niveau', () => scenario(async ({ page }) => {
  await page.screenshot({ path: path.join(CAPTURES, 'titre.png') });
  for (const n of [1, 2, 3]) {
    await page.evaluate((n) => PDA.game.debug.allerAuNiveau(n), n);
    const avant = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.screenshot({ path: path.join(CAPTURES, `niveau-${n}-page.png`) });
    await page.waitForFunction(() => PDA.game.etat === 'jeu');
    await page.waitForTimeout(700);
    const apres = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.notEqual(apres, avant);
    await page.screenshot({ path: path.join(CAPTURES, `niveau-${n}-prise.png`) });
  }
}));

test('chaque page a son ciel : matin, coucher de soleil, nuit d’aurore', () => scenario(async ({ page }) => {
  const ciels = [];
  for (const n of [1, 2, 3]) {
    await page.evaluate((n) => PDA.game.debug.allerAuNiveau(n), n);
    await page.waitForFunction(() => PDA.game.etat === 'jeu');
    ciels.push(await page.evaluate(() => ({
      page: document.body.dataset.page,
      image: getComputedStyle(document.getElementById('ciel')).backgroundImage,
    })));
  }
  assert.deepEqual(ciels.map((c) => c.page), ['1', '2', '3']);
  assert.equal(new Set(ciels.map((c) => c.image)).size, 3, 'les trois ciels doivent être différents');
  await page.keyboard.press('Escape');
  await page.click('#ecran-pause [data-commande="menu"]');
  assert.equal(await page.evaluate(() => document.body.dataset.page), '1');
}));

test('frise de la journée : pages prises et page suivante, puis tout pris à la victoire', () => scenario(async ({ page }) => {
  const etats = (ecran) => page.evaluate((ecran) => [...document.querySelectorAll(`${ecran} .journee li`)]
    .map((li) => li.dataset.etat || ''), ecran);
  await page.click('#ecran-titre [data-commande="jouer"]');
  for (const n of [1, 2, 3]) {
    await page.waitForFunction((n) => PDA.game.niveau.numero === n && PDA.game.etat === 'jeu', n);
    await page.evaluate(() => { const i = PDA.game.niveau.igloo; PDA.game.debug.teleporter(i.x + 50, i.y + 50); });
    if (n === 1) {
      await page.waitForFunction(() => PDA.game.etat === 'niveauFini');
      assert.deepEqual(await etats('#ecran-niveau'), ['prise', 'suivante', '']);
    }
    if (n < 3) {
      await page.waitForFunction(() => PDA.game.etat === 'niveauFini');
      await page.click('#ecran-niveau [data-commande="suivant"]');
    }
  }
  await page.waitForFunction(() => PDA.game.etat === 'victoire');
  assert.deepEqual(await etats('#ecran-victoire'), ['prise', 'prise', 'prise']);
}));

test('inspecteur : une étiquette par élément de jeu', () => scenario(async ({ page }) => {
  await demarrer(page);
  await page.keyboard.press('i');
  const r = await page.evaluate(() => {
    const main = document.querySelector('main.niveau');
    const attendus = [...main.querySelectorAll('div,p,h1,h2,h3,ul,button,span,hr,a,#igloo')].filter((e) => !e.closest('.cache')).length;
    const etiquettes = [...document.querySelectorAll('#calque-inspecteur .etiquette')].map((e) => e.textContent);
    return { attendus, etiquettes };
  });
  assert.equal(r.etiquettes.length, r.attendus);
  for (const t of ['<div>', '<p>', '<ul>', '<button>', '<span>']) assert.ok(r.etiquettes.includes(t), t);
  await page.screenshot({ path: path.join(CAPTURES, 'inspecteur.png') });
}));

test('mobile : boutons tactiles visibles et utilisables, pas de débordement', () =>
  scenario({ largeur: 390, hauteur: 844, tactile: true }, async ({ page }) => {
    await page.screenshot({ path: path.join(CAPTURES, 'mobile-titre.png') });
    await demarrer(page);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('tactile')).display !== 'none'), true);
    const x0 = await page.evaluate(() => PDA.game.pingouin.x);
    const boite = await page.locator('[data-touche="droite"]').boundingBox();
    await page.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(500);
    await page.mouse.up();
    const x1 = await page.evaluate(() => PDA.game.pingouin.x);
    assert.ok(x1 > x0 + 50, `${x0} → ${x1}`);
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    assert.equal(deborde, false);
    await page.screenshot({ path: path.join(CAPTURES, 'mobile-jeu.png') });
  }));

test('ordinateur : pas de boutons tactiles', () => scenario(async ({ page }) => {
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('tactile')).display), 'none');
}));

test('mouvement réduit : pas de secousse', () => scenario({ reducedMotion: 'reduce' }, async ({ page }) => {
  await demarrer(page);
  const anim = await page.evaluate(() => getComputedStyle(document.getElementById('vue')).animationName);
  assert.equal(anim, 'none');
}));

test('la secousse existe sans mouvement réduit', () => scenario(async ({ page }) => {
  await page.click('#ecran-titre [data-commande="jouer"]');
  await page.waitForFunction(() => document.body.classList.contains('prise'));
  const anim = await page.evaluate(() => getComputedStyle(document.getElementById('vue')).animationName);
  assert.notEqual(anim, 'none');
}));
