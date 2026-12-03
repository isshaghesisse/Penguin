import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const URL_JEU = pathToFileURL(path.join(RACINE, 'index.html')).href;
export const { analyser } = require('../outils/atteignable.js');
export const { planifier } = require('../outils/planificateur.js');

export async function ouvrir({ largeur = 1366, hauteur = 768, tactile = false, reducedMotion = 'no-preference' } = {}) {
  const navigateur = await chromium.launch({ channel: 'chrome', headless: true });
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur },
    hasTouch: tactile,
    isMobile: tactile,
    reducedMotion,
  });
  const page = await contexte.newPage();
  page.setDefaultTimeout(6000);
  const erreurs = [];
  const requetes = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('file:') && !u.startsWith('data:')) requetes.push(u);
  });
  try {
    await page.goto(URL_JEU);
  } catch (e) {
    await navigateur.close();
    throw e;
  }
  return { navigateur, contexte, page, erreurs, requetes };
}

export async function fermer(ctx) {
  await ctx.navigateur.close();
  assert.deepEqual(ctx.erreurs, [], 'erreurs console');
  assert.deepEqual(ctx.requetes, [], 'requêtes réseau');
}

/* Ouvre le jeu, exécute le scénario, ferme toujours le navigateur, puis vérifie
 * l'absence d'erreur console et de requête réseau. */
export async function scenario(options, fn) {
  if (typeof options === 'function') { fn = options; options = {}; }
  const ctx = await ouvrir(options);
  try {
    await fn(ctx);
  } finally {
    await ctx.navigateur.close();
  }
  assert.deepEqual(ctx.erreurs, [], 'erreurs console');
  assert.deepEqual(ctx.requetes, [], 'requêtes réseau');
}
