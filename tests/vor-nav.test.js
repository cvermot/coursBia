const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Nav = require("../docs/radionav/js/nav.js");

const carte = { largeurPx: 2044, hauteurPx: 1227 };
const kmParPx = 168 / carte.largeurPx;
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

test("le gisement ADF est relatif au cap et pointe vers la balise", () => {
  const balise = { x: 0, y: 0 };
  proche(Nav.gisement(balise, { x: 0, y: 10, capDeg: 0 }), 0);
  proche(Nav.gisement(balise, { x: 0, y: 10, capDeg: 90 }), 270);
  proche(Nav.gisement(balise, { x: 10, y: 0, capDeg: 0 }), 270);
  proche(Nav.gisement(balise, { x: 0, y: -10, capDeg: 270 }), 270);
});

test("la distance DME dépend de la différence d'altitude avec la balise", () => {
  proche(Nav.distanceObliqueKm(3, 4400, 400), 5);
  proche(Nav.distanceObliqueKm(3, 400, 4400), 5);
  proche(Nav.distanceObliqueKm(0, 400, 400), 0);
  proche(Nav.distanceSolDepuisObliqueKm(5, 4400, 400), 3);
});

test("les altitudes DME des scénarios sont correctement converties en mètres", () => {
  const window = {};
  for (const nom of ["bordeaux", "tarbes-toulouse"]) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, `../docs/radionav/scenarios/${nom}.js`), "utf8"), { window });
  }
  const balises = window.VOR_SCENARIOS.flatMap((scenario) => scenario.balises);
  for (const [id, altitudeFt] of [["BMC", 161], ["TBO", 1020], ["TOU", 555], ["AGN", 868]]) {
    const balise = balises.find((b) => b.id === id);
    proche(Nav.distanceObliqueKm(0, Nav.ftVersM(3000), balise.altitudeM), Nav.ftVersM(3000 - altitudeFt) / 1000);
  }
});

test("le déplacement suit le cap et la vitesse sol en temps réel", () => {
  const avion = { x: 1000, y: 600, capDeg: 90 };
  const resultat = Nav.avancer(avion, 120, 60, kmParPx, carte);
  proche(resultat.x, avion.x + 120 * 1.852 / 60 / kmParPx);
  proche(resultat.y, avion.y);
  assert.equal(resultat.limite, false);

  const nord = Nav.avancer({ ...avion, capDeg: 0 }, 120, 60, kmParPx, carte);
  proche(nord.x, avion.x);
  proche(nord.y, avion.y - 120 * 1.852 / 60 / kmParPx);
});

test("le déplacement s'arrête sur le premier bord sans dévier de la trajectoire", () => {
  const resultat = Nav.avancer({ x: 2000, y: 600, capDeg: 135 }, 500, 3600, kmParPx, carte);
  proche(resultat.x, carte.largeurPx);
  proche(resultat.y, 644);
  assert.equal(resultat.limite, true);

  const bord = Nav.avancer({ x: 0, y: 600, capDeg: 270 }, 120, 1, kmParPx, carte);
  proche(bord.x, 0);
  assert.equal(bord.limite, true);

  const longeBord = Nav.avancer({ x: carte.largeurPx, y: 600, capDeg: 180 }, 120, 1, kmParPx, carte);
  proche(longeBord.x, carte.largeurPx);
  assert.ok(longeBord.y > 600);
  assert.equal(longeBord.limite, false);
});
