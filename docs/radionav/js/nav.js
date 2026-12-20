// Calculs purs de navigation (aucun accès au DOM) — utilisables aussi sous Node pour les tests.
(function (root) {
  const KM_PAR_NM = 1.852;
  const M_PAR_FT = 0.3048;
  const PLEINE_ECHELLE_DEG = 10; // déviation de l'aiguille en bout d'échelle
  const ZONE_AMBIGUE_DEG = 5; // de part et d'autre de la perpendiculaire à la radiale
  const CONE_SILENCE_DEG = 60; // site au-delà duquel on est dans le cône de silence

  const norm360 = (a) => ((a % 360) + 360) % 360;
  // écart signé a-b ramené dans ]-180 ; 180]
  const ecart = (a, b) => {
    const d = norm360(a - b);
    return d > 180 ? d - 360 : d;
  };

  const Nav = {
    KM_PAR_NM, M_PAR_FT, PLEINE_ECHELLE_DEG,
    norm360, ecart,
    nmVersKm: (v) => v * KM_PAR_NM,
    kmVersNm: (v) => v / KM_PAR_NM,
    ftVersM: (v) => v * M_PAR_FT,
    mVersFt: (v) => v / M_PAR_FT,

    // Radiale (QDR de la balise vers l'avion) en degrés, nord = haut de la carte
    radiale(balise, avion) {
      return norm360((Math.atan2(avion.x - balise.x, balise.y - avion.y) * 180) / Math.PI);
    },
    gisement(balise, avion) {
      return norm360(Nav.radiale(balise, avion) + 180 - avion.capDeg);
    },
    distanceSolKm(balise, avion, kmParPx) {
      return Math.hypot(avion.x - balise.x, avion.y - balise.y) * kmParPx;
    },
    // Avance en temps réel, en s'arrêtant à la première limite de la carte.
    avancer(avion, vitesseKt, secondes, kmParPx, carte) {
      const distance = Nav.nmVersKm(vitesseKt) * secondes / 3600 / kmParPx;
      const angle = avion.capDeg * Math.PI / 180;
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const dx = Math.abs(sin) < 1e-12 ? 0 : distance * sin;
      const dy = Math.abs(cos) < 1e-12 ? 0 : -distance * cos;
      const fractions = [1];
      if (dx > 0) fractions.push((carte.largeurPx - avion.x) / dx);
      if (dx < 0) fractions.push(-avion.x / dx);
      if (dy > 0) fractions.push((carte.hauteurPx - avion.y) / dy);
      if (dy < 0) fractions.push(-avion.y / dy);
      const fraction = Math.max(0, Math.min(...fractions));
      return {
        x: avion.x + dx * fraction,
        y: avion.y + dy * fraction,
        limite: fraction < 1,
      };
    },
    // Distance oblique mesurée par le DME
    distanceObliqueKm(distSolKm, altitudeAvionM, altitudeBaliseM) {
      const dh = (altitudeAvionM - altitudeBaliseM) / 1000;
      return Math.hypot(distSolKm, dh);
    },
    // Inverse : distance au sol correspondant à une distance oblique
    distanceSolDepuisObliqueKm(obliqueKm, altitudeAvionM, altitudeBaliseM) {
      const dh = (altitudeAvionM - altitudeBaliseM) / 1000;
      return Math.sqrt(Math.max(0, obliqueKm * obliqueKm - dh * dh));
    },
    // Portée "en vue directe" (NM) approximée par 1,23 x racine(hauteur en ft)
    porteeNm(hauteurFt) {
      return 1.23 * Math.sqrt(Math.max(0, hauteurFt));
    },

    // Indications du VOR : { flag, versus: 'TO'|'FROM'|null, deviationDeg (positif = aiguille à droite) }
    indicationVor({ radialeDeg, obsDeg, frequenceOk, distSolKm, hauteurM, porteeMaxNm }) {
      const hors = { flag: true, versus: null, deviationDeg: 0 };
      if (!frequenceOk) return hors;
      const hauteurKm = Math.max(0, hauteurM) / 1000;
      if (hauteurKm > 0 && (Math.atan2(hauteurKm, distSolKm) * 180) / Math.PI > CONE_SILENCE_DEG) return hors;
      if ((porteeMaxNm ?? Nav.porteeNm(Nav.mVersFt(hauteurM))) < Nav.kmVersNm(distSolKm)) return hors;

      const psi = ecart(radialeDeg, obsDeg); // écart entre radiale et route sélectionnée
      if (Math.abs(Math.abs(psi) - 90) < ZONE_AMBIGUE_DEG) return hors;
      let versus, dev;
      if (Math.abs(psi) < 90) {
        versus = "FROM";
        dev = -psi;
      } else {
        versus = "TO";
        dev = ecart(radialeDeg, obsDeg + 180);
      }
      dev = Math.max(-PLEINE_ECHELLE_DEG, Math.min(PLEINE_ECHELLE_DEG, dev));
      return { flag: false, versus, deviationDeg: dev };
    },
  };

  if (typeof module !== "undefined" && module.exports) module.exports = Nav;
  else root.Nav = Nav;
})(typeof window !== "undefined" ? window : globalThis);
