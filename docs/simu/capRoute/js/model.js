// Calculs de navigation. Convention : angles en degrés, Est positif, Ouest négatif.
//   Cm = Cv − Dm    Cc = Cm − d    X (dérive) = Rv − Cv
(function (root) {
  const RAD = Math.PI / 180;
  const norm360 = (a) => ((a % 360) + 360) % 360;
  const norm180 = (a) => norm360(a + 180) - 180;

  // Vent : direction d'où il vient. Retourne null si la route ne peut pas être tenue.
  function triangleVitesses({ rv, vp, dirVent, vVent }) {
    const angle = (dirVent - rv) * RAD;
    const s = vp > 0 ? (vVent * Math.sin(angle)) / vp : Infinity;
    if (Math.abs(s) > 1) return null;
    const correction = Math.asin(s);
    const vs = vp * Math.cos(correction) - vVent * Math.cos(angle);
    if (vs <= 1e-6) return null;
    return { cv: norm360(rv + correction / RAD), vs, derive: -correction / RAD };
  }

  // Tableau de 12 déviations (Cm = 0°, 30°, … 330°), interpolées linéairement.
  function deviationTableau(tableau, cm) {
    const x = norm360(cm) / 30;
    const i = Math.floor(x) % 12;
    return tableau[i] + (tableau[(i + 1) % 12] - tableau[i]) * (x - Math.floor(x));
  }

  // Loxodromie : route vraie constante, droite sur la carte Mercator. Distance en NM.
  function avancer({ lat, lon }, rv, distance) {
    const d = distance / 60;
    const lat2 = lat + d * Math.cos(rv * RAD);
    const psi = (l) => Math.log(Math.tan(Math.PI / 4 + (l * RAD) / 2));
    const dPsi = psi(lat2) - psi(lat);
    const q = Math.abs(dPsi) > 1e-10 ? ((lat2 - lat) * RAD) / dPsi : Math.cos(lat * RAD);
    return { lat: lat2, lon: norm180(lon + (d * Math.sin(rv * RAD)) / q) };
  }

  // Fichier SHC : en-tête, liste des époques, puis « n m valeurs… » (m < 0 : coefficient h).
  function lireIgrf(texte) {
    const lignes = texte.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    const epoques = lignes[1].split(/\s+/).map(Number);
    const coefficients = new Map();
    lignes.slice(2).forEach((ligne) => {
      const [n, m, ...valeurs] = ligne.split(/\s+/).map(Number);
      coefficients.set(`${n},${m}`, valeurs);
    });
    return { epoques, coefficients };
  }

  // Modèle au format attendu par geomagJS (limité au degré 12).
  function modeleIgrf({ epoques, coefficients }, i) {
    const duree = epoques[i + 1] - epoques[i];
    const wmm = [];
    for (let n = 1; n <= 12; n++) {
      for (let m = 0; m <= n; m++) {
        const g = coefficients.get(`${n},${m}`);
        const h = m ? coefficients.get(`${n},${-m}`) : null;
        wmm.push({
          n, m,
          gnm: g[i], dgnm: (g[i + 1] - g[i]) / duree,
          hnm: h ? h[i] : 0, dhnm: h ? (h[i + 1] - h[i]) / duree : 0,
        });
      }
    }
    return { epoch: epoques[i], wmm };
  }

  function dateDecimale(annee) {
    const a = Math.floor(annee);
    const debut = Date.UTC(a, 0);
    return new Date(debut + (annee - a) * (Date.UTC(a + 1, 0) - debut));
  }

  const ANNEE_MIN = 1900;
  const ANNEE_MAX = 2030;

  // IGRF-14 avant l'époque du WMM, WMM ensuite.
  function creerGeomagnetisme({ igrf, cof, geoMagFactory, cof2Obj }) {
    const wmm = cof2Obj(cof);
    const historique = lireIgrf(igrf);
    const cache = new Map();

    function calculateur(annee) {
      let cle = "wmm";
      if (annee < wmm.epoch) {
        let i = 0;
        while (historique.epoques[i + 1] <= annee) i++;
        cle = i;
      }
      if (!cache.has(cle)) cache.set(cle, geoMagFactory(cle === "wmm" ? wmm : modeleIgrf(historique, cle)));
      return { nom: cle === "wmm" ? wmm.model : "IGRF-14", calcul: cache.get(cle) };
    }

    // Retourne une fonction (lat, lon) → déclinaison pour une date donnée.
    function declinaison(annee) {
      const a = Math.min(ANNEE_MAX, Math.max(ANNEE_MIN, annee));
      const { calcul } = calculateur(a);
      const date = dateDecimale(a);
      return (lat, lon) => calcul(Math.max(-89.9, Math.min(89.9, lat)), norm180(lon), 0, date).dec;
    }

    // Pour la carte : valeurs mémorisées tous les 5 ans (époques IGRF) et interpolées entre deux,
    // afin que l'animation ne recalcule pas toute la grille à chaque image.
    const grilles = new Map();
    function ancre(annee) {
      if (!grilles.has(annee)) grilles.set(annee, { exacte: declinaison(annee), valeurs: new Map() });
      const { exacte, valeurs } = grilles.get(annee);
      return (lat, lon) => {
        const cle = `${lat},${lon}`;
        let v = valeurs.get(cle);
        if (v === undefined) {
          if (valeurs.size >= 30000) valeurs.clear(); // la carte a beaucoup été déplacée
          valeurs.set(cle, (v = exacte(lat, lon)));
        }
        return v;
      };
    }

    function declinaisonCarte(annee) {
      const a = Math.min(ANNEE_MAX, Math.max(ANNEE_MIN, annee));
      const debut = Math.min(ANNEE_MAX - 5, Math.floor(a / 5) * 5);
      for (const cle of grilles.keys()) if (cle !== debut && cle !== debut + 5) grilles.delete(cle);
      const avant = ancre(debut), apres = ancre(debut + 5);
      const part = (a - debut) / 5;
      return (lat, lon) => {
        const v = avant(lat, lon);
        return norm180(v + part * norm180(apres(lat, lon) - v));
      };
    }

    return { nomModele: (annee) => calculateur(annee).nom, declinaison, declinaisonCarte };
  }

  // Isolignes (marching squares) : { niveau: [[[lat, lon], [lat, lon]], …] }.
  function isolignes(valeur, { sud, nord, ouest, est }, pas, nx = 120, ny = 90) {
    const lats = Array.from({ length: ny + 1 }, (_, j) => sud + ((nord - sud) * j) / ny);
    const lons = Array.from({ length: nx + 1 }, (_, i) => ouest + ((est - ouest) * i) / nx);
    const grille = lats.map((lat) => lons.map((lon) => valeur(lat, lon)));
    const resultat = {};
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const coins = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]];
        const ref = grille[j][i];
        // Valeurs dépliées autour du premier coin pour gérer le saut ±180°.
        const v = coins.map(([y, x]) => ref + norm180(grille[y][x] - ref));
        const min = Math.min(...v), max = Math.max(...v);
        if (max - min > 90) continue; // voisinage d'un pôle : lignes trop serrées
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
          const cle = Math.round(norm180(niveau) * 10) / 10;
          for (let p = 0; p + 1 < points.length; p += 2) (resultat[cle] ||= []).push([points[p], points[p + 1]]);
        }
      }
    }
    return resultat;
  }

  const api = {
    norm360, norm180, triangleVitesses, deviationTableau, avancer, lireIgrf,
    creerGeomagnetisme, isolignes, ANNEE_MIN, ANNEE_MAX,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CapRouteModel = api;
})(typeof window !== "undefined" ? window : globalThis);
