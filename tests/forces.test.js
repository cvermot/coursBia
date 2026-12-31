const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Forces = require("../docs/simu/volStabilise/js/forces.js");
const I18n = require("../docs/simu/volStabilise/js/translations.js");
const scenarios = require("../docs/simu/volStabilise/scenarios/scenarios.js");

test("en montée uniforme, la portance équilibre la composante normale du poids et reste sous W", () => {
  const forces = Forces.forcesTrajectoire(12);
  assert.ok(forces.portance < forces.poids);
  assert.equal(forces.portance, forces.poidsNormal);
  assert.ok(Math.abs(forces.poussee - forces.trainee - forces.poidsLongitudinal) < 1e-12);
});

test("en descente stabilisée, la poussée et le poids le long de la trajectoire équilibrent la traînée", () => {
  const forces = Forces.forcesTrajectoire(-12);
  assert.ok(forces.poussee > 0);
  assert.ok(Math.abs(forces.trainee - forces.poussee - forces.poidsLongitudinal) < 1e-12);
  assert.equal(forces.portance, forces.poidsNormal);
});

test("en vol plané stabilisé la poussée est nulle et la finesse suit la pente", () => {
  const doux = Forces.forcesPlane(-6);
  const fort = Forces.forcesPlane(-30);
  assert.equal(doux.poussee, 0);
  assert.equal(doux.trainee, doux.poidsLongitudinal);
  assert.ok(doux.portance < doux.poids);
  assert.ok(Math.abs(doux.finesse - 1 / Math.tan(Math.PI / 30)) < 1e-12);
  assert.ok(doux.finesse > fort.finesse);
  assert.throws(() => Forces.forcesPlane(0), RangeError);
  assert.throws(() => Forces.forcesPlane(1), RangeError);
  assert.throws(() => Forces.forcesPlane(-36), RangeError);
});

test("à ±60 degrés d'inclinaison, la portance vaut 2 W et la force centripète change de sens", () => {
  for (const angle of [-60, 60]) {
    const forces = Forces.forcesVirage(angle);
    assert.ok(Math.abs(forces.portance - 2) < 1e-12);
    assert.equal(forces.verticale, 1);
    assert.ok(Math.abs(forces.centripete - Math.sign(angle) * Math.sqrt(3)) < 1e-12);
    assert.equal(forces.facteurCharge, forces.portance);
  }
});

test("à zéro, le palier et les ailes à plat équilibrent le poids", () => {
  const trajectoire = Forces.forcesTrajectoire(0);
  const virage = Forces.forcesVirage(0);
  assert.equal(trajectoire.portance, 1);
  assert.equal(trajectoire.poussee, trajectoire.trainee);
  assert.equal(trajectoire.poidsLongitudinal, 0);
  assert.equal(virage.portance, 1);
  assert.equal(virage.centripete, 0);
});

test("les paramètres hors domaine sont rejetés dans les deux sens", () => {
  assert.throws(() => Forces.forcesTrajectoire(-36), RangeError);
  assert.throws(() => Forces.forcesTrajectoire(36), RangeError);
  assert.throws(() => Forces.forcesVirage(-71), RangeError);
  assert.throws(() => Forces.forcesVirage(71), RangeError);
});

test("les vues ont leurs valeurs initiales et des traductions complètes", () => {
  assert.deepEqual(scenarios.map((scenario) => [scenario.id, scenario.angle]), [
    ["trajectoire", 0], ["plane", -6], ["virage", 0],
  ]);
  for (const scenario of scenarios) {
    assert.ok(scenario.nom.fr && scenario.nom.en);
    assert.ok(scenario.description.fr && scenario.description.en);
  }
});

test("les dictionnaires de traduction ont les mêmes clés", () => {
  assert.deepEqual(Object.keys(I18n.dictionnaires.fr).sort(), Object.keys(I18n.dictionnaires.en).sort());
});

test("les silhouettes gardent les couleurs du cours sans suffixes ICC incompatibles", () => {
  const side = "vueLateraleAvion.svg";
  assert.deepEqual(fs.readFileSync(`docs/simu/volStabilise/img/${side}`), fs.readFileSync(`04-Aerodynamique/img/${side}`));
  const face = "vueFaceAvion.svg";
  const original = fs.readFileSync(`04-Aerodynamique/img/${face}`, "utf8");
  const published = fs.readFileSync(`docs/simu/volStabilise/img/${face}`, "utf8");
  assert.equal(published, original.replace(/\s+icc-color\([^)]*\)/g, ""));
});
