// Repères communs approximatifs : balise CNA et méridien 0° sur les deux cartes.
const calageLfbg23 = window.IlsNav.calageDeuxPoints(
  { x: 286.5, y: 443.5 }, { x: 615.5, y: 443.5 },
  { x: 875, y: 993 }, { x: 1598, y: 993 },
);
// L'échelle et le seuil de la carte VFR restent indépendants du calage IAC.
const pxParNmLfbg23 = 54.46167938931298;
// Le trait IAC est schématique : privilégier son alignement entre l'OM et le FAF.
const profilSeuilXLfbg23 = 122;
const profilSeuilYLfbg23 = 114.5;
const profilPxParNmLfbg23 = (249 - profilSeuilXLfbg23) / 4;
const profilFafXLfbg23 = profilSeuilXLfbg23 + 6.1 * profilPxParNmLfbg23;
const profilFafYLfbg23 = 106 - (profilFafXLfbg23 - 132) * 65 / 194;

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "lfbg-23",
  nom: "LFBG ILS 23",
  image: "ils-lfbg-23",
  capDeg: 229,
  penteDeg: 3,
  altitudeSeuilFt: 100,
  hauteurSeuilFt: 51,
  piste: { longueurNm: (2420 - 215) / 1852, largeurNm: 45 / 1852, decelerationKtParSec: 5.8 },
  ils: { indicatif: "CGC", frequence: 109.90 },
  vorDme: { indicatif: "CNA", frequence: 114.65, estNm: -0.371, nordNm: -0.100, altitudeFt: 78, obsDeg: 229 },
  markers: [
    { type: "OM", distanceNm: 4, altitudeFt: 100 },
    { type: "MM", distanceNm: 0.6, altitudeFt: 100 },
  ],
  carte: {
    image: "img/ils-lfbg.png",
    largeur: 1980,
    hauteur: 1309,
    zoomInitial: 2,
    seuilX: 864 + 0.617 * pxParNmLfbg23,
    seuilY: 993 - 0.176 * pxParNmLfbg23,
    pxParNm: pxParNmLfbg23,
  },
  surimpression: {
    ...calageLfbg23,
    largeur: 680.85357,
    hauteur: 563.58677,
  },
  profil: {
    largeur: 413.12356,
    hauteur: 146.29295,
    seuilX: profilSeuilXLfbg23,
    seuilY: profilSeuilYLfbg23,
    altitudeSeuilFt: 100,
    pxParNm: profilPxParNmLfbg23,
    pxParFt: (profilSeuilYLfbg23 - profilFafYLfbg23) /
      (51 + 6.1 * 6076.12 * Math.tan(3 * Math.PI / 180)),
  },
  depart: {
    distanceNm: 6.1,
    vitesseKt: 120,
  },
});
