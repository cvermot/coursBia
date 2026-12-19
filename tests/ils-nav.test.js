const test = require("node:test");
const assert = require("node:assert/strict");
const IlsNav = require("../docs/radionav/js/ils-nav.js");

test("pente et taux de descente sont réversibles et dépendent de la vitesse", () => {
  const taux = IlsNav.tauxDescente(120, 3);
  assert.ok(Math.abs(taux - 637) < 1);
  assert.ok(Math.abs(IlsNav.penteDescente(120, taux) - 3) < 1e-10);
  assert.equal(IlsNav.penteDescente(0, taux), null);
});

test("coordonnées d'approche et géographiques sont réversibles pour plusieurs QFU", () => {
  for (const cap of [0, 180, 225, 287]) {
    const position = IlsNav.position(8, 0.7, cap);
    const coord = IlsNav.coordonnees(position.estNm, position.nordNm, cap);
    assert.ok(Math.abs(coord.distanceNm - 8) < 1e-10);
    assert.ok(Math.abs(coord.lateralNm - 0.7) < 1e-10);
  }
});

test("indications centrées sur l'axe et le plan, signes opposés de part et d'autre", () => {
  const ref = { distanceNm: 5, lateralNm: 0, altitudeSeuilFt: 160, hauteurSeuilFt: 50, penteDeg: 3 };
  const altitudeFt = IlsNav.altitudeIdeale(ref.distanceNm, ref.altitudeSeuilFt, ref.hauteurSeuilFt, ref.penteDeg);
  const centre = IlsNav.indication({ ...ref, altitudeFt });
  assert.ok(Math.abs(centre.localizerDeg) < 1e-10);
  assert.ok(Math.abs(centre.glideDeg) < 1e-10);
  const droiteHaut = IlsNav.indication({ ...ref, lateralNm: 0.2, altitudeFt: altitudeFt + 200 });
  const gaucheBas = IlsNav.indication({ ...ref, lateralNm: -0.2, altitudeFt: altitudeFt - 200 });
  assert.ok(droiteHaut.localizerDeg > 0 && droiteHaut.glideDeg > 0);
  assert.ok(gaucheBas.localizerDeg < 0 && gaucheBas.glideDeg < 0);
  assert.equal(IlsNav.indication({ ...ref, distanceNm: -1, altitudeFt }).disponible, false);
});

test("le prototype LFBD 23 porte les repères de seuil et FAF fournis", () => {
  const window = { ILS_APPROCHES: [] };
  const file = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-lfbd-23.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(file, "utf8"), { window });
  const approche = window.ILS_APPROCHES[0];
  assert.equal(approche.id, "lfbd-23");
  assert.equal(approche.carte.seuilX, 352);
  assert.equal(approche.carte.seuilY, 409);
  assert.equal(approche.profil.seuilX, 120);
  assert.equal(approche.profil.seuilY, 99);
  assert.equal(approche.capDeg, 225);
  assert.equal(approche.penteDeg, 3);
});
