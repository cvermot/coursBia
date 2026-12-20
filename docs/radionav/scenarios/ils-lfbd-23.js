const calageLfbd23 = window.IlsNav.calageDeuxPoints(
  { x: 352, y: 409 }, { x: 132, y: 119 },
  { x: 720, y: 903 }, { x: 302, y: 353 },
);
const fafLfbd23 = window.IlsNav.appliquerCalage({ x: 441, y: 322 }, calageLfbd23);
// BD est à 0,6 NM après le seuil ; le FAF est à 8,9 NM obliques de BD.
const distanceFafLfbd23 = Math.sqrt(8.9 ** 2 - ((3000 - 207) / 6076.12) ** 2) - 0.6;

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lfbd-23",
  nom: "LFBD ILS 23",
  image: "ils-lfbd-23",
  capDeg: 225,
  penteDeg: 3,
  altitudeSeuilFt: 151,
  hauteurSeuilFt: 0,
  ilsDme: { indicatif: "BD", frequence: 110.30, distanceNm: -0.6, altitudeFt: 207 },
  // Direction approximative de BMC depuis le seuil, distance calée à 1,6 NM.
  vorDme: { indicatif: "BMC", frequence: 113.75, estNm: -1.241, nordNm: -1.010, altitudeFt: 161, obsDeg: 225 },
  carte: {
    image: "img/ils-lfbd.png",
    largeur: 1536,
    hauteur: 1303,
    zoomInitial: 2,
    seuilX: 720,
    seuilY: 903,
    pxParNm: Math.hypot(fafLfbd23.x - 720, fafLfbd23.y - 903) / distanceFafLfbd23,
  },
  surimpression: {
    ...calageLfbd23,
    largeur: 681.18127,
    hauteur: 527.432,
  },
  profil: {
    largeur: 383.24099,
    hauteur: 124.64453,
    seuilX: 137,
    seuilY: 92,
    altitudeSeuilFt: 151,
    pxParNm: (275 - 137) / distanceFafLfbd23,
    // L'IAC est schématique : caler le plan calculé sur son tracé dessiné.
    pxParFt: (92 - 35) / (distanceFafLfbd23 * 6076.12 * Math.tan(3 * Math.PI / 180)),
  },
  depart: {
    distanceNm: 10,
    vitesseKt: 120,
  },
});
