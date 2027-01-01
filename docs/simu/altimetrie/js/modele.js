// Modèle pédagogique d'altimétrie. Altitudes en ft, pressions en hPa, temps en heures.
//   indication = altitude vraie + (calage − QNH local) × 28
(function (root) {
  const FT_PAR_HPA = 28;
  const M_PAR_FT = 0.3048;
  const STANDARD = 1013.25;
  const SEUIL_ASFC_FT = 3000;
  const T_MIN = -36, T_MAX = 36;

  // Le bouton ne règle que des hPa entiers : 1013 désigne la pression standard.
  const pressionCalage = (calage) => (calage === 1013 ? STANDARD : calage);
  const indication = (altitude, calage, qnhLocal) => altitude + (pressionCalage(calage) - qnhLocal) * FT_PAR_HPA;
  const altitudeVraie = (indique, calage, qnhLocal) => indique - (pressionCalage(calage) - qnhLocal) * FT_PAR_HPA;
  // Altitude (AMSL) de la surface isobare p là où la pression au niveau de la mer vaut qnhLocal.
  const altitudeIsobare = (p, qnhLocal) => (qnhLocal - p) * FT_PAR_HPA;
  const qfe = (qnhLocal, elevationFt) => qnhLocal - elevationFt / FT_PAR_HPA;

  // Dépression de tempête passant au centre de la France à t = 0, d'ouest en est.
  function centreTempete(t) {
    return { lat: 46.8 + 0.1 * t, lon: 2.4 + 0.45 * t, creux: 46 * Math.exp(-((t / 36) ** 2)), rayonKm: 330 };
  }

  const distanceKm = (lat1, lon1, lat2, lon2) =>
    Math.hypot((lat2 - lat1) * 111.2, (lon2 - lon1) * 111.2 * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180));

  const cloche = (d, rayon) => Math.exp(-((d / rayon) ** 2) / 2);

  // Champs fictifs superposés : dorsales et dépression secondaire déforment la tempête.
  function qnh(lat, lon, t) {
    const c = centreTempete(t);
    return 1022
      + 14 * cloche(distanceKm(lat, lon, 42 + 0.015 * t, -9), 620)
      + 13 * cloche(distanceKm(lat, lon, 52, 11 + 0.035 * t), 540)
      - 12 * cloche(distanceKm(lat, lon, 54, -5 + 0.08 * t), 420)
      - c.creux * cloche(distanceKm(lat, lon, c.lat, c.lon), c.rayonKm);
  }

  // Calage attendu : QNH sous 3000 ft ASFC, 1013,25 au-dessus. Renvoie une clé d'alerte ou null.
  function controleCalage({ altitude, sol, calage, qnhLocal }) {
    if (sol === null) return null;
    const hauteur = altitude - sol;
    if (hauteur <= 0) return "collision";
    if (hauteur > SEUIL_ASFC_FT) return calage === 1013 ? null : "passerStandard";
    const ecart = (pressionCalage(calage) - qnhLocal) * FT_PAR_HPA;
    return Math.abs(ecart) > FT_PAR_HPA ? "calerQnh" : null;
  }

  const api = {
    FT_PAR_HPA, M_PAR_FT, STANDARD, SEUIL_ASFC_FT, T_MIN, T_MAX,
    pressionCalage, indication, altitudeVraie, altitudeIsobare, qfe, centreTempete, distanceKm, qnh, controleCalage,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AltModele = api;
})(typeof window !== "undefined" ? window : globalThis);
