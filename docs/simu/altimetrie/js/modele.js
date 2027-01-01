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

  function centresMeteo(t) {
    const c = centreTempete(t);
    return [
      { type: "low", lat: c.lat, lon: c.lon, amplitude: -c.creux, rayon: c.rayonKm },
      { type: "high", lat: 42 + 0.015 * t, lon: -9 + 0.025 * t, amplitude: 14, rayon: 620 },
      { type: "high", lat: 52 - 0.02 * t, lon: 11 + 0.035 * t, amplitude: 13, rayon: 540 },
      { type: "low", lat: 54 + 0.025 * t, lon: -5 + 0.08 * t, amplitude: -12, rayon: 420 },
    ];
  }

  let tempsCalcule, centresCalculés;
  // Champs fictifs superposés : dorsales et dépression secondaire déforment la tempête.
  function qnh(lat, lon, t) {
    if (t !== tempsCalcule) { tempsCalcule = t; centresCalculés = centresMeteo(t); }
    return centresCalculés.reduce((p, c) => p + c.amplitude * cloche(distanceKm(lat, lon, c.lat, c.lon), c.rayon), 1022);
  }

  // Cherche les extrema réels du champ résultant autour des centres des composantes.
  function extremaMeteo(t) {
    return centresMeteo(t).flatMap((centre) => {
      let lat = centre.lat, lon = centre.lon;
      const signe = centre.type === "high" ? 1 : -1;
      let valeur = signe * qnh(lat, lon, t);
      for (let pas = 1; pas >= 0.03125; pas /= 2) {
        let change;
        do {
          change = false;
          for (const [dy, dx] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            const y = lat + dy * pas, x = lon + dx * pas;
            if (Math.abs(y - centre.lat) > 6 || Math.abs(x - centre.lon) > 8) continue;
            const v = signe * qnh(y, x, t);
            if (v > valeur + 1e-8) { lat = y; lon = x; valeur = v; change = true; }
          }
        } while (change);
      }
      if (Math.abs(lat - centre.lat) > 5.9 || Math.abs(lon - centre.lon) > 7.9) return [];
      return [{ type: centre.type, lat, lon, pression: signe * valeur }];
    }).filter((c, i, tous) => !tous.slice(0, i).some((autre) =>
      autre.type === c.type && distanceKm(c.lat, c.lon, autre.lat, autre.lon) < 30));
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
    pressionCalage, indication, altitudeVraie, altitudeIsobare, qfe, centreTempete, centresMeteo, extremaMeteo, distanceKm, qnh, controleCalage,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AltModele = api;
})(typeof window !== "undefined" ? window : globalThis);
