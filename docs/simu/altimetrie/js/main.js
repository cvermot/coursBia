(function () {
  const A = window.AltModele;
  const Geo = window.Geo;
  const I18n = window.AltI18n;
  const planches = window.ALTIMETRIE_PLANCHES;
  const $ = (id) => document.getElementById(id);
  const t = (cle, valeurs) => I18n.t(cle, valeurs);
  const DOSSIER = "../../radionav/img/alt/";
  const ft = (v) => `${Math.round(v).toLocaleString(I18n.langue())} ft`;
  const ftM = (v) => `${ft(v)} · ${Math.round(v * A.M_PAR_FT).toLocaleString(I18n.langue())} m`;
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const NOMS = ["qfe", "qnh", "std"];
  let erreurRoute = null;
  function signalerRoute(cle) {
    erreurRoute = cle;
    $("erreur-route").textContent = cle ? t(cle) : "";
  }

  const mnt = new window.AltMnt.Mnt();
  let planche = planches[0];
  let carte = null, pleinEcran = null, altCarte = null, animation = null;
  let temps = 0; // heures par rapport au passage de la tempête

  // Planche 1
  const coupe = { ...planches[0], calages: [], instruments: [] };
  // Planche 2
  const point = { lat: 0, lon: 0, elevationM: null, calage: 1013 };
  // Planche 3 : origine de la route, progression s (NM) ; le pilote tient « consigne » au calage affiché.
  const vol = { origine: null, cap: 0, longueur: 0, vitesse: 120, s: 0, calage: 1013, consigne: 0, profil: null, message: "", demande: 0 };

  // ---- Planche 1 : les trois calages ----
  const calagesDeReference = () => [Math.round(A.qfe(coupe.qnh, coupe.elevationFt)), coupe.qnh, 1013];

  function creerColonnes() {
    NOMS.forEach((nom, i) => {
      const colonne = document.createElement("div");
      colonne.className = `boite colonne ${nom}`;
      colonne.innerHTML = `<h2 data-i18n="${nom}Name"></h2><div class="inst"></div><div class="lecture" aria-live="polite"></div>`;
      $("colonnes").appendChild(colonne);
      coupe.instruments.push({
        colonne,
        alt: new window.Instruments.InstrumentAlt(colonne.querySelector(".inst"), {
          dossier: DOSSIER,
          onQnh: (v) => { coupe.calages[i] = v; afficherCalages(); },
        }),
      });
    });
  }

  function afficherCalages() {
    const attendus = calagesDeReference();
    coupe.instruments.forEach(({ alt, colonne }, i) => {
      const calage = coupe.calages[i];
      const indique = A.indication(coupe.altitudeFt, calage, coupe.qnh);
      alt.maj({ altitudeFt: indique, qnh: calage });
      const decale = calage !== attendus[i];
      colonne.querySelector(".lecture").innerHTML =
        `<div>${t("setting")} <strong>${calage === 1013 ? "1013,25" : calage} hPa</strong></div>` +
        `<div class="grand">${t("indicated")} ${ft(indique)}</div><div>${t(`${NOMS[i]}Reads`)}</div>` +
        (decale ? `<div class="alerte">${t("outOfDate")} (${t("expected", { v: attendus[i] })})</div>` : "");
    });
    $("qnh-jour-valeur").textContent = `${coupe.qnh} hPa`;
    $("alt-avions-valeur").textContent = ftM(coupe.altitudeFt);
    window.Coupe.calages($("coupe-calages"), { ...coupe, t });
  }

  // ---- Temps ----
  function definirTemps(v) {
    temps = borne(v, A.T_MIN, A.T_MAX);
    $("temps").value = temps;
    $("temps-valeur").textContent = t("timeValue", { s: temps < 0 ? "−" : "+", h: Math.abs(temps).toFixed(1) });
    carte.tracer(temps);
    afficherCarte();
  }

  function arreter() {
    if (animation) window.cancelAnimationFrame(animation.id);
    animation = null;
    $("lecture-temps").textContent = t("playTime");
    $("lecture-vol").textContent = t("playFlight");
  }

  function animer(type, avancer) {
    const deja = animation?.type === type;
    arreter();
    if (deja) return;
    let avant = null, dernierTrace = 0;
    animation = { type };
    $(type === "vol" ? "lecture-vol" : "lecture-temps").textContent = t("pause");
    const image = (instant) => {
      const dt = avant === null ? 0 : Math.min(0.2, (instant - avant) / 1000);
      avant = instant;
      const continuer = avancer(dt);
      // Le tracé des isobares est le plus coûteux : 12 images par seconde suffisent.
      if (instant - dernierTrace > 80 || !continuer) { dernierTrace = instant; definirTemps(temps); }
      if (!continuer) arreter();
      else if (animation) animation.id = window.requestAnimationFrame(image);
    };
    animation.id = window.requestAnimationFrame(image);
  }

  const lireTemps = () => animer("temps", (dt) => {
    temps = Math.min(A.T_MAX, temps + 3 * dt);
    return temps < A.T_MAX;
  });

  // ---- Planche 2 : un point de mesure ----
  function deplacerPoint(p, fini) {
    Object.assign(point, p);
    if (fini || point.elevationM === null) chargerElevation();
    afficherCarte();
  }

  async function chargerElevation() {
    const { lat, lon } = point;
    try {
      const [m] = await mnt.altitudes([{ lat, lon }]);
      if (lat !== point.lat || lon !== point.lon) return;
      point.elevationM = m;
      signalerMnt(m === null ? "outside" : null);
    } catch (e) {
      console.error(e);
      signalerMnt("demError", { e: e.message });
    }
    afficherCarte();
  }

  function barogramme() {
    const L = 520, H = 190, G = 40, B = 20;
    const valeurs = Array.from({ length: 145 }, (_, i) => A.qnh(point.lat, point.lon, A.T_MIN + i / 2));
    const min = Math.floor(Math.min(...valeurs, point.calage) / 10) * 10;
    const max = Math.ceil(Math.max(...valeurs, point.calage) / 10) * 10;
    const x = (h) => G + ((h - A.T_MIN) / (A.T_MAX - A.T_MIN)) * (L - G - 8);
    const y = (p) => 8 + ((max - p) / (max - min || 1)) * (H - B - 8);
    let svg = "";
    for (let p = min; p <= max; p += 10) {
      svg += `<line class="grille" x1="${G}" y1="${y(p)}" x2="${L - 8}" y2="${y(p)}"/><text x="${G - 4}" y="${y(p) + 4}" text-anchor="end">${p}</text>`;
    }
    for (let h = A.T_MIN; h <= A.T_MAX; h += 12) svg += `<text x="${x(h)}" y="${H - 5}" text-anchor="middle">${h} h</text>`;
    svg += `<line class="reglage-alt" x1="${G}" y1="${y(point.calage)}" x2="${L - 8}" y2="${y(point.calage)}"/>`;
    svg += `<path class="courbe" d="${valeurs.map((p, i) => `${i ? "L" : "M"}${x(A.T_MIN + i / 2)} ${y(p)}`).join("")}"/>`;
    const p = A.qnh(point.lat, point.lon, temps);
    svg += `<line class="curseur" x1="${x(temps)}" y1="8" x2="${x(temps)}" y2="${H - B}"/><circle cx="${x(temps)}" cy="${y(p)}" r="5"/>`;
    $("barogramme").setAttribute("viewBox", `0 0 ${L} ${H}`);
    $("barogramme").innerHTML = svg;
  }

  function afficherPoint() {
    const qnh = A.qnh(point.lat, point.lon, temps);
    const sol = (point.elevationM ?? 0) / A.M_PAR_FT;
    const indique = A.indication(sol, point.calage, qnh);
    altCarte.maj({ altitudeFt: indique, qnh: point.calage });
    const ecart = indique - sol;
    lignes([
      ["localQnh", `${qnh.toFixed(0)} hPa`],
      ["elevation", point.elevationM === null ? "—" : ftM(sol)],
      ["reading", ft(indique)],
      ["drift", `${ecart >= 0 ? "+" : "−"}${ft(Math.abs(ecart))}`],
    ]);
    $("alerte-vol").textContent = "";
    barogramme();
  }

  function lignes(liste) {
    $("infos").innerHTML = liste.map(([cle, valeur]) => `<tr><th scope="row">${t(cle)}</th><td>${valeur}</td></tr>`).join("");
  }

  // ---- Planche 3 : vol ----
  const positionVol = () => Geo.avancer(vol.origine, vol.cap, vol.s);
  const boutRoute = () => Geo.avancer(vol.origine, vol.cap, vol.longueur);
  const qnhAvion = () => { const p = positionVol(); return A.qnh(p.lat, p.lon, temps); };
  const altitudeAvion = () => A.altitudeVraie(vol.consigne, vol.calage, qnhAvion());

  // Relief (ft) sous l'avion, interpolé dans le profil chargé.
  function solAvion() {
    const p = vol.profil;
    if (!p?.sol) return null;
    const i = (vol.s / vol.longueur) * (p.sol.length - 1);
    const a = p.sol[Math.floor(i)], b = p.sol[Math.ceil(i)];
    if (a === null || b === null) return null;
    return (a + (b - a) * (i - Math.floor(i))) / A.M_PAR_FT;
  }

  async function chargerProfil() {
    const demande = ++vol.demande;
    const km = vol.longueur * 1.852;
    const n = Math.round(borne(km / 0.25, 200, 800));
    const distances = Array.from({ length: n }, (_, i) => (vol.longueur * i) / (n - 1));
    const points = distances.map((d) => Geo.avancer(vol.origine, vol.cap, d));
    vol.profil = { distances, points, sol: null };
    signalerMnt("loading");
    try {
      const sol = await mnt.altitudes(points, (km * 1000) / (n - 1));
      if (demande !== vol.demande) return;
      vol.profil.sol = sol;
      signalerMnt(sol.includes(null) ? "outside" : null);
    } catch (e) {
      if (demande !== vol.demande) return;
      console.error(e);
      signalerMnt("demError", { e: e.message });
    }
    afficherCarte();
  }

  // Nouvelle route depuis la position courante ; l'altitude réelle de l'avion est conservée.
  function nouvelleRoute({ origine = positionVol(), cap = vol.cap, longueur = vol.longueur } = {}) {
    cap = Geo.norm360(cap);
    longueur = borne(longueur, 5, 600);
    if (!window.AltMnt.dansEmprise(origine) || !window.AltMnt.dansEmprise(Geo.avancer(origine, cap, longueur))) {
      signalerRoute("invalidRoute");
      afficherCarte();
      return;
    }
    signalerRoute(null);
    arreter();
    const altitude = vol.origine ? altitudeAvion() : null;
    Object.assign(vol, { origine, cap, longueur, s: 0, message: "" });
    if (altitude !== null) vol.consigne = A.indication(altitude, vol.calage, qnhAvion());
    chargerProfil();
    afficherCarte();
  }

  function definirAltitude(altitude) {
    vol.consigne = A.indication(borne(altitude, 0, 30000), vol.calage, qnhAvion());
    vol.message = "";
    afficherCarte();
  }

  // Tourner le bouton ne déplace pas l'avion : la nouvelle indication devient la consigne.
  function definirCalage(calage) {
    const altitude = altitudeAvion();
    vol.calage = calage;
    vol.consigne = A.indication(altitude, calage, qnhAvion());
    afficherCarte();
  }

  const collision = () => { const sol = solAvion(); return sol !== null && altitudeAvion() <= sol; };

  function lancerVol() {
    if (animation?.type !== "vol") {
      if (!$("acceleration").reportValidity()) return;
      if (!vol.profil?.sol || collision()) return;
      if (vol.s >= vol.longueur) vol.s = 0;
      vol.message = "";
    }
    const facteur = () => Number($("acceleration").value);
    animer("vol", (dt) => {
      // Petits pas pour ne pas « traverser » le relief aux fortes accélérations.
      if (!$("acceleration").checkValidity() || !Number.isFinite(facteur())) {
        $("acceleration").reportValidity();
        return false;
      }
      const heures = Math.min((dt * facteur()) / 3600, (vol.longueur - vol.s) / vol.vitesse);
      const pas = Math.max(1, Math.ceil((heures * vol.vitesse) / 0.2));
      for (let i = 0; i < pas; i++) {
        vol.s = Math.min(vol.longueur, vol.s + (vol.vitesse * heures) / pas);
        if (!$("figer-meteo").checked) temps = Math.min(A.T_MAX, temps + heures / pas);
        if (collision()) return false;
        if (vol.s >= vol.longueur) { vol.message = "arrived"; return false; }
      }
      return true;
    });
  }

  function majChamp(id, valeur) {
    if (document.activeElement !== $(id)) $(id).value = valeur;
  }

  function afficherVol() {
    const position = positionVol();
    const qnhLocal = qnhAvion();
    const altitude = altitudeAvion();
    const sol = solAvion();
    altCarte.maj({ altitudeFt: vol.consigne, qnh: vol.calage });
    carte.placerAvion(position, boutRoute(), vol.cap);
    majChamp("cap", Math.round(vol.cap) % 360);
    majChamp("longueur", Math.round(vol.longueur));
    majChamp("vitesse", vol.vitesse);
    majChamp("altitude", Math.round(altitude));
    $("altitude-curseur").value = altitude;
    const liste = [
      ["heightSea", ftM(altitude)],
      ["heightGround", sol === null ? "—" : ftM(altitude - sol)],
      ["ground", sol === null ? "—" : ftM(sol)],
      ["indicatedAlt", ft(vol.consigne)],
      ["setting", `${vol.calage === 1013 ? "1013,25" : vol.calage} hPa`],
      ["localQnh", `${qnhLocal.toFixed(0)} hPa`],
      ["flown", `${Math.round(vol.s)} / ${Math.round(vol.longueur)} NM`],
    ];
    if (vol.calage === 1013) liste.push(["flightLevel", `FL ${String(Math.max(0, Math.round(vol.consigne / 100))).padStart(3, "0")}`]);
    lignes(liste);
    const alerte = A.controleCalage({ altitude, sol, calage: vol.calage, qnhLocal });
    $("alerte-vol").textContent = [alerte, vol.message].filter(Boolean).map((c) => t(c)).join(" ");

    const profil = vol.profil;
    const reference = A.pressionCalage(vol.calage);
    window.Coupe.vol($("coupe-vol"), {
      profil: {
        distances: profil.distances,
        sol: profil.sol ?? profil.points.map(() => null),
        qnh: profil.points.map((p) => A.qnh(p.lat, p.lon, temps)),
      },
      longueur: vol.longueur, position: vol.s, altitude, sol, calage: vol.calage, consigne: vol.consigne, t,
    });
    $("legende-calage").textContent = t("lineSetting", { p: reference === A.STANDARD ? "1013,25" : reference });
  }

  function afficherCarte() {
    if (planche.id === "carte") afficherPoint();
    else if (planche.id === "vol") afficherVol();
  }

  // ---- Planches et langue ----
  function choisirPlanche(id) {
    if (animation) arreter();
    pleinEcran?.actif && pleinEcran.quitter();
    planche = planches.find((p) => p.id === id) ?? planches[0];
    $("planche").value = planche.id;
    $("planche-coupe").hidden = planche.vue !== "coupe";
    $("planche-carte").hidden = planche.vue !== "carte";
    $("planche-carte").classList.toggle("mode-vol", planche.id === "vol");
    const espace = document.querySelector(".espace-carte");
    const panneau = document.querySelector("#planche-carte aside");
    if (planche.id === "vol") {
      panneau.prepend($("commandes-vol"), $("commandes-temps"));
    } else {
      espace.prepend($("commandes-vol"), $("commandes-temps"));
    }
    document.querySelectorAll("[data-planche]").forEach((el) => { el.hidden = el.dataset.planche !== planche.id; });
    $("description").textContent = planche.description[I18n.langue()];
    signalerRoute(null);
    if (planche.vue === "coupe") {
      afficherCalages();
      return;
    }
    creerCarte();
    carte.map.invalidateSize();
    carte.mode(planche.id === "vol");
    $("titre-altimetre").textContent = t(planche.id === "vol" ? "altimeterPlane" : "altimeterGround");
    signalerMnt(null);
    temps = planche.t;
    if (planche.id === "carte") {
      Object.assign(point, planche.point, { elevationM: null });
      point.calage = Math.round(A.qnh(point.lat, point.lon, temps));
      carte.placerPoint(point);
      carte.vue("france");
      definirTemps(temps);
      chargerElevation();
    } else {
      vol.vitesse = planche.vitesseKt;
      $("acceleration").value = planche.acceleration;
      vol.calage = Math.round(A.qnh(planche.depart.lat, planche.depart.lon, temps));
      vol.origine = null;
      vol.consigne = A.indication(planche.altitudeFt, vol.calage, A.qnh(planche.depart.lat, planche.depart.lon, temps));
      carte.vue("france");
      nouvelleRoute({ origine: { ...planche.depart }, cap: planche.cap, longueur: planche.longueurNm });
      definirTemps(temps);
    }
  }

  function creerCarte() {
    if (carte) return;
    carte = new window.CarteAltimetrie("carte-monde", {
      t,
      onPoint: deplacerPoint,
      onAvion: (p) => {
        const { cap, distance } = Geo.relever(p, boutRoute());
        if (distance < 5 || distance > 600) {
          signalerRoute("invalidLength");
          afficherCarte();
          return;
        }
        nouvelleRoute({ origine: p, cap, longueur: distance });
      },
      onBout: (p) => {
        const { cap, distance } = Geo.relever(positionVol(), p);
        if (distance < 5 || distance > 600) {
          signalerRoute("invalidLength");
          afficherCarte();
          return;
        }
        nouvelleRoute({ cap, longueur: distance });
      },
    });
    pleinEcran = new window.PleinEcranCarte({
      map: carte.map, t,
      elements: ["alerte-vol", "erreur-route", "commandes-vol", "commandes-temps", "boite-coupe"], instruments: "boite-altimetre",
    });
  }

  let messageMnt = [null];
  function signalerMnt(cle, valeurs) {
    messageMnt = [cle, valeurs];
    $("erreur-mnt").textContent = cle ? t(cle, valeurs) : "";
  }

  function traduire() {
    I18n.appliquer();
    signalerMnt(...messageMnt);
    signalerRoute(erreurRoute);
    planches.forEach((p, i) => { $("planche").options[i].textContent = p.nom[I18n.langue()]; });
    $("description").textContent = planche.description[I18n.langue()];
    arreter();
    pleinEcran?.traduire();
    if (planche.vue === "coupe") afficherCalages();
    else {
      carte.traduire();
      $("titre-altimetre").textContent = t(planche.id === "vol" ? "altimeterPlane" : "altimeterGround");
      definirTemps(temps);
    }
  }

  function brancher() {
    $("planche").addEventListener("change", (e) => choisirPlanche(e.target.value));
    $("langue").addEventListener("change", (e) => { I18n.definir(e.target.value); traduire(); });

    $("qnh-jour").addEventListener("input", (e) => {
      coupe.qnh = Number(e.target.value);
      const references = calagesDeReference();
      coupe.calages[0] = references[0];
      coupe.calages[1] = references[1];
      afficherCalages();
    });
    $("alt-avions").addEventListener("input", (e) => { coupe.altitudeFt = Number(e.target.value); afficherCalages(); });
    $("recaler").addEventListener("click", () => { coupe.calages = calagesDeReference(); afficherCalages(); });

    $("temps").addEventListener("input", (e) => { arreter(); definirTemps(Number(e.target.value)); });
    $("lecture-temps").addEventListener("click", lireTemps);
    $("vue-france").addEventListener("click", () => carte.vue("france"));
    $("barogramme").addEventListener("click", (e) => {
      const cadre = $("barogramme").getBoundingClientRect();
      const x = ((e.clientX - cadre.left) / cadre.width) * 520;
      arreter();
      definirTemps(A.T_MIN + ((x - 40) / (520 - 48)) * (A.T_MAX - A.T_MIN));
    });
    $("caler-point").addEventListener("click", () => {
      point.calage = Math.round(A.qnh(point.lat, point.lon, temps));
      afficherCarte();
    });

    $("lecture-vol").addEventListener("click", lancerVol);
    $("depart").addEventListener("click", () => {
      arreter();
      vol.s = 0;
      vol.message = "";
      definirTemps(temps);
    });
    $("vue-avion").addEventListener("click", () => carte.vue("avion"));
    const saisie = (id, appliquer) => $(id).addEventListener("change", (e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) appliquer(v);
      e.target.blur();
      afficherCarte();
    });
    saisie("cap", (v) => nouvelleRoute({ cap: v }));
    saisie("longueur", (v) => nouvelleRoute({ longueur: v }));
    saisie("vitesse", (v) => { vol.vitesse = borne(v, 40, 600); });
    saisie("altitude", definirAltitude);
    $("altitude-curseur").addEventListener("input", (e) => definirAltitude(Number(e.target.value)));
    $("caler-qnh").addEventListener("click", () => definirCalage(Math.round(qnhAvion())));
    $("caler-std").addEventListener("click", () => definirCalage(1013));
  }

  function initialiser() {
    planches.forEach((p) => $("planche").appendChild(new Option("", p.id)));
    I18n.definir($("langue").value);
    creerColonnes();
    coupe.calages = calagesDeReference();
    $("qnh-jour").value = coupe.qnh;
    $("alt-avions").min = coupe.elevationFt;
    $("alt-avions").value = coupe.altitudeFt;
    altCarte = new window.Instruments.InstrumentAlt($("inst-alt"), {
      dossier: DOSSIER,
      onQnh: (v) => {
        if (planche.id === "vol") definirCalage(v);
        else { point.calage = v; afficherCarte(); }
      },
    });
    brancher();
    new ResizeObserver(() => {
      if (planche.id === "vol" && vol.profil) afficherVol();
    }).observe($("coupe-vol"));
    I18n.appliquer();
    planches.forEach((p, i) => { $("planche").options[i].textContent = p.nom[I18n.langue()]; });
    $("lecture-temps").textContent = t("playTime");
    $("lecture-vol").textContent = t("playFlight");
    choisirPlanche(planche.id);
  }

  initialiser();
})();
