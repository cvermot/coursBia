const calageLfbd23 = window.IlsNav.calageDeuxPoints(
  { x: 352, y: 409 }, { x: 132, y: 119 },
  { x: 720, y: 903 }, { x: 302, y: 353 },
);
const fafLfbd23 = window.IlsNav.appliquerCalage({ x: 441, y: 322 }, calageLfbd23);
// BD est à 0,6 NM après le seuil ; le FAF est à 8,9 NM obliques de BD.
const distanceFafLfbd23 = Math.sqrt(8.9 ** 2 - ((3000 - 207) / 6076.12) ** 2) - 0.6;
// Depuis le repère du terrain, le seuil est à environ 0,61 NM à l'est et 0,60 NM au nord.
// Coordonnées approximatives : https://skyvector.com/airport/LFBD/Bordeaux-Merignac-Airport
const terrainLfbd = { x: 720, y: 903 };
const deltaSeuil = { x: 0.61, y: -0.60 };
const dxFaf = fafLfbd23.x - terrainLfbd.x, dyFaf = fafLfbd23.y - terrainLfbd.y;
const produit = dxFaf * deltaSeuil.x + dyFaf * deltaSeuil.y;
const coefficient = distanceFafLfbd23 ** 2 - deltaSeuil.x ** 2 - deltaSeuil.y ** 2;
const pxParNmLfbd23 = (Math.sqrt(produit ** 2 + coefficient * (dxFaf ** 2 + dyFaf ** 2)) - produit) / coefficient;
const seuilLfbd23 = { x: terrainLfbd.x + deltaSeuil.x * pxParNmLfbd23,
  y: terrainLfbd.y + deltaSeuil.y * pxParNmLfbd23 };

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lfbd-23",
  nom: "LFBD ILS 23",
  image: "ils-lfbd-23",
  capDeg: 225,
  penteDeg: 3,
  altitudeSeuilFt: 151,
  hauteurSeuilFt: 0,
  piste: { longueurNm: 3100 / 1852, largeurNm: 45 / 1852, decelerationKtParSec: 5.8 },
  ilsDme: { indicatif: "BD", frequence: 110.30, distanceNm: -0.6, altitudeFt: 207 },
  // Direction approximative de BMC depuis le seuil, distance calée à 1,6 NM.
  vorDme: { indicatif: "BMC", frequence: 113.75, estNm: -1.241, nordNm: -1.010, altitudeFt: 161, obsDeg: 225 },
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
    seuilX: 118,
    seuilY: 95,
    altitudeSeuilFt: 151,
    pxParNm: (275 - 118) / distanceFafLfbd23,
    // L'IAC est schématique : caler le plan calculé sur son tracé dessiné.
    pxParFt: (95 - 35) / (distanceFafLfbd23 * 6076.12 * Math.tan(3 * Math.PI / 180)),
  },
  depart: {
    distanceNm: 10,
    vitesseKt: 120,
  },
});
