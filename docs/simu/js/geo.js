// Géométrie commune aux simulateurs. Angles en degrés, distances en NM.
(function (root) {
  const RAD = Math.PI / 180;
  const norm360 = (a) => ((a % 360) + 360) % 360;
  const norm180 = (a) => norm360(a + 180) - 180;
  const psi = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

  // Loxodromie : route vraie constante, droite sur la carte Mercator.
  function avancer({ lat, lon }, rv, distance) {
    const d = distance / 60;
    const lat2 = lat + d * Math.cos(rv * RAD);
    const dPsi = psi(lat2) - psi(lat);
    const q = Math.abs(dPsi) > 1e-10 ? ((lat2 - lat) * RAD) / dPsi : Math.cos(lat * RAD);
    return { lat: lat2, lon: norm180(lon + (d * Math.sin(rv * RAD)) / q) };
  }

  // Inverse de avancer : route vraie et distance loxodromiques de a vers b.
  function relever(a, b) {
    const dLat = b.lat - a.lat, dLon = norm180(b.lon - a.lon);
    const dPsi = psi(b.lat) - psi(a.lat);
    const q = Math.abs(dPsi) > 1e-10 ? (dLat * RAD) / dPsi : Math.cos(a.lat * RAD);
    return {
      cap: norm360(Math.atan2(dLon * RAD, dPsi) / RAD),
      distance: Math.hypot(dLat, q * dLon) * 60,
    };
  }

  // Isolignes (marching squares) : { niveau: [[[lat, lon], [lat, lon]], …] }.
  // cyclique : la grandeur est un angle (saut ±180°), sinon une valeur ordinaire (pression…).
  function isolignes(valeur, { sud, nord, ouest, est }, pas, nx = 120, ny = 90, cyclique = true) {
    const ecart = cyclique ? norm180 : (v) => v;
    const lats = Array.from({ length: ny + 1 }, (_, j) => sud + ((nord - sud) * j) / ny);
    const lons = Array.from({ length: nx + 1 }, (_, i) => ouest + ((est - ouest) * i) / nx);
    const grille = lats.map((lat) => lons.map((lon) => valeur(lat, lon)));
    const resultat = {};
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const coins = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]];
        const ref = grille[j][i];
        // Valeurs dépliées autour du premier coin pour gérer le saut ±180°.
        const v = coins.map(([y, x]) => ref + ecart(grille[y][x] - ref));
        const min = Math.min(...v), max = Math.max(...v);
        if (cyclique && max - min > 90) continue; // voisinage d'un pôle : lignes trop serrées
        for (let k = Math.floor(min / pas) + 1; k * pas <= max; k++) {
          const niveau = k * pas;
          const points = [];
          for (let c = 0; c < 4; c++) {
            const d = (c + 1) % 4;
            if ((v[c] < niveau) === (v[d] < niveau)) continue;
            const t = (niveau - v[c]) / (v[d] - v[c]);
            const [y1, x1] = coins[c], [y2, x2] = coins[d];
            points.push([lats[y1] + t * (lats[y2] - lats[y1]), lons[x1] + t * (lons[x2] - lons[x1])]);
          }
          const cle = Math.round(ecart(niveau) * 10) / 10;
          for (let p = 0; p + 1 < points.length; p += 2) (resultat[cle] ||= []).push([points[p], points[p + 1]]);
        }
      }
    }
    return resultat;
  }

  const api = { norm360, norm180, avancer, relever, isolignes };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Geo = api;
})(typeof window !== "undefined" ? window : globalThis);
