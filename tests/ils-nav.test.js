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

test("la piste tient compte du seuil, de sa longueur et de sa largeur", () => {
  const piste = { longueurNm: 1.67, largeurNm: 0.024 };
  assert.equal(IlsNav.surPiste(0, 0, piste), true);
  assert.equal(IlsNav.surPiste(-1, 0.01, piste), true);
  assert.equal(IlsNav.surPiste(0.01, 0, piste), false);
  assert.equal(IlsNav.surPiste(-1, 0.02, piste), false);
  assert.equal(IlsNav.surPiste(-1.68, 0, piste), false);
});

test("la réception d'un marker est limitée par son cône elliptique et l'altitude", () => {
  const marker = { distanceNm: 4, lateralNm: 0, altitudeFt: 100,
    demiLongueurParHauteur: 1, demiLargeurParHauteur: 2 };
  assert.equal(IlsNav.markerRecu({ distanceNm: 4, lateralNm: 0, altitudeFt: 100 }, marker), false);
  assert.equal(IlsNav.markerRecu({ distanceNm: 4, lateralNm: 0, altitudeFt: 1100 }, marker), true);
  assert.equal(IlsNav.markerRecu({ distanceNm: 4.1, lateralNm: 0, altitudeFt: 1100 }, marker), true);
  assert.equal(IlsNav.markerRecu({ distanceNm: 4.2, lateralNm: 0, altitudeFt: 1100 }, marker), false);
  assert.equal(IlsNav.markerRecu({ distanceNm: 4, lateralNm: 0.3, altitudeFt: 1100 }, marker), true);
  assert.equal(IlsNav.markerRecu({ distanceNm: 4, lateralNm: 0.4, altitudeFt: 1100 }, marker), false);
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

test("KMCI 19R cale les DME et les markers sur le profil schématique", () => {
  const window = { IlsNav };
  const file = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-kmci-19r.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(file, "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  assert.equal(a.ilsDme.frequence, 109.1);
  assert.equal(a.vorDme.frequence, 113.25);
  for (const [distance, x, dme, altitudeAttendue] of [
    [0.15, 67.753333, 2.1, 1094],
    [0.5, 81.74, 2.5, 1205],
    [4.3, 184.99333, 6.3, 2415],
    [5.3, 269.56666, 7.3, 2734],
  ]) {
    const altitude = IlsNav.altitudeIdeale(distance, 991, 55, 3);
    const point = IlsNav.positionProfil(distance, altitude, a.profil);
    assert.ok(Math.abs(point.x - x) < 1e-8);
    assert.ok(Math.abs(point.y - (85.199996 - (x - 67.926667) * 26.28 / 148.96)) < 1e-8);
    assert.ok(Math.abs(altitude - altitudeAttendue) < 2);
    assert.ok(Math.abs(Math.hypot(distance - a.ilsDme.distanceNm,
      (altitude - a.ilsDme.altitudeFt) / 6076.12) - dme) < 0.06);
    const retour = IlsNav.depuisProfil(point, a.profil);
    assert.ok(Math.abs(retour.distanceNm - distance) < 1e-8);
    assert.ok(Math.abs(retour.altitudeFt - altitude) < 1e-8);
  }
  for (const [type, distance] of [["MM", 0.5], ["IM", 0.15]]) {
    const marker = a.markers.find((m) => m.type === type);
    assert.equal(marker.distanceNm, distance);
    assert.equal(IlsNav.markerRecu({ distanceNm: distance, lateralNm: 0,
      altitudeFt: IlsNav.altitudeIdeale(distance, 991, 55, 3) }, marker), true);
  }
  for (const distance of [-a.piste.longueurNm, -0.5, -0.17, -0.1, 0]) {
    assert.ok(Math.abs(IlsNav.positionProfil(distance, 991, a.profil).y - 92.973336) < 1e-8);
  }
  const toucher = -55 / (6076.12 * Math.tan(3 * Math.PI / 180));
  for (const distance of [0.15, 0.1, 0, -0.1, toucher]) {
    const altitude = IlsNav.altitudeIdeale(distance, 991, 55, 3);
    const point = IlsNav.positionProfil(distance, altitude, a.profil);
    assert.ok(Math.abs(point.y - (85.199996 - (point.x - 67.926667) * 26.28 / 148.96)) < 1e-8);
    const inverse = IlsNav.depuisProfil(point, a.profil);
    assert.ok(Math.abs(inverse.distanceNm - distance) < 1e-8);
    assert.ok(Math.abs(inverse.altitudeFt - altitude) < 1e-8);
  }
  const pointToucher = IlsNav.positionProfil(toucher, 991, a.profil);
  assert.ok(pointToucher.x > 20 && pointToucher.x < 30);
  for (const [source, distance, tolerance] of [
    [{ x: 196.3, y: 267.5 }, 0.5, 0.01],
    [{ x: 195.5, y: 271.5 }, 0.15, 0.16],
    [{ x: 213.2, y: 191.5 }, 4.3, 0.01],
    [{ x: 217.5, y: 171.5 }, 5.3, 0.02],
  ]) {
    const point = IlsNav.appliquerCalage(source, a.surimpression);
    const sol = IlsNav.position(distance, 0, 193);
    assert.ok(Math.hypot(point.x - 704 - sol.estNm * 46.5,
      point.y - 732 + sol.nordNm * 46.5) / 46.5 < tolerance);
  }
  assert.ok(Math.abs(a.carte.seuilX + a.vorDme.estNm * a.carte.pxParNm - 666) < 4);
  assert.ok(Math.abs(a.carte.seuilY - a.vorDme.nordNm * a.carte.pxParNm - 835) < 2);
});

test("LFBD 23 cale les repères DME et le profil sur le plan", () => {
  const window = { ILS_APPROCHES: [], IlsNav };
  const file = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-lfbd-23.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(file, "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  assert.equal(a.id, "lfbd-23");
  assert.ok(Math.abs((a.carte.seuilX - 720) / a.carte.pxParNm - 0.61) < 1e-10);
  assert.ok(Math.abs((903 - a.carte.seuilY) / a.carte.pxParNm - 0.60) < 1e-10);
  for (const [x, dmeBd, dmeBmc, altitudeAttendue] of [
    [136.937, 0.6, 1.6, 339],
    [195.90633, 4, 5, 1420],
    [275.11166, 8.9, 9.9, 3000],
  ]) {
    const repere = a.profil.reperes.find((p) => p.x === x);
    const distance = repere.distanceNm;
    const altitude = IlsNav.altitudeIdeale(distance, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg);
    const sol = IlsNav.position(distance, 0, a.capDeg);
    assert.ok(Math.abs(Math.hypot(distance - a.ilsDme.distanceNm,
      (altitude - a.ilsDme.altitudeFt) / 6076.12) - dmeBd) < 0.01);
    assert.ok(Math.abs(Math.hypot(sol.estNm - a.vorDme.estNm, sol.nordNm - a.vorDme.nordNm,
      (altitude - a.vorDme.altitudeFt) / 6076.12) - dmeBmc) < 0.05);
    assert.ok(Math.abs(altitude - altitudeAttendue) < 25);
    const point = IlsNav.positionProfil(distance, altitude, a.profil);
    assert.ok(Math.abs(point.x - x) < 1e-8);
    assert.ok(Math.abs(point.y - repere.y) < 1e-8);
  }
  for (const [source, distance] of [
    [{ x: 395.557, y: 368.49 }, a.profil.reperes[3].distanceNm],
    [{ x: 441, y: 322 }, a.profil.reperes[4].distanceNm],
  ]) {
    const point = IlsNav.appliquerCalage(source, a.surimpression);
    const cible = IlsNav.position(distance, 0, a.capDeg);
    assert.ok(Math.hypot(point.x - a.carte.seuilX - cible.estNm * a.carte.pxParNm,
      point.y - a.carte.seuilY + cible.nordNm * a.carte.pxParNm) < 1e-8);
  }
  for (const distance of [-a.piste.longueurNm, -0.5, 0]) {
    const positionSol = IlsNav.positionProfil(distance, a.altitudeSeuilFt, a.profil);
    assert.ok(Math.abs(positionSol.y - a.profil.seuilY) < 1e-8);
    assert.ok(positionSol.x >= 85.7 && positionSol.x <= a.profil.seuilX);
  }
  for (const distance of [-0.2, 0, 0.2, 2, 6, 10]) {
    const altitude = IlsNav.altitudeIdeale(distance, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg) + 200;
    const retour = IlsNav.depuisProfil(IlsNav.positionProfil(distance, altitude, a.profil), a.profil);
    assert.ok(Math.abs(retour.distanceNm - distance) < 1e-8);
    assert.ok(Math.abs(retour.altitudeFt - altitude) < 1e-8);
  }
  const fenetre29 = { IlsNav };
  const fichier29 = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-lfbd-29.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(fichier29, "utf8"), { window: fenetre29 });
  const autre = fenetre29.ILS_APPROCHES[0];
  assert.ok(Math.hypot(
    (a.carte.seuilX + a.vorDme.estNm * a.carte.pxParNm) -
      (autre.carte.seuilX + autre.vorDme.estNm * autre.carte.pxParNm),
    (a.carte.seuilY - a.vorDme.nordNm * a.carte.pxParNm) -
      (autre.carte.seuilY - autre.vorDme.nordNm * autre.carte.pxParNm),
  ) / a.carte.pxParNm < 0.1);
});

test("LFBD 29 cale le profil schématique sur les distances DME et le plan", () => {
  const window = { IlsNav };
  const file = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-lfbd-29.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(file, "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  assert.equal(a.capDeg, 286);
  assert.equal(a.ilsDme.indicatif, "BEI");
  assert.equal(a.ilsDme.frequence, 111.15);
  assert.ok(Math.abs(a.ilsDme.distanceNm + 0.13) < 0.01);
  const faf = IlsNav.appliquerCalage({ x: 459, y: 397.5 }, a.surimpression);
  const sol = IlsNav.position(a.depart.distanceNm, 0, a.capDeg);
  assert.ok(Math.hypot(faf.x - a.carte.seuilX - sol.estNm * a.carte.pxParNm,
    faf.y - a.carte.seuilY + sol.nordNm * a.carte.pxParNm) < 1e-8);
  for (const [source, dme, altitudeAttendue] of [
    [{ x: 370.903, y: 373.179 }, 0.7, 391],
    [{ x: 406.01257, y: 383.46131 }, 4, 1440],
    [{ x: 459, y: 397.5 }, 8.9, 3000],
  ]) {
    const point = IlsNav.appliquerCalage(source, a.surimpression);
    const position = IlsNav.coordonnees((point.x - a.carte.seuilX) / a.carte.pxParNm,
      (a.carte.seuilY - point.y) / a.carte.pxParNm, a.capDeg);
    const altitude = IlsNav.altitudeIdeale(position.distanceNm, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg);
    assert.ok(Math.abs(position.lateralNm) < 0.06);
    assert.ok(Math.abs(Math.hypot(position.distanceNm - a.ilsDme.distanceNm, position.lateralNm,
      (altitude - a.ilsDme.altitudeFt) / 6076.12) - dme) < 0.03);
    assert.ok(Math.abs(altitude - altitudeAttendue) < 7);
  }
  const dmeBmc = (distance, altitude) => {
    const p = IlsNav.position(distance, 0, a.capDeg);
    return Math.hypot(p.estNm - a.vorDme.estNm, p.nordNm - a.vorDme.nordNm,
      (altitude - a.vorDme.altitudeFt) / 6076.12);
  };
  for (const [dme, x, bmcAttendu] of [
    [0.7, 137.753, 1.5], [4, 206.2, 4.8], [8.9, 265.946, 9.7], [13, 332.705, 13.8],
  ]) {
    const repere = a.profil.reperes.find((r) => r.x === x);
    const distance = repere.distanceNm;
    const altitude = IlsNav.altitudeIdeale(distance, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg);
    const point = IlsNav.positionProfil(distance, altitude, a.profil);
    const dmeIls = Math.hypot(distance - a.ilsDme.distanceNm, (altitude - a.ilsDme.altitudeFt) / 6076.12);
    assert.ok(Math.abs(dmeIls - dme) < 1e-8);
    assert.ok(Math.abs(dmeBmc(distance, altitude) - bmcAttendu) < 0.05);
    assert.ok(Math.abs(point.x - x) < 1e-8);
    assert.ok(Math.abs(point.y - repere.y) < 1e-8);
    if (dme <= 8.9) {
      const yIac = 54.51954 + (265.946 - x) * 54.436 / 130.984;
      assert.ok(Math.abs(point.y - yIac) < 0.01);
    }
  }
  const seuil = IlsNav.positionProfil(0, a.altitudeSeuilFt, a.profil);
  const planSeuil = IlsNav.positionProfil(0, a.altitudeSeuilFt + a.hauteurSeuilFt, a.profil);
  assert.ok(Math.abs(seuil.y - 116.953) < 1e-8);
  assert.ok(planSeuil.y < seuil.y);
  assert.equal(a.hauteurSeuilFt, 50);
  for (const distance of [-a.piste.longueurNm, -0.5, 0]) {
    const positionSol = IlsNav.positionProfil(distance, a.altitudeSeuilFt, a.profil);
    assert.ok(Math.abs(positionSol.y - 116.953) < 1e-8);
    assert.ok(positionSol.x >= 82 && positionSol.x <= 114.818);
  }
  for (const distance of [-0.2, 0, 0.3, 2, 6, 11, 14]) {
    for (const ecart of [-200, 0, 200]) {
      const altitude = IlsNav.altitudeIdeale(distance, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg) + ecart;
      const point = IlsNav.positionProfil(distance, altitude, a.profil);
      const inverse = IlsNav.depuisProfil(point, a.profil);
      assert.ok(Math.abs(inverse.distanceNm - distance) < 1e-8);
      assert.ok(Math.abs(inverse.altitudeFt - altitude) < 1e-8);
    }
  }
});

test("LFBG 23 utilise les markers publiés et le DME CNA sans DME ILS", () => {
  const window = { IlsNav };
  const file = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-lfbg-23.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(file, "utf8"), { window });
  const approche = window.ILS_APPROCHES[0];
  assert.equal(approche.ils.indicatif, "CGC");
  assert.equal(approche.ils.frequence, 109.9);
  assert.equal(approche.ilsDme, undefined);
  assert.equal(approche.vorDme.indicatif, "CNA");
  assert.equal(approche.capDeg, 229);
  assert.equal(approche.hauteurSeuilFt, 51);
  assert.deepEqual(Array.from(approche.markers, (m) => [m.type, m.distanceNm]), [["OM", 4], ["MM", 0.6]]);
  const cnaCarte = IlsNav.appliquerCalage({ x: 286.5, y: 443.5 }, approche.surimpression);
  assert.ok(Math.hypot(cnaCarte.x - 875, cnaCarte.y - 993) < 1e-8);
  const cnaSimulation = {
    x: approche.carte.seuilX + approche.vorDme.estNm * approche.carte.pxParNm,
    y: approche.carte.seuilY - approche.vorDme.nordNm * approche.carte.pxParNm,
  };
  assert.ok(Math.hypot(cnaCarte.x - cnaSimulation.x, cnaCarte.y - cnaSimulation.y) / approche.carte.pxParNm < 0.1);
  const fafCarte = IlsNav.appliquerCalage({ x: 410.6, y: 340.6 }, approche.surimpression);
  const fafSol = IlsNav.position(6.1, 0, approche.capDeg);
  assert.ok(Math.hypot(fafCarte.x - approche.carte.seuilX - fafSol.estNm * approche.carte.pxParNm,
    fafCarte.y - approche.carte.seuilY + fafSol.nordNm * approche.carte.pxParNm) / approche.carte.pxParNm < 0.1);
  // Trait du plan IAC : du point (132, 106) au point (326, 41), en unités SVG.
  for (const distance of [2, 4, 6.1]) {
    const altitude = IlsNav.altitudeIdeale(distance, 100, 51, 3);
    const point = IlsNav.positionProfil(distance, altitude, approche.profil);
    const yIac = 106 - (point.x - 132) * 65 / 194;
    assert.ok(Math.abs(point.y - yIac) < 3, `${distance} NM : écart ${point.y - yIac}`);
    const inverse = IlsNav.depuisProfil(point, approche.profil);
    assert.ok(Math.abs(inverse.distanceNm - distance) < 1e-10);
    assert.ok(Math.abs(inverse.altitudeFt - altitude) < 1e-10);
  }
  const dme = (distance) => {
    const p = IlsNav.position(distance, 0, approche.capDeg);
    const altitude = IlsNav.altitudeIdeale(distance, approche.altitudeSeuilFt, approche.hauteurSeuilFt, approche.penteDeg);
    return Math.hypot(p.estNm - approche.vorDme.estNm, p.nordNm - approche.vorDme.nordNm,
      (altitude - approche.vorDme.altitudeFt) / 6076.12);
  };
  assert.ok(Math.abs(dme(4) - 4.4) < 0.1);
  assert.ok(Math.abs(dme(0.6) - 1) < 0.1);
  assert.ok(Math.abs(dme(6.1) - 6.5) < 0.1);
  assert.ok(Math.abs(IlsNav.altitudeIdeale(6.1, 100, 51, 3) - 2100) < 15);
});

test("LFLB 18 cale le FAF et le profil inversé sur l'approche à forte pente", () => {
  const window = { IlsNav };
  const file = require("node:path").join(__dirname, "../docs/radionav/scenarios/ils-lflb-18.js");
  require("node:vm").runInNewContext(require("node:fs").readFileSync(file, "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  assert.equal(a.capDeg, 175);
  assert.equal(a.penteDeg, 4.46);
  assert.equal(a.ilsDme.indicatif, "CY");
  assert.equal(a.vorDme.indicatif, "CBY");
  assert.ok(Math.abs(IlsNav.altitudeIdeale(12, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg) - 6500) < 10);
  const faf = IlsNav.positionProfil(12, IlsNav.altitudeIdeale(12, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg), a.profil);
  assert.ok(Math.abs(faf.x - 138.3) < 0.1);
  for (const distance of [12, 8.8, 6, 2.4, 1, 0]) {
    const altitude = IlsNav.altitudeIdeale(distance, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg);
    const point = IlsNav.positionProfil(distance, altitude, a.profil);
    const yIac = 28.42017 + (point.x - 144.53543) * 79.94266 / 262.38;
    assert.ok(Math.abs(point.y - yIac) < 0.1, `${distance} NM : écart ${point.y - yIac}`);
    const inverse = IlsNav.depuisProfil(point, a.profil);
    assert.ok(Math.abs(inverse.distanceNm - distance) < 1e-8);
    assert.ok(Math.abs(inverse.altitudeFt - altitude) < 1e-8);
  }
  const retour = IlsNav.depuisProfil(faf, a.profil);
  assert.ok(Math.abs(retour.distanceNm - 12) < 1e-8);
  const fafCarte = IlsNav.appliquerCalage({ x: 440.67, y: 146.67 }, a.surimpression);
  const sol = IlsNav.position(12, 0, a.capDeg + a.declinaisonDeg);
  assert.ok(Math.hypot(fafCarte.x - a.carte.seuilX - sol.estNm * a.carte.pxParNm,
    fafCarte.y - a.carte.seuilY + sol.nordNm * a.carte.pxParNm) / a.carte.pxParNm < 0.25);
});

test("le guidage converge progressivement vers l'axe et le plan sans saut initial", () => {
  const approche = { capDeg: 180, altitudeSeuilFt: 150, hauteurSeuilFt: 0, penteDeg: 3 };
  for (const signe of [-1, 1]) {
    let c = { distanceNm: 12, lateralNm: signe, altitudeFt: IlsNav.altitudeIdeale(12, 150, 0, 3) + signe * 500, capDeg: 180, taux: IlsNav.tauxDescente(120, 3), vitesse: 120 };
    const premier = IlsNav.guidage(c, approche, 0.1);
    assert.ok(Math.abs(premier.capDeg - c.capDeg) <= 0.300001);
    assert.ok(Math.abs(premier.taux - c.taux) <= 8.000001);
    for (let i = 0; i < 1800; i++) {
      Object.assign(c, IlsNav.guidage(c, approche, 0.1));
      const angle = (c.capDeg - approche.capDeg) * Math.PI / 180;
      c.lateralNm += c.vitesse / 3600 * Math.sin(angle) * 0.1;
      c.distanceNm -= c.vitesse / 3600 * Math.cos(angle) * 0.1;
      c.altitudeFt -= c.taux / 60 * 0.1;
    }
    assert.ok(Math.abs(c.lateralNm) < 0.1, JSON.stringify(c));
    assert.ok(Math.abs(c.altitudeFt - IlsNav.altitudeIdeale(c.distanceNm, 150, 0, 3)) < 50, JSON.stringify(c));
  }
});

test("le plan est capturé progressivement depuis de grands écarts, au-dessus et en dessous", () => {
  const approche = { capDeg: 180, altitudeSeuilFt: 150, hauteurSeuilFt: 0, penteDeg: 3 };
  for (const ecart of [-1500, 1500]) {
    const c = { distanceNm: 12, lateralNm: 0, altitudeFt: IlsNav.altitudeIdeale(12, 150, 0, 3) + ecart,
      capDeg: 180, taux: IlsNav.tauxDescente(120, 3), vitesse: 120 };
    for (let i = 0; i < 1800; i++) {
      Object.assign(c, IlsNav.guidage(c, approche, 0.1));
      assert.ok(Math.abs(c.taux) <= 2000);
      c.distanceNm -= c.vitesse / 3600 * 0.1;
      c.altitudeFt -= c.taux / 60 * 0.1;
      if (i === 599) assert.ok(Math.abs(c.altitudeFt - IlsNav.altitudeIdeale(c.distanceNm, 150, 0, 3)) < 700);
    }
    assert.ok(Math.abs(c.altitudeFt - IlsNav.altitudeIdeale(c.distanceNm, 150, 0, 3)) < 100);
  }
});

test("le guidage vertical tient compte de la vitesse réellement dirigée vers le seuil", () => {
  const approche = { capDeg: 180, altitudeSeuilFt: 150, hauteurSeuilFt: 0, penteDeg: 3 };
  const c = { distanceNm: 10, lateralNm: 0, altitudeFt: IlsNav.altitudeIdeale(10, 150, 0, 3),
    capDeg: 270, taux: 0, vitesse: 120 };
  const resultat = IlsNav.guidage(c, approche, 1);
  const vitesseAxe = c.vitesse * Math.cos((resultat.capDeg - approche.capDeg) * Math.PI / 180);
  assert.ok(Math.abs(resultat.taux - IlsNav.tauxDescente(vitesseAxe, 3)) < 1e-8);
});

test("sous le plan le guidage stabilise rapidement et récupère le plan sans montée", () => {
  const approche = { capDeg: 180, altitudeSeuilFt: 150, hauteurSeuilFt: 0, penteDeg: 3 };
  const c = { distanceNm: 5, lateralNm: 0, altitudeFt: IlsNav.altitudeIdeale(5, 150, 0, 3) - 200,
    capDeg: 180, taux: IlsNav.tauxDescente(120, 3), vitesse: 120 };
  for (let i = 0; i < 350; i++) {
    Object.assign(c, IlsNav.guidage(c, approche, 0.1));
    assert.ok(c.taux >= 0);
    c.distanceNm -= c.vitesse / 3600 * 0.1;
    c.altitudeFt -= c.taux / 60 * 0.1;
    if (i === 100) assert.ok(c.taux < 100);
  }
  const ecart = c.altitudeFt - IlsNav.altitudeIdeale(c.distanceNm, 150, 0, 3);
  assert.ok(Math.abs(ecart) < 40, `écart restant : ${ecart}`);
});

test("l'exagération ne modifie que les écarts et se neutralise en facteur un", () => {
  const approche = { altitudeSeuilFt: 151, hauteurSeuilFt: 0, penteDeg: 3 };
  const ideal = IlsNav.altitudeIdeale(5, 151, 0, 3);
  assert.deepEqual(IlsNav.positionExageree(5, -0.5, ideal + 200, approche, 3), { lateralNm: -1.5, altitudeFt: ideal + 600 });
  assert.deepEqual(IlsNav.positionExageree(5, -0.5, ideal + 200, approche, 1), { lateralNm: -0.5, altitudeFt: ideal + 200 });
});
