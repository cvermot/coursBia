const test = require("node:test");
const assert = require("node:assert/strict");
const Nav = require("../docs/vor/js/nav.js");

const carte = { largeurPx: 2044, hauteurPx: 1227 };
const kmParPx = 168 / carte.largeurPx;
const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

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
