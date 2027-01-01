// Coupes verticales dessinées en SVG : les trois calages (planche 1) et le vol sur le relief (planche 3).
(function (root) {
  const A = root.AltModele;
  const AVION = "../../radionav/img/vueLateraleAvion.svg";
  const ft = (v) => `${Math.round(v).toLocaleString(root.AltI18n.langue())} ft`;

  const texte = (x, y, contenu, classe = "", ancre = "start") =>
    `<text x="${x}" y="${y}" class="${classe}" text-anchor="${ancre}">${contenu}</text>`;
  const ligne = (x1, y1, x2, y2, classe) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${classe}"/>`;
  const avion = (x, y, largeur, inverse = false) =>
    `<image href="${AVION}" x="${x - largeur / 2}" y="${y - largeur / 4}" width="${largeur}" height="${largeur / 2}"${inverse ? ` transform="translate(${2 * x} 0) scale(-1 1)"` : ""}/>`;

  // Cote verticale avec pointes, de y1 (référence) à y2 (avion).
  function cote(x, y1, y2, classe) {
    const s = y2 < y1 ? 1 : -1;
    return ligne(x, y1, x, y2, `cote ${classe}`) +
      (Math.abs(y2 - y1) > 12 ? `<path class="pointe ${classe}" d="M${x} ${y2}l-5 ${10 * s}h10z"/>` : "") +
      ligne(x - 7, y1, x + 7, y1, `cote ${classe}`);
  }

  function calages(svg, { elevationFt, qnh, altitudeFt, calages: liste, t }) {
    const L = 960, H = 430;
    const refs = liste.map((calage) => A.altitudeIsobare(A.pressionCalage(calage), qnh));
    const std = A.altitudeIsobare(A.STANDARD, qnh);
    const bas = Math.min(-700, std - 400, ...refs.map((r) => r - 400));
    const haut = Math.max(altitudeFt, elevationFt) + 900;
    const y = (alt) => 10 + ((haut - alt) / (haut - bas)) * (H - 20);
    const h = [];
    h.push(`<rect x="0" y="0" width="${L}" height="${H}" class="ciel"/>`);
    h.push(`<rect x="0" y="${y(0)}" width="80" height="${H - y(0)}" class="mer"/>`);
    h.push(`<path class="sol" d="M60 ${H}V${y(0)}L150 ${y(elevationFt)}H${L}V${H}z"/>`);
    h.push(`<rect x="180" y="${y(elevationFt)}" width="720" height="5" class="piste"/>`);
    h.push(texte(8, y(0) + 18, t("sea")));
    h.push(texte(170, y(elevationFt) + 20, t("aerodrome", { e: elevationFt })));

    const surfaces = [
      { alt: 0, classe: "qnh", nom: `${t("seaLevel")} — ${t("surface", { p: Math.round(qnh) })} (QNH)` },
      { alt: elevationFt, classe: "qfe", nom: `${t("surface", { p: Math.round(A.qfe(qnh, elevationFt)) })} (QFE)` },
      { alt: std, classe: "std", nom: t("surface", { p: "1013,25" }) },
    ];
    surfaces.forEach(({ alt, classe, nom }) => {
      h.push(ligne(0, y(alt), L, y(alt), `surface ${classe}`));
      h.push(texte(L - 6, y(alt) - 5, nom, `etiquette ${classe}`, "end"));
    });

    ["qfe", "qnh", "std"].forEach((classe, i) => {
      const x = (L / 3) * (i + 0.5);
      const zero = refs[i];
      h.push(ligne(x - 90, y(zero), x + 30, y(zero), `zero ${classe}`));
      h.push(cote(x - 70, y(zero), y(altitudeFt), classe));
      h.push(texte(x - 62, (y(zero) + y(altitudeFt)) / 2, ft(altitudeFt - zero), `valeur ${classe}`));
      h.push(avion(x, y(altitudeFt), 90));
    });
    svg.setAttribute("viewBox", `0 0 ${L} ${H}`);
    svg.innerHTML = h.join("");
  }

  // profil : { distances (NM), sol (m ou null), qnh (hPa) } échantillonnés le long de la route.
  function vol(svg, { profil, longueur, position, altitude, sol, calage, consigne, t }) {
    const H = 380, L = svg.clientWidth && svg.clientHeight ? H * svg.clientWidth / svg.clientHeight : 960;
    const G = 58, D = 44, HT = 10, B = 34;
    const { distances, qnh } = profil;
    const relief = profil.sol.map((m) => (m === null ? null : m / A.M_PAR_FT));
    const reference = A.pressionCalage(calage);
    const surfaceCalage = qnh.map((q) => A.altitudeIsobare(reference, q));
    const trajectoire = qnh.map((q) => A.altitudeVraie(consigne, calage, q));
    const sommet = Math.max(0, ...relief.filter((v) => v !== null));
    const haut = Math.ceil((Math.max(sommet + A.SEUIL_ASFC_FT, altitude, ...trajectoire) + 800) / 1000) * 1000;
    const bas = Math.floor(Math.max(-3000, Math.min(-500, ...surfaceCalage)) / 1000) * 1000;
    const x = (d) => G + (d / longueur) * (L - G - D);
    const y = (a) => HT + ((haut - a) / (haut - bas)) * (H - HT - B);
    const courbe = (valeurs) => {
      let chemin = "", libre = true;
      valeurs.forEach((v, i) => {
        if (v === null) { libre = true; return; }
        chemin += `${libre ? "M" : "L"}${x(distances[i]).toFixed(1)} ${y(v).toFixed(1)}`;
        libre = false;
      });
      return chemin;
    };
    const trace = (valeurs, classe) => `<path class="surface ${classe}" d="${courbe(valeurs)}"/>`;
    const h = [`<rect x="${G}" y="${HT}" width="${L - G - D}" height="${H - HT - B}" class="ciel"/>`];
    h.push(`<clipPath id="cadre-coupe"><rect x="${G}" y="${HT}" width="${L - G - D}" height="${H - HT - B}"/></clipPath><g clip-path="url(#cadre-coupe)">`);

    const etiquettes = [];
    for (let p = 1050; p >= 600; p -= 25) {
      const alts = qnh.map((q) => A.altitudeIsobare(p, q));
      if (Math.max(...alts) < bas || Math.min(...alts) > haut) continue;
      h.push(trace(alts, "iso"));
      const yEtiquette = y(alts[alts.length - 1]) - 3;
      if (yEtiquette > HT + 10 && yEtiquette < H - B) etiquettes.push(texte(x(longueur) - 4, yEtiquette, `${p} hPa`, "etiquette iso", "end"));
    }

    // Relief : un polygone par portion connue.
    let debut = null;
    relief.forEach((v, i) => {
      if (v !== null && debut === null) debut = i;
      if (debut !== null && (v === null || i === relief.length - 1)) {
        const fin = v === null ? i - 1 : i;
        const points = [];
        for (let k = debut; k <= fin; k++) points.push(`L${x(distances[k]).toFixed(1)} ${y(relief[k]).toFixed(1)}`);
        h.push(`<path class="sol" d="M${x(distances[debut])} ${H}${points.join("")}L${x(distances[fin])} ${H}z"/>`);
        debut = null;
      }
    });
    relief.forEach((v, i) => {
      if (v !== null && v <= 0 && i) h.push(ligne(x(distances[i - 1]), y(0), x(distances[i]), y(0), "eau"));
    });

    h.push(ligne(G, y(0), L - D, y(0), "surface mer-zero"));
    h.push(trace(relief.map((v) => (v === null ? null : v + A.SEUIL_ASFC_FT)), "seuil"));
    h.push(trace(qnh.map((q) => A.altitudeIsobare(A.STANDARD, q)), "std"));
    h.push(trace(surfaceCalage, "qnh"));
    h.push(trace(trajectoire, "trajectoire"));
    h.push(...etiquettes);

    const xa = x(position);
    h.push(cote(xa - 30, y(0), y(altitude), "qnh"));
    const gauche = position < longueur * 0.15, droite = position > longueur * 0.85;
    h.push(texte(gauche ? xa + 36 : xa - 36, y(altitude) - (gauche ? 38 : 20), `AMSL ${ft(altitude)}`, "valeur qnh", gauche ? "start" : "end"));
    if (sol !== null) {
      h.push(cote(xa, y(sol), y(altitude), "qfe"));
      h.push(texte(droite ? xa - 36 : xa + 36, y(altitude) - (droite ? 38 : 20), `ASFC ${ft(altitude - sol)}`, "valeur qfe", droite ? "end" : "start"));
    }
    h.push(avion(xa, y(altitude), 56, true));
    h.push("</g>");

    const pasFt = haut - bas > 9000 ? 2000 : 1000;
    for (let a = Math.ceil(bas / pasFt) * pasFt; a <= haut; a += pasFt) {
      h.push(ligne(G - 4, y(a), G, y(a), "axe"));
      h.push(texte(G - 6, y(a) + 4, `${a}`, "axe", "end"));
      h.push(texte(L - D + 4, y(a) + 4, `${Math.round(a * A.M_PAR_FT / 10) * 10}`, "axe"));
    }
    h.push(texte(4, H - 8, "ft", "axe"), texte(L - 4, H - 8, "m", "axe", "end"));
    const pasNm = longueur > 300 ? 100 : longueur > 120 ? 50 : longueur > 40 ? 20 : 5;
    for (let d = 0; d <= longueur; d += pasNm) {
      h.push(ligne(x(d), H - B, x(d), H - B + 4, "axe"));
      h.push(texte(x(d), H - B + 16, `${d}`, "axe", "middle"));
    }
    h.push(texte((G + L - D) / 2, H - 4, t("distance"), "axe", "middle"));
    svg.setAttribute("viewBox", `0 0 ${L} ${H}`);
    svg.innerHTML = h.join("");
  }

  root.Coupe = { calages, vol };
})(window);
