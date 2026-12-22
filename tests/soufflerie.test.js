const test = require("node:test");
const assert = require("node:assert/strict");
const Aero = require("../docs/soufflerie/js/aero.js");
const I18n = require("../docs/soufflerie/js/translations.js");
const SCENARIOS = require("../docs/soufflerie/scenarios/scenarios.js");

test("la portance est nulle à l'incidence de portance nulle et croît avant le décrochage", () => {
  const p = Aero.PROFILS.naca2412;
  assert.ok(Math.abs(Aero.coefficients(p, p.alpha0).cz) < 1e-9);
  assert.ok(Aero.coefficients(p, 8).cz > Aero.coefficients(p, 4).cz);
});

test("le décrochage fait chuter la portance et monter la traînée, le point de décollement remonte", () => {
  for (const p of Object.values(Aero.PROFILS)) {
    const { alpha, czMax } = Aero.incidenceDecrochage(p);
    const apres = Aero.coefficients(p, alpha + 6);
    assert.ok(apres.cz < czMax, p.id);
    assert.ok(apres.cx > Aero.coefficients(p, alpha - 4).cx, p.id);
    assert.ok(Aero.decollement(p, alpha + 8).f < Aero.decollement(p, alpha).f, p.id);
  }
  assert.equal(Aero.decollement(Aero.PROFILS.naca0012, 5).f, 1);
});

test("un profil mince décroche plus tôt qu'un profil épais cambré", () => {
  assert.ok(Aero.incidenceDecrochage(Aero.PROFILS.naca0006).alpha < Aero.incidenceDecrochage(Aero.PROFILS.naca2412).alpha);
});

test("portance = ½ρV²·S·Cz", () => {
  const f = Aero.forces(Aero.PROFILS.naca0012, 6, 180, 10);
  assert.ok(Math.abs(f.portance - 0.5 * 1.225 * 50 ** 2 * 10 * f.cz) < 1e-6);
});

test("figer la portance : la vitesse et l'incidence se compensent", () => {
  const p = Aero.PROFILS.naca2412;
  const F = Aero.forces(p, 4, 130, 8).portance;
  const v = Aero.vitessePourPortance(p, 8, 8, F);
  assert.ok(v < 130);
  assert.ok(Math.abs(Aero.forces(p, 8, v, 8).portance - F) < 1);
  const r = Aero.incidencePourPortance(p, 130, 8, F);
  assert.ok(r.atteint && Math.abs(r.alpha - 4) < 0.01);
  assert.equal(Aero.incidencePourPortance(p, 45, 8, F).atteint, false);
});

test("la méthode des panneaux donne un extrados plus rapide que l'intrados avec une portance positive", () => {
  const champ = Aero.creerChampPotentiel(Aero.PROFILS.naca0012);
  const flux = champ.pourIncidence(5);
  const haut = [0, 0];
  const bas = [0, 0];
  flux.vitesse(0.4, 0.2, haut);
  flux.vitesse(0.4, -0.2, bas);
  assert.ok(Math.hypot(...haut) > Math.hypot(...bas));
  assert.ok(Math.abs(Math.abs(flux.czPotentiel) - 2 * Math.PI * ((5 * Math.PI) / 180)) < 0.25);
});

test("scénarios : profils connus, 1 à 3 souffleries, liens valides, textes dans les deux langues", () => {
  assert.ok(SCENARIOS.some((s) => s.ailes.length === 2) && SCENARIOS.some((s) => s.ailes.length === 3));
  for (const s of SCENARIOS) {
    assert.ok(s.ailes.length >= 1 && s.ailes.length <= 3);
    s.ailes.forEach((a) => assert.ok(Aero.PROFILS[a.profil], a.profil));
    s.liens.forEach((l) => assert.ok(["alpha", "vitesse", "surface"].includes(l)));
    for (const l of ["fr", "en"]) assert.ok(s.nom[l] && s.description[l]);
  }
});

test("les traductions fr et en ont les mêmes clés", () => {
  const { fr, en } = I18n.dictionnaires;
  assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
});
