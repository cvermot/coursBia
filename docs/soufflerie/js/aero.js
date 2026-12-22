(function (root) {
  const RHO = 1.225; // kg/m³, atmosphère standard au niveau de la mer
  const G = 9.81;
  const PENTE_CZ = 0.1; // par degré (aile d'allongement fini)
  const K_INDUIT = 0.04; // Cx induit = K × Cz²
  const ALPHA_MIN = -5;
  const ALPHA_MAX = 25;

  // m : cambrure, p : position de la cambrure, t : épaisseur (fractions de la corde)
  // alpha0 : incidence de portance nulle (°), cx0 : traînée de profil,
  // seuil : incidence (°) où le décollement apparaît au bord de fuite,
  // etalement, chute, echelle : forme de la perte de portance après le décollement,
  // transition : position de la transition laminaire/turbulent à incidence nulle.
  const PROFILS = {
    naca0006: { id: "naca0006", nom: "NACA 0006", m: 0, p: 0, t: 0.06, alpha0: 0, cx0: 0.009, seuil: 9, etalement: 1.5, chute: 0.4, echelle: 3, transition: 0.62 },
    naca0012: { id: "naca0012", nom: "NACA 0012", m: 0, p: 0, t: 0.12, alpha0: 0, cx0: 0.008, seuil: 13, etalement: 3, chute: 0.6, echelle: 5, transition: 0.55 },
    naca0021: { id: "naca0021", nom: "NACA 0021", m: 0, p: 0, t: 0.21, alpha0: 0, cx0: 0.012, seuil: 11, etalement: 6, chute: 0.4, echelle: 9, transition: 0.4 },
    naca2412: { id: "naca2412", nom: "NACA 2412", m: 0.02, p: 0.4, t: 0.12, alpha0: -2, cx0: 0.009, seuil: 13, etalement: 3, chute: 0.6, echelle: 5, transition: 0.5 },
    naca4412: { id: "naca4412", nom: "NACA 4412", m: 0.04, p: 0.4, t: 0.12, alpha0: -4, cx0: 0.011, seuil: 11, etalement: 3, chute: 0.7, echelle: 4, transition: 0.45 },
    planche: { id: "planche", nom: "Panneau plat", m: 0, p: 0, t: 0.035, alpha0: 0, cx0: 0.08, seuil: 3, etalement: 2, chute: 0.45, echelle: 7, transition: 0.12, planche: true },
    plaque: { id: "plaque", nom: "Plaque plane", m: 0, p: 0, t: 0.02, alpha0: 0, cx0: 0.018, seuil: 6, etalement: 1.5, chute: 0.25, echelle: 3, transition: 0.9, plaque: true },
  };

  const borne = (v, min, max) => Math.max(min, Math.min(max, v));

  // Contour fermé : bord de fuite → intrados → bord d'attaque → extrados → bord de fuite.
  function contour(profil, demiPanneaux = 28) {
    const { m, p, t } = profil;
    const haut = [];
    const bas = [];
    for (let k = 0; k <= demiPanneaux; k++) {
      const x = 0.5 * (1 - Math.cos((Math.PI * k) / demiPanneaux));
      const yt = profil.planche ? (t / 2) * (x < 0.004 || x > 0.996 ? 0.6 : 1) : 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
      let yc = 0;
      let dyc = 0;
      if (m > 0) {
        if (x < p) {
          yc = (m / (p * p)) * (2 * p * x - x * x);
          dyc = ((2 * m) / (p * p)) * (p - x);
        } else {
          yc = (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
          dyc = ((2 * m) / (1 - p) ** 2) * (p - x);
        }
      }
      const th = Math.atan(dyc);
      haut.push({ x: x - yt * Math.sin(th), y: yc + yt * Math.cos(th) });
      bas.push({ x: x + yt * Math.sin(th), y: yc - yt * Math.cos(th) });
    }
    haut[0] = bas[0] = { x: 0, y: 0 };
    haut[demiPanneaux] = bas[demiPanneaux] = { x: 1, y: 0 };
    const points = [];
    for (let k = demiPanneaux; k >= 0; k--) points.push(bas[k]);
    for (let k = 1; k <= demiPanneaux; k++) points.push(haut[k]);
    return { points, haut, bas };
  }

  // Cz du côté « positif » en fonction de l'incidence effective ae = |α − α0| : linéaire jusqu'au
  // seuil de décollement, puis arrondi, maximum et perte de portance.
  function czEffectif(profil, ae) {
    const pente = PENTE_CZ;
    const seuil = profil.seuil - profil.alpha0;
    if (ae <= seuil) return pente * ae;
    const x = ae - seuil;
    return pente * seuil + pente * x * Math.exp(-x / profil.etalement) - profil.chute * (1 - Math.exp(-((x / profil.echelle) ** 2)));
  }

  // f = abscisse relative du point de décollement (0 = bord d'attaque, 1 = bord de fuite),
  // déduite du modèle de Kirchhoff : Cz = pente × ae × ((1 + √f) / 2)².
  function decollement(profil, alpha) {
    const ae = Math.abs(alpha - profil.alpha0);
    const facteur = ae < 1e-6 ? 1 : borne(czEffectif(profil, ae) / (PENTE_CZ * ae), 0.25, 1);
    const f = (2 * Math.sqrt(facteur) - 1) ** 2;
    return { f, facteur, face: alpha >= profil.alpha0 ? "extrados" : "intrados" };
  }

  function coefficients(profil, alpha) {
    const ae = Math.abs(alpha - profil.alpha0);
    const { f, facteur } = decollement(profil, alpha);
    const cz = Math.sign(alpha - profil.alpha0) * PENTE_CZ * ae * facteur;
    const rad = (alpha * Math.PI) / 180;
    const cx = profil.cx0 + K_INDUIT * cz * cz + 1.6 * (1 - f) * Math.sin(rad) ** 2 * (profil.plaque ? 1.2 : 1);
    return { cz, cx, f, facteur };
  }

  function courbe(profil, pas = 0.25) {
    const pts = [];
    for (let a = ALPHA_MIN; a <= ALPHA_MAX + 1e-9; a += pas) pts.push({ alpha: a, ...coefficients(profil, a) });
    return pts;
  }

  function incidenceDecrochage(profil) {
    let meilleur = { alpha: profil.alpha0, cz: -Infinity };
    for (let a = profil.alpha0; a <= ALPHA_MAX; a += 0.1) {
      const { cz } = coefficients(profil, a);
      if (cz > meilleur.cz) meilleur = { alpha: a, cz };
      else if (cz < meilleur.cz - 0.05) break; // premier maximum : la portance remonte ensuite mais en décollement total
    }
    return { alpha: Math.round(meilleur.alpha * 10) / 10, czMax: meilleur.cz };
  }

  const vitesseMs = (kmh) => kmh / 3.6;
  const pressionDynamique = (kmh) => 0.5 * RHO * vitesseMs(kmh) ** 2;

  function forces(profil, alpha, kmh, surface) {
    const c = coefficients(profil, alpha);
    const q = pressionDynamique(kmh);
    return { ...c, portance: q * surface * c.cz, trainee: q * surface * c.cx, q };
  }

  // Vitesse (km/h) pour laquelle la portance vaut `portance` à cette incidence.
  function vitessePourPortance(profil, alpha, surface, portance) {
    const { cz } = coefficients(profil, alpha);
    if (cz <= 0.02) return Infinity;
    return Math.sqrt((2 * portance) / (RHO * surface * cz)) * 3.6;
  }

  // Incidence (branche avant décrochage) donnant la portance voulue à cette vitesse.
  function incidencePourPortance(profil, kmh, surface, portance) {
    const czVoulu = portance / (pressionDynamique(kmh) * surface);
    const { alpha: aMax, czMax } = incidenceDecrochage(profil);
    if (czVoulu >= czMax) return { alpha: aMax, atteint: false };
    let bas = ALPHA_MIN;
    let haut = aMax;
    if (coefficients(profil, bas).cz >= czVoulu) return { alpha: bas, atteint: false };
    for (let i = 0; i < 40; i++) {
      const milieu = (bas + haut) / 2;
      if (coefficients(profil, milieu).cz < czVoulu) bas = milieu;
      else haut = milieu;
    }
    return { alpha: (bas + haut) / 2, atteint: true };
  }

  // Méthode des panneaux (sources + tourbillon uniforme, condition de Kutta) : écoulement
  // potentiel autour du profil, utilisé pour animer les particules.
  function creerChampPotentiel(profil, demiPanneaux = 24) {
    const { points } = contour(profil, demiPanneaux);
    const n = points.length - 1;
    const pan = [];
    for (let i = 0; i < n; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy);
      pan.push({ x1: a.x, y1: a.y, l, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 });
    }
    // Vitesse induite par un panneau de source unitaire (sortie[0..1]) et de tourbillon unitaire (sortie[2..3]).
    function influence(j, x, y, sortie) {
      const q = pan[j];
      const rx = x - q.x1;
      const ry = y - q.y1;
      const xl = rx * q.tx + ry * q.ty;
      let yl = rx * q.nx + ry * q.ny;
      if (Math.abs(yl) < 1e-9) yl = 1e-9;
      const r1 = xl * xl + yl * yl;
      const r2 = (xl - q.l) * (xl - q.l) + yl * yl;
      const us = Math.log(r1 / r2) / (4 * Math.PI);
      const ws = (Math.atan2(yl, xl - q.l) - Math.atan2(yl, xl)) / (2 * Math.PI);
      sortie[0] = us * q.tx + ws * q.nx;
      sortie[1] = us * q.ty + ws * q.ny;
      sortie[2] = ws * q.tx - us * q.nx;
      sortie[3] = ws * q.ty - us * q.ny;
    }
    const tmp = [0, 0, 0, 0];
    const A = [];
    const B = [];
    const C = [];
    const D = [];
    for (let i = 0; i < n; i++) {
      A.push(new Float64Array(n));
      C.push(new Float64Array(n));
      let b = 0;
      let d = 0;
      for (let j = 0; j < n; j++) {
        influence(j, pan[i].mx, pan[i].my, tmp);
        A[i][j] = tmp[0] * pan[i].nx + tmp[1] * pan[i].ny;
        C[i][j] = tmp[0] * pan[i].tx + tmp[1] * pan[i].ty;
        b += tmp[2] * pan[i].nx + tmp[3] * pan[i].ny;
        d += tmp[2] * pan[i].tx + tmp[3] * pan[i].ty;
      }
      B.push(b);
      D.push(d);
    }
    // Inversion de A par Gauss-Jordan (n est petit).
    const M = A.map((ligne, i) => {
      const r = new Float64Array(2 * n);
      r.set(ligne);
      r[n + i] = 1;
      return r;
    });
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      [M[c], M[piv]] = [M[piv], M[c]];
      const d = M[c][c];
      for (let k = 0; k < 2 * n; k++) M[c][k] /= d;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = M[r][c];
        if (f !== 0) for (let k = 0; k < 2 * n; k++) M[r][k] -= f * M[c][k];
      }
    }
    const resoudre = (rhs) => {
      const s = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (let j = 0; j < n; j++) v += M[i][n + j] * rhs[j];
        s[i] = v;
      }
      return s;
    };
    const longueurTotale = pan.reduce((s, q) => s + q.l, 0);

    // Écoulement dans le repère du profil pour une incidence donnée.
    // `reduction` (0-1) diminue la circulation quand l'écoulement décolle.
    function pourIncidence(alphaDeg, reduction = 1) {
      const a = (alphaDeg * Math.PI) / 180;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const s0 = resoudre(pan.map((q) => -(ux * q.nx + uy * q.ny)));
      const s1 = resoudre(B.map((b) => -b));
      const vt = (i, gamma) => {
        let v = ux * pan[i].tx + uy * pan[i].ty + gamma * D[i];
        for (let j = 0; j < n; j++) v += C[i][j] * (s0[j] + gamma * s1[j]);
        return v;
      };
      const k0 = vt(0, 0) + vt(n - 1, 0);
      const k1 = vt(0, 1) + vt(n - 1, 1);
      const gammaKutta = -k0 / (k1 - k0);
      const gamma = gammaKutta * reduction;
      const sigma = new Float64Array(n);
      for (let j = 0; j < n; j++) sigma[j] = s0[j] + gamma * s1[j];
      const t2 = [0, 0, 0, 0];
      const cp = Float64Array.from({ length: n }, (_, i) => 1 - vt(i, gamma) ** 2);
      return {
        gamma,
        cp,
        czPotentiel: -2 * gammaKutta * longueurTotale,
        vitesse(x, y, out) {
          let u = ux;
          let w = uy;
          for (let j = 0; j < n; j++) {
            influence(j, x, y, t2);
            u += sigma[j] * t2[0] + gamma * t2[2];
            w += sigma[j] * t2[1] + gamma * t2[3];
          }
          out[0] = u;
          out[1] = w;
        },
      };
    }
    return { panneaux: pan, pourIncidence };
  }

  const API = { RHO, G, PENTE_CZ, ALPHA_MIN, ALPHA_MAX, PROFILS, contour, decollement, coefficients, courbe, incidenceDecrochage, vitesseMs, pressionDynamique, forces, vitessePourPortance, incidencePourPortance, creerChampPotentiel };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.Aero = API;
})(typeof window !== "undefined" ? window : globalThis);
