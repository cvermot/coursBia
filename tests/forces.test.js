const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Forces = require("../docs/simu/forces/js/forces.js");
const I18n = require("../docs/simu/forces/js/translations.js");
const scenarios = require("../docs/simu/forces/scenarios/scenarios.js");

test("en montée uniforme, la portance équilibre la composante normale du poids et reste sous W", () => {
  const forces = Forces.forcesTrajectoire(12, "montee");
  assert.ok(forces.portance < forces.poids);
  assert.equal(forces.portance, forces.poidsNormal);
  assert.ok(Math.abs(forces.poussee - forces.trainee - forces.poidsLongitudinal) < 1e-12);
});

test("en descente stabilisée, la poussée et le poids le long de la trajectoire équilibrent la traînée", () => {
  const forces = Forces.forcesTrajectoire(12, "descente");
  assert.ok(forces.poussee > 0);
  assert.ok(Math.abs(forces.trainee - forces.poussee - forces.poidsLongitudinal) < 1e-12);
  assert.equal(forces.portance, forces.poidsNormal);
});

test("à 60 degrés d'inclinaison, la portance vaut 2 W et la force centripète vaut √3 W", () => {
  const forces = Forces.forcesVirage(60);
  assert.ok(Math.abs(forces.portance - 2) < 1e-12);
  assert.ok(Math.abs(forces.verticale - 1) < 1e-12);
  assert.ok(Math.abs(forces.centripete - Math.sqrt(3)) < 1e-12);
  assert.equal(forces.facteurCharge, forces.portance);
});

test("les paramètres hors domaine et les modes inconnus sont rejetés", () => {
  assert.throws(() => Forces.forcesTrajectoire(-1, "montee"), RangeError);
  assert.throws(() => Forces.forcesTrajectoire(36, "montee"), RangeError);
  assert.throws(() => Forces.forcesTrajectoire(10, "virage"), RangeError);
  assert.throws(() => Forces.forcesVirage(71), RangeError);
});

test("les trois scénarios initiaux ont leurs valeurs attendues et des traductions complètes", () => {
  assert.deepEqual(scenarios.map((scenario) => [scenario.id, scenario.angle]), [
    ["montee", 12], ["descente", 12], ["virage", 60],
  ]);
  for (const scenario of scenarios) {
    assert.ok(scenario.nom.fr && scenario.nom.en);
    assert.ok(scenario.description.fr && scenario.description.en);
  }
});

test("les dictionnaires de traduction ont les mêmes clés", () => {
  assert.deepEqual(Object.keys(I18n.dictionnaires.fr).sort(), Object.keys(I18n.dictionnaires.en).sort());
});

test("les silhouettes distribuées avec le simulateur restent identiques aux sources du cours", () => {
  for (const name of ["vueLateraleAvion.svg", "vueFaceAvion.svg"]) {
    assert.deepEqual(
      fs.readFileSync(`docs/simu/forces/img/${name}`),
      fs.readFileSync(`04-Aerodynamique/img/${name}`),
    );
  }
});
