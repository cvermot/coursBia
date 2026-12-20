// Repères approximatifs communs : VOR-DME CBY et seuil 18.
const calageLflb18 = window.IlsNav.calageDeuxPoints(
  { x: 347.3, y: 99.3 }, { x: 453.3, y: 387 },
  { x: 739, y: 253 }, { x: 937.5, y: 801.5 },
);
const seuilLflb18 = { x: 937.5, y: 801.5 };
const penteLflb18 = 4.46;
const hauteurLflb18 = 46;
const distanceFafLflb18 = 12;
const altitudeFafLflb18 = window.IlsNav.altitudeIdeale(distanceFafLflb18, 769, hauteurLflb18, penteLflb18);
// Le trait IAC est schématique et ne rejoint pas la piste dessinée.
const profilPlanLflb18 = (x) => 28.42017 + (x - 144.53543) * 79.94266 / 262.38;
const profilSeuilXLflb18 = 417.7;
const profilFafXLflb18 = 138.3;
const profilPxParFtLflb18 = (profilPlanLflb18(profilSeuilXLflb18) - profilPlanLflb18(profilFafXLflb18)) /
  (altitudeFafLflb18 - 769 - hauteurLflb18);

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lflb-18",
  nom: "LFLB ILS Z 18",
  image: "ils-lflb-18",
  capDeg: 175,
  declinaisonDeg: 1.7,
  penteDeg: penteLflb18,
  altitudeSeuilFt: 769,
  hauteurSeuilFt: hauteurLflb18,
  piste: { longueurNm: 1790 / 1852, largeurNm: 45 / 1852, decelerationKtParSec: 5.8 },
  ilsDme: { indicatif: "CY", frequence: 109.50, distanceNm: -0.1, altitudeFt: 769 },
  vorDme: { indicatif: "CBY", frequence: 115.40, estNm: -5.13, nordNm: 14.21, altitudeFt: 4783, obsDeg: 114 },
  carte: {
    image: "img/ils-lflb.png",
    largeur: 1705,
    hauteur: 1306,
    zoomInitial: 2,
    seuilX: seuilLflb18.x,
    seuilY: seuilLflb18.y,
    pxParNm: 38.7,
  },
  surimpression: {
    ...calageLflb18,
    largeur: 680.89062,
    hauteur: 592.36266,
  },
  profil: {
    largeur: 449.14474,
    hauteur: 145.73828,
    seuilX: profilSeuilXLflb18,
    seuilY: profilPlanLflb18(profilSeuilXLflb18) + hauteurLflb18 * profilPxParFtLflb18,
    altitudeSeuilFt: 769,
    pxParNm: (profilFafXLflb18 - profilSeuilXLflb18) / distanceFafLflb18,
    pxParFt: profilPxParFtLflb18,
  },
  depart: {
    distanceNm: distanceFafLflb18,
    vitesseKt: 120,
  },
});
