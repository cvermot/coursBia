const test = require("node:test");
const assert = require("node:assert/strict");
const vue = require("../docs/radionav/js/ils-vue-3d.js");

const avion = { distanceNm: 5, lateralNm: 0, altitudeFt: 3000, capDeg: 225, capApprocheDeg: 225 };
const seuil = { distanceNm: 0, lateralNm: 0, altitudeFt: 0 };

test("la perspective suit l'écart latéral, l'altitude et le cap", () => {
  const centre = vue.camera(seuil, avion);
  assert.equal(centre.x, 0);
  assert.equal(centre.z, 5);
  assert.ok(centre.y < 0);
  const droite = vue.camera(seuil, { ...avion, lateralNm: 0.5 });
  assert.ok(vue.projeter(droite, 800, 450).x < 400);
  const tourne = vue.camera(seuil, { ...avion, capDeg: 235 });
  assert.ok(vue.projeter(tourne, 800, 450).x < 400);
  const plusBas = vue.camera(seuil, { ...avion, altitudeFt: 2000 });
  assert.ok(vue.projeter(plusBas, 800, 450).y < vue.projeter(centre, 800, 450).y);
  assert.ok(vue.camera(seuil, { ...avion, capDeg: 45 }).z < 0);
});

test("le plan proche masque l'arrière et découpe les surfaces traversant la caméra", () => {
  const horsVue = [{ x: 0, y: 0, z: -1 }, { x: 1, y: 0, z: -1 }, { x: 0, y: 1, z: -1 }];
  assert.equal(vue.decouper(horsVue).length, 0);
  const coupe = vue.decouper([{ x: -1, y: 0, z: -1 }, { x: 1, y: 0, z: 1 }, { x: 0, y: 1, z: 1 }]);
  assert.equal(coupe.length, 4);
  assert.ok(coupe.every((point) => point.z >= 0.02));
  assert.ok(coupe.flatMap((point) => Object.values(vue.projeter(point, 800, 450))).every(Number.isFinite));
});
