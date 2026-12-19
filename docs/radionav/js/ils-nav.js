// Géométrie simplifiée des approches ILS, indépendante de l'interface.
(function (root) {
  const PIEDS_PAR_NM = 6076.12;
  const radians = (deg) => deg * Math.PI / 180;
  const degres = (rad) => rad * 180 / Math.PI;

  const IlsNav = {
    tauxDescente(vitesseKt, penteDeg) {
      return vitesseKt * PIEDS_PAR_NM / 60 * Math.tan(radians(penteDeg));
    },
    penteDescente(vitesseKt, tauxFtMin) {
      return vitesseKt > 0 ? degres(Math.atan2(tauxFtMin * 60, vitesseKt * PIEDS_PAR_NM)) : null;
    },
    // Axes exprimés en NM à l'est et au nord du seuil ; cap d'approche en degrés.
    coordonnees(estNm, nordNm, capDeg) {
      const a = radians(capDeg);
      return {
        distanceNm: -(estNm * Math.sin(a) + nordNm * Math.cos(a)),
        lateralNm: estNm * Math.cos(a) - nordNm * Math.sin(a),
      };
    },
    position(distanceNm, lateralNm, capDeg) {
      const a = radians(capDeg);
      return {
        estNm: -distanceNm * Math.sin(a) + lateralNm * Math.cos(a),
        nordNm: -distanceNm * Math.cos(a) - lateralNm * Math.sin(a),
      };
    },
    indication({ distanceNm, lateralNm, altitudeFt, altitudeSeuilFt, hauteurSeuilFt, penteDeg }) {
      if (distanceNm <= 0) return { disponible: false, localizerDeg: null, glideDeg: null };
      return {
        disponible: true,
        localizerDeg: degres(Math.atan2(lateralNm, distanceNm)),
        glideDeg: degres(Math.atan2(altitudeFt - altitudeSeuilFt - hauteurSeuilFt, distanceNm * PIEDS_PAR_NM)) - penteDeg,
      };
    },
    altitudeIdeale(distanceNm, altitudeSeuilFt, hauteurSeuilFt, penteDeg) {
      return altitudeSeuilFt + hauteurSeuilFt + distanceNm * PIEDS_PAR_NM * Math.tan(radians(penteDeg));
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = IlsNav;
  else root.IlsNav = IlsNav;
})(typeof window !== "undefined" ? window : globalThis);
