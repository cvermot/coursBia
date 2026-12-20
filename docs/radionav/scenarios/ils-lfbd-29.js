// Même échelle VFR que LFBD 23 ; seuil approximé depuis ses coordonnées.
const pxParNmLfbd29 = 25.831800372191534;
const seuilLfbd29 = { x: 737, y: 908 };
const hauteurSeuilLfbd29 = 50;
const penteLfbd29 = Math.tan(3 * Math.PI / 180);
// Caler BEI pour passer à 1 440 ft sur le plan au SDF, à 4 NM BEI.
const distanceSdfLfbd29 = (1440 - 160 - hauteurSeuilLfbd29) / (6076.12 * penteLfbd29);
const reculBeiLfbd29 = Math.sqrt(4 ** 2 - ((1440 - 214) / 6076.12) ** 2) - distanceSdfLfbd29;
const bmcLfbd29 = window.IlsNav.position(-reculBeiLfbd29 - 0.8, -0.14, 286);
// Distance au seuil sur le plan, pour une indication DME BEI oblique donnée.
const distancePlanLfbd29 = (dme) => {
  const delta = (160 + hauteurSeuilLfbd29 - 214) / 6076.12;
  const a = 1 + penteLfbd29 ** 2;
  const b = reculBeiLfbd29 + delta * penteLfbd29;
  return (-b + Math.sqrt(b ** 2 - a * (reculBeiLfbd29 ** 2 + delta ** 2 - dme ** 2))) / a;
};
const distanceFafLfbd29 = distancePlanLfbd29(8.9);
const fafSolLfbd29 = window.IlsNav.position(distanceFafLfbd29, 0, 286);
const maptSolLfbd29 = window.IlsNav.position(distancePlanLfbd29(0.7), 0, 286);
const calageLfbd29 = window.IlsNav.calageDeuxPoints(
  { x: 370.903, y: 373.179 }, { x: 459, y: 397.5 },
  { x: seuilLfbd29.x + maptSolLfbd29.estNm * pxParNmLfbd29,
    y: seuilLfbd29.y - maptSolLfbd29.nordNm * pxParNmLfbd29 },
  { x: seuilLfbd29.x + fafSolLfbd29.estNm * pxParNmLfbd29,
    y: seuilLfbd29.y - fafSolLfbd29.nordNm * pxParNmLfbd29 },
);
// Le profil IAC n'est pas à l'échelle : les repères DME imposent une interpolation.
const profilSeuilXLfbd29 = 114.818, profilSeuilYLfbd29 = 116.953;
const profilPlanLfbd29 = (x) => 54.51954 + (265.946 - x) * 54.436 / 130.984;
const longueurPisteLfbd29 = 2415 / 1852;

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lfbd-29",
  nom: "LFBD ILS 29",
  image: "ils-lfbd-29",
  capDeg: 286,
  penteDeg: 3,
  altitudeSeuilFt: 160,
  hauteurSeuilFt: hauteurSeuilLfbd29,
  piste: { longueurNm: longueurPisteLfbd29, largeurNm: 45 / 1852, decelerationKtParSec: 5.8 },
  ilsDme: { indicatif: "BEI", frequence: 111.15, distanceNm: -reculBeiLfbd29, altitudeFt: 214 },
  vorDme: { indicatif: "BMC", frequence: 113.75, ...bmcLfbd29, altitudeFt: 161, obsDeg: 286 },
  carte: {
    image: "img/ils-lfbd.png",
    largeur: 1536,
    hauteur: 1303,
    zoomInitial: 2,
    seuilX: seuilLfbd29.x,
    seuilY: seuilLfbd29.y,
    pxParNm: pxParNmLfbd29,
  },
  surimpression: {
    ...calageLfbd29,
    largeur: 681.55395,
    hauteur: 527.44262,
  },
  profil: {
    largeur: 375.96197,
    hauteur: 142.40234,
    seuilX: profilSeuilXLfbd29,
    seuilY: profilSeuilYLfbd29,
    altitudeSeuilFt: 160,
    hauteurSeuilFt: hauteurSeuilLfbd29,
    penteDeg: 3,
    pxParFt: 1 / hauteurSeuilLfbd29,
    alignerRouesSol: true,
    reperes: [
      // Garder le sol horizontal de l'autre côté du seuil malgré l'échelle schématique.
      { distanceNm: -longueurPisteLfbd29, x: 82,
        y: profilSeuilYLfbd29 - (hauteurSeuilLfbd29 -
          longueurPisteLfbd29 * 6076.12 * penteLfbd29) / hauteurSeuilLfbd29 },
      { distanceNm: 0, x: profilSeuilXLfbd29, y: 115.953 },
      ...[
        { distanceNm: distancePlanLfbd29(0.7), x: 137.753 },
        { distanceNm: distanceSdfLfbd29, x: 206.2 },
        { distanceNm: distanceFafLfbd29, x: 265.946 },
        { distanceNm: distancePlanLfbd29(13), x: 332.705 },
      ].map((repere) => ({ ...repere, y: profilPlanLfbd29(repere.x) })),
    ],
  },
  depart: {
    distanceNm: distanceFafLfbd29,
    vitesseKt: 120,
  },
});
