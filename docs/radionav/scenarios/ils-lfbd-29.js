// Même échelle VFR que LFBD 23 ; seuil et direction de BMC approximés depuis leurs coordonnées.
const pxParNmLfbd29 = 25.831800372191534;
const seuilLfbd29 = { x: 737, y: 908 };
const bmcLfbd29 = { estNm: -0.796, nordNm: 0.082 };
const distanceFafLfbd29 = Math.sqrt(8.9 ** 2 - ((3000 - 214) / 6076.12) ** 2);
const fafSolLfbd29 = window.IlsNav.position(distanceFafLfbd29, 0, 286);
const calageLfbd29 = window.IlsNav.calageDeuxPoints(
  { x: 350, y: 369.5 }, { x: 459, y: 397.5 },
  { x: seuilLfbd29.x + bmcLfbd29.estNm * pxParNmLfbd29,
    y: seuilLfbd29.y - bmcLfbd29.nordNm * pxParNmLfbd29 },
  { x: seuilLfbd29.x + fafSolLfbd29.estNm * pxParNmLfbd29,
    y: seuilLfbd29.y - fafSolLfbd29.nordNm * pxParNmLfbd29 },
);
// Le trait IAC est schématique ; prolonger sa pente jusqu'au repère BEI.
const profilSeuilXLfbd29 = 114.818;
const profilFafXLfbd29 = 265.946;
const profilPlanLfbd29 = (x) => 54.51954 + (profilFafXLfbd29 - x) * 54.436 / 130.984;
const profilSeuilYLfbd29 = profilPlanLfbd29(profilSeuilXLfbd29);

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lfbd-29",
  nom: "LFBD ILS 29",
  image: "ils-lfbd-29",
  capDeg: 286,
  penteDeg: 3,
  altitudeSeuilFt: 160,
  hauteurSeuilFt: 0,
  piste: { longueurNm: 2415 / 1852, largeurNm: 45 / 1852, decelerationKtParSec: 5.8 },
  ilsDme: { indicatif: "BEI", frequence: 111.15, distanceNm: 0, altitudeFt: 214 },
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
    pxParNm: (profilFafXLfbd29 - profilSeuilXLfbd29) / distanceFafLfbd29,
    pxParFt: (profilSeuilYLfbd29 - 54.51954) /
      (distanceFafLfbd29 * 6076.12 * Math.tan(3 * Math.PI / 180)),
  },
  depart: {
    distanceNm: distanceFafLfbd29,
    vitesseKt: 120,
  },
});
