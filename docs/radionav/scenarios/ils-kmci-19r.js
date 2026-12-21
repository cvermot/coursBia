// Les repères MM et PEAKA servent au calage approximatif de la carte IAC.
const seuilKmci19r = { x: 704, y: 732 };
const pxParNmKmci19r = 46.5;
const mmKmci19r = window.IlsNav.position(0.5, 0, 193);
const peakaKmci19r = window.IlsNav.position(4.3, 0, 193);
const calageKmci19r = window.IlsNav.calageDeuxPoints(
  { x: 196.3, y: 267.5 }, { x: 213.2, y: 191.5 },
  { x: seuilKmci19r.x + mmKmci19r.estNm * pxParNmKmci19r,
    y: seuilKmci19r.y - mmKmci19r.nordNm * pxParNmKmci19r },
  { x: seuilKmci19r.x + peakaKmci19r.estNm * pxParNmKmci19r,
    y: seuilKmci19r.y - peakaKmci19r.nordNm * pxParNmKmci19r },
);
const longueurPisteKmci19r = 10801 / 6076.12;
const profilSeuilXKmci19r = 57.846667;
const profilSeuilYKmci19r = 92.973336;
const profilPlanKmci19r = (x) => 85.199996 - (x - 67.926667) * 26.28 / 148.96;
const profilPxParFtKmci19r = (profilSeuilYKmci19r - profilPlanKmci19r(profilSeuilXKmci19r)) / 55;
const penteKmci19r = Math.tan(3 * Math.PI / 180);
const distanceToucherKmci19r = -55 / (6076.12 * penteKmci19r);
const profilToucherXKmci19r = 67.926667 +
  (85.199996 - profilSeuilYKmci19r) * 148.96 / 26.28;
// PEAKA est à 4,3 NM du seuil et à 6,3 NM obliques du DME sur le plan.
const altitudePeakaKmci19r = 991 + 55 + 4.3 * 6076.12 * penteKmci19r;
const reculDmeKmci19r = Math.sqrt(6.3 ** 2 - ((altitudePeakaKmci19r - 991) / 6076.12) ** 2) - 4.3;

(window.ILS_APPROCHES = window.ILS_APPROCHES || []).push({
  id: "kmci-19r",
  nom: "KMCI ILS 19R",
  image: "ils-kmci-19R",
  capDeg: 191,
  declinaisonDeg: 2,
  penteDeg: 3,
  altitudeSeuilFt: 991,
  hauteurSeuilFt: 55,
  piste: { longueurNm: longueurPisteKmci19r, largeurNm: 150 / 6076.12, decelerationKtParSec: 5.8 },
  ilsDme: { indicatif: "IPAJ", frequence: 109.10, distanceNm: -reculDmeKmci19r, altitudeFt: 991 },
  vorDme: { indicatif: "MCI", frequence: 113.25, estNm: -0.757, nordNm: -2.217, altitudeFt: 1017, obsDeg: 191 },
  markers: [
    { type: "MM", distanceNm: 0.5, altitudeFt: 991 },
    { type: "IM", distanceNm: 0.15, altitudeFt: 991 },
  ],
  carte: {
    image: "img/ils-kmci.png",
    largeur: 1423,
    hauteur: 1287,
    zoomInitial: 2,
    seuilX: seuilKmci19r.x,
    seuilY: seuilKmci19r.y,
    pxParNm: pxParNmKmci19r,
  },
  surimpression: { ...calageKmci19r, largeur: 469.12, hauteur: 367.84518 },
  profil: {
    largeur: 318.79999,
    hauteur: 102.83334,
    seuilX: profilSeuilXKmci19r,
    seuilY: profilSeuilYKmci19r,
    altitudeSeuilFt: 991,
    hauteurSeuilFt: 55,
    penteDeg: 3,
    pxParFt: profilPxParFtKmci19r,
    ancrageRoues: true,
    reperes: [
      { distanceNm: -longueurPisteKmci19r, x: 0.26,
        y: profilSeuilYKmci19r - (55 - longueurPisteKmci19r * 6076.12 * penteKmci19r) * profilPxParFtKmci19r },
      ...[
        { distanceNm: distanceToucherKmci19r, x: profilToucherXKmci19r },
        { distanceNm: 0, x: profilSeuilXKmci19r },
        { distanceNm: 0.15, x: 67.753333 },
        { distanceNm: 0.5, x: 81.74 },
        { distanceNm: 4.3, x: 184.99333 },
        { distanceNm: 5.3, x: 269.56666 },
      ].map((repere) => ({ ...repere, y: profilPlanKmci19r(repere.x) })),
    ],
  },
  depart: { distanceNm: 5.3, vitesseKt: 120 },
});
