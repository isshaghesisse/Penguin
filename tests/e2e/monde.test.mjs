import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario, analyser, planifier } from './aide.mjs';

const NOMS = { 1: 'Le blog du manchot', 2: "Formulaire d'inscription", 3: 'Erreur 404 : igloo introuvable' };
const NIVEAUX = [1, 2, 3];

function charger(page, n) {
  return page.evaluate((n) => {
    const monde = document.getElementById('monde');
    const niv = PDA.world.charger(n, monde);
    const rect = (el) => PDA.world.rectDe(el, niv.el);
    return {
      nom: niv.nom,
      hauteur: niv.hauteur,
      poissons: niv.poissons.map((p) => ({ x: p.x, y: p.y, blocY: rect(p.el.closest('p,div,h1,h2,h3')).y })),
      echelles: niv.echelles.length,
      boutons: niv.boutons.length,
      pics: niv.pics.length,
      ennemis: niv.ennemis.length,
      igloo: niv.igloo,
      depart: niv.depart,
      disposition: PDA.world.exporter(niv),
    };
  }, n);
}

for (const n of NIVEAUX) {
  test(`niveau ${n} : contenu et poissons posés sur leur bloc`, () => scenario(async (ctx) => {
    const info = await charger(ctx.page, n);
    assert.equal(info.nom, NOMS[n]);
    assert.ok(info.poissons.length >= 6 && info.poissons.length <= 10, `poissons=${info.poissons.length}`);
    assert.ok(info.echelles >= 1);
    assert.ok(info.boutons >= 1);
    assert.ok(info.igloo.w > 0);
    for (const p of info.poissons) assert.equal(p.y + 22 + 6, p.blocY);
    if (n === 2) { assert.ok(info.pics >= 1); assert.ok(info.ennemis >= 2); }
    if (n === 3) {
      assert.ok(info.ennemis >= 4);
      assert.ok(info.boutons >= 2);
      assert.ok(info.hauteur >= 2000);
      assert.ok(info.igloo.y < info.hauteur / 3, 'igloo en haut');
      assert.ok(info.depart.y > (info.hauteur * 2) / 3, 'départ en bas');
    }
  }));

  test(`niveau ${n} : tout est accessible`, () => scenario(async (ctx) => {
    const info = await charger(ctx.page, n);
    const res = analyser(info.disposition);
    const perdus = res.poissons.map((ok, i) => (ok ? null : i)).filter((i) => i !== null);
    assert.deepEqual(perdus, [], 'poissons inaccessibles');
    assert.equal(res.igloo, true, 'igloo inaccessible');
  }));

  test(`niveau ${n} : jouable avec la vraie physique`, () => scenario(async (ctx) => {
    const info = await charger(ctx.page, n);
    const res = planifier(info.disposition, { hauteur: info.hauteur });
    const perdus = res.poissons.map((ok, i) => (ok ? null : i)).filter((i) => i !== null);
    assert.deepEqual(perdus, [], 'poissons impossibles à attraper');
    assert.equal(res.igloo, true, 'igloo impossible à atteindre');
  }));

  test(`niveau ${n} : la géométrie ne dépend pas des polices`, () => scenario(async (ctx) => {
    const avant = (await charger(ctx.page, n)).disposition;
    await ctx.page.addStyleTag({ content: '.niveau, .niveau * { font-family: monospace !important; letter-spacing: 2px !important; }' });
    const apres = (await charger(ctx.page, n)).disposition;
    const blocs = (d) => d.elements.filter((e) => e.type !== 'poisson');
    assert.deepEqual(blocs(apres), blocs(avant));
    const ys = (d) => d.elements.filter((e) => e.type === 'poisson').map((e) => e.y);
    assert.deepEqual(ys(apres), ys(avant));
  }));
}
