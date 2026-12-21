// Même échelle VFR que LFBD 29 ; seuil approximé depuis ses coordonnées.
// Coordonnées approximatives : https://skyvector.com/airport/LFBD/Bordeaux-Merignac-Airport
const pxParNmLfbd23 = 25.831800372191534;
const seuilLfbd23 = { x: 720 + 0.61 * pxParNmLfbd23, y: 903 - 0.60 * pxParNmLfbd23 };
const hauteurSeuilLfbd23 = 50;
const penteLfbd23 = Math.tan(3 * Math.PI / 180);
// Caler BD pour passer à 1 420 ft sur le plan au SDF, à 4 NM BD.
const distanceSdfLfbd23 = (1420 - 151 - hauteurSeuilLfbd23) / (6076.12 * penteLfbd23);
const reculBdLfbd23 = Math.sqrt(4 ** 2 - ((1420 - 207) / 6076.12) ** 2) - distanceSdfLfbd23;
const bmcLfbd23 = window.IlsNav.position(-reculBdLfbd23 - 1, 0.16, 225);
const distancePlanLfbd23 = (dme) => {
  const delta = (151 + hauteurSeuilLfbd23 - 207) / 6076.12;
  const a = 1 + penteLfbd23 ** 2;
  const b = reculBdLfbd23 + delta * penteLfbd23;
  return (-b + Math.sqrt(b ** 2 - a * (reculBdLfbd23 ** 2 + delta ** 2 - dme ** 2))) / a;
};
const distanceFafLfbd23 = distancePlanLfbd23(8.9);
const fafSolLfbd23 = window.IlsNav.position(distanceFafLfbd23, 0, 225);
const sdfSolLfbd23 = window.IlsNav.position(distanceSdfLfbd23, 0, 225);
const calageLfbd23 = window.IlsNav.calageDeuxPoints(
  { x: 395.557, y: 368.49 }, { x: 441, y: 322 },
  { x: seuilLfbd23.x + sdfSolLfbd23.estNm * pxParNmLfbd23,
    y: seuilLfbd23.y - sdfSolLfbd23.nordNm * pxParNmLfbd23 },
  { x: seuilLfbd23.x + fafSolLfbd23.estNm * pxParNmLfbd23,
    y: seuilLfbd23.y - fafSolLfbd23.nordNm * pxParNmLfbd23 },
);
// Les distances du profil IAC sont schématiques, et non à l'échelle.
const profilSeuilXLfbd23 = 118.11568 + reculBdLfbd23 / 0.6 * (136.937 - 118.11568);
const profilSeuilYLfbd23 = 98.5909;
const profilPlanLfbd23 = (x) => 66.16157 + (195.90633 - x) * (66.16157 - 34.5) / (275.11166 - 195.90633);
const profilPxParFtLfbd23 = (profilSeuilYLfbd23 - profilPlanLfbd23(profilSeuilXLfbd23)) / hauteurSeuilLfbd23;
const longueurPisteLfbd23 = 3100 / 1852;

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lfbd-23",
  nom: "LFBD ILS 23",
  image: "ils-lfbd-23",
  capDeg: 225,
  penteDeg: 3,
  altitudeSeuilFt: 151,
  hauteurSeuilFt: hauteurSeuilLfbd23,
  piste: { longueurNm: longueurPisteLfbd23, largeurNm: 45 / 1852, decelerationKtParSec: 5.8 },
  ilsDme: { indicatif: "BD", frequence: 110.30, distanceNm: -reculBdLfbd23, altitudeFt: 207 },
  vorDme: { indicatif: "BMC", frequence: 113.75, ...bmcLfbd23, altitudeFt: 161, obsDeg: 225 },
  carte: {
    image: "img/ils-lfbd.png",
    largeur: 1536,
    hauteur: 1303,
    zoomInitial: 2,
    seuilX: seuilLfbd23.x,
    seuilY: seuilLfbd23.y,
    pxParNm: pxParNmLfbd23,
  },
  surimpression: {
    ...calageLfbd23,
    largeur: 681.18127,
    hauteur: 527.432,
  },
  profil: {
    largeur: 383.24099,
    hauteur: 124.64453,
    seuilX: profilSeuilXLfbd23,
    seuilY: profilSeuilYLfbd23,
    altitudeSeuilFt: 151,
    hauteurSeuilFt: hauteurSeuilLfbd23,
    penteDeg: 3,
    pxParFt: profilPxParFtLfbd23,
    ancrageRoues: true,
    reperes: [
      // Garder le sol horizontal de l'autre côté du seuil malgré l'échelle schématique.
      { distanceNm: -longueurPisteLfbd23, x: 85.7,
        y: profilSeuilYLfbd23 - (hauteurSeuilLfbd23 -
          longueurPisteLfbd23 * 6076.12 * penteLfbd23) * profilPxParFtLfbd23 },
      ...[
        { distanceNm: 0, x: profilSeuilXLfbd23 },
        { distanceNm: distancePlanLfbd23(0.6), x: 136.937 },
        { distanceNm: distanceSdfLfbd23, x: 195.90633 },
        { distanceNm: distanceFafLfbd23, x: 275.11166 },
      ].map((repere) => ({ ...repere, y: profilPlanLfbd23(repere.x) })),
    ],
  },
  depart: {
    distanceNm: 10,
    vitesseKt: 120,
  },
});
