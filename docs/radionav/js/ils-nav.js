// Géométrie simplifiée des approches ILS, indépendante de l'interface.
(function (root) {
  const PIEDS_PAR_NM = 6076.12;
  const radians = (deg) => deg * Math.PI / 180;
  const degres = (rad) => rad * 180 / Math.PI;

  function interpolerProfil(valeur, points, entree, sortie) {
    let i = 0;
    while (i < points.length - 2 && valeur > points[i + 1][entree]) i++;
    const a = points[i], b = points[i + 1];
    return a[sortie] + (valeur - a[entree]) * (b[sortie] - a[sortie]) / (b[entree] - a[entree]);
  }

  const IlsNav = {
    calageDeuxPoints(source1, source2, cible1, cible2) {
      const sx = source2.x - source1.x, sy = source2.y - source1.y;
      const tx = cible2.x - cible1.x, ty = cible2.y - cible1.y;
      const denominateur = sx * sx + sy * sy;
      if (!denominateur) throw new Error("Les points de calage doivent être distincts.");
      const a = (sx * tx + sy * ty) / denominateur;
      const b = (sx * ty - sy * tx) / denominateur;
      return { a, b, x: cible1.x - a * source1.x + b * source1.y,
        y: cible1.y - b * source1.x - a * source1.y };
    },
    appliquerCalage(point, calage) {
      return { x: calage.a * point.x - calage.b * point.y + calage.x,
        y: calage.b * point.x + calage.a * point.y + calage.y };
    },
    positionProfil(distanceNm, altitudeFt, profil) {
      if (profil.reperes) {
        const x = interpolerProfil(distanceNm, profil.reperes, "distanceNm", "x");
        const yPlan = interpolerProfil(distanceNm, profil.reperes, "distanceNm", "y");
        const altitudePlan = IlsNav.altitudeIdeale(distanceNm, profil.altitudeSeuilFt,
          profil.hauteurSeuilFt, profil.penteDeg);
        return { x, y: yPlan - (altitudeFt - altitudePlan) * profil.pxParFt };
      }
      return { x: profil.seuilX + distanceNm * profil.pxParNm,
        y: profil.seuilY - (altitudeFt - profil.altitudeSeuilFt) * profil.pxParFt };
    },
    depuisProfil(point, profil) {
      if (profil.reperes) {
        const distanceNm = interpolerProfil(point.x, profil.reperes, "x", "distanceNm");
        const yPlan = interpolerProfil(distanceNm, profil.reperes, "distanceNm", "y");
        const altitudePlan = IlsNav.altitudeIdeale(distanceNm, profil.altitudeSeuilFt,
          profil.hauteurSeuilFt, profil.penteDeg);
        return { distanceNm, altitudeFt: altitudePlan + (yPlan - point.y) / profil.pxParFt };
      }
      return { distanceNm: (point.x - profil.seuilX) / profil.pxParNm,
        altitudeFt: profil.altitudeSeuilFt + (profil.seuilY - point.y) / profil.pxParFt };
    },
    tauxDescente(vitesseKt, penteDeg) {
      return vitesseKt * PIEDS_PAR_NM / 60 * Math.tan(radians(penteDeg));
    },
    vitessePourTaux(tauxFtMin, penteDeg) {
      const tauxParKt = IlsNav.tauxDescente(1, penteDeg);
      return Math.abs(tauxParKt) < 1e-10 ? null : tauxFtMin / tauxParKt;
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
    surPiste(distanceNm, lateralNm, piste) {
      return !!piste && distanceNm <= 1e-8 && distanceNm >= -piste.longueurNm &&
        Math.abs(lateralNm) <= piste.largeurNm / 2;
    },
    markerRecu({ distanceNm, lateralNm, altitudeFt }, marker) {
      const hauteur = altitudeFt - marker.altitudeFt;
      if (hauteur <= 0) return false;
      const longitudinal = (distanceNm - marker.distanceNm) * PIEDS_PAR_NM;
      const lateral = (lateralNm - (marker.lateralNm ?? 0)) * PIEDS_PAR_NM;
      const longueur = hauteur * (marker.demiLongueurParHauteur ?? 1.2);
      const largeur = hauteur * (marker.demiLargeurParHauteur ?? 2.1);
      return (longitudinal / longueur) ** 2 + (lateral / largeur) ** 2 <= 1;
    },
    altitudeIdeale(distanceNm, altitudeSeuilFt, hauteurSeuilFt, penteDeg) {
      return altitudeSeuilFt + hauteurSeuilFt + distanceNm * PIEDS_PAR_NM * Math.tan(radians(penteDeg));
    },
    guidage({ lateralNm, distanceNm, altitudeFt, capDeg, taux, vitesse }, approche, secondes) {
      const limite = (v, max) => Math.max(-max, Math.min(max, v));
      const ecartCap = (a, b) => ((a - b + 540) % 360) - 180;
      const capture = limite(degres(Math.atan2(lateralNm, 1)), 40);
      const capCible = (approche.capDeg - capture + 360) % 360;
      const nouveauCap = (capDeg + limite(ecartCap(capCible, capDeg), 3 * secondes) + 360) % 360;
      const altitudeCible = IlsNav.altitudeIdeale(distanceNm, approche.altitudeSeuilFt, approche.hauteurSeuilFt, approche.penteDeg);
      const vitesseAxe = vitesse * Math.cos(radians(ecartCap(nouveauCap, approche.capDeg)));
      const tauxPlan = IlsNav.tauxDescente(vitesseAxe, approche.penteDeg);
      const ecartAltitude = altitudeFt - altitudeCible;
      const tauxCible = limite(ecartAltitude < -500
        ? Math.max(-1000, 2 * (ecartAltitude + 500))
        : Math.max(0, tauxPlan + 4 * ecartAltitude), 2000);
      return { capDeg: nouveauCap, taux: taux + limite(tauxCible - taux, 80 * secondes) };
    },
    positionExageree(distanceNm, lateralNm, altitudeFt, approche, facteur) {
      const altitude = IlsNav.altitudeIdeale(distanceNm, approche.altitudeSeuilFt, approche.hauteurSeuilFt, approche.penteDeg);
      return { lateralNm: lateralNm * facteur, altitudeFt: altitude + (altitudeFt - altitude) * facteur };
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = IlsNav;
  else root.IlsNav = IlsNav;
})(typeof window !== "undefined" ? window : globalThis);
