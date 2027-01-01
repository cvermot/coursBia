(function () {
  const M = window.CapRouteModel;
  const I18n = window.CapRouteI18n;
  const planches = window.CAPROUTE_PLANCHES;
  const $ = (id) => document.getElementById(id);
  const DEPART = { lat: 44.83, lon: -0.7 };
  const t = (cle, valeurs) => I18n.t(cle, valeurs);

  const etat = {
    planche: planches[0],
    vp: 100, rv: 60, vVent: 20, dirVent: 340,
    modeDm: "modele", dmFixe: 1,
    modeDev: "tableau", devFixe: 3, tableau: [1, 2, 3, 2, 1, 0, -1, -2, -3, -2, -1, 0],
    annee: Math.min(M.ANNEE_MAX, Math.max(M.ANNEE_MIN, new Date().getFullYear() + new Date().getMonth() / 12)),
    dmRef: 0, // déclinaison au dernier calage du conservateur de cap
    calage: "magnetic", // nord choisi pour le calage : "magnetic" ou "true"
    depart: { ...DEPART },
    trace: [], // segments [[lat, lon], …] du vol
    duree: 0, distance: 0,
  };
  let geo, carte, pleinEcran, hi, compas, vol = null, defilement = null, caps = null;

  const fmtCap = (a) => `${String(Math.round(M.norm360(a)) % 360 || 360).padStart(3, "0")}°`;
  const fmtSigne = (a, decimales = 1) => {
    const v = Number(a.toFixed(decimales));
    return v === 0 ? "0°" : `${Math.abs(v)}° ${v > 0 ? "E" : I18n.langue() === "fr" ? "O" : "W"} (${v > 0 ? "+" : "−"})`;
  };
  const fmtDerive = (a) => `${a >= 0.05 ? "+" : ""}${(Math.round(a * 10) / 10 || 0).toFixed(1)}°`;

  function dmCourante(position) {
    if (!etat.planche.dm) return 0;
    return etat.modeDm === "fixe" ? etat.dmFixe : geo.declinaison(etat.annee)(position.lat, position.lon);
  }

  function calculer() {
    const { planche } = etat;
    const triangle = M.triangleVitesses({ rv: etat.rv, vp: etat.vp, dirVent: etat.dirVent, vVent: planche.vent ? etat.vVent : 0 });
    if (!triangle) return null;
    const dm = dmCourante(carte.position());
    const cm = M.norm360(triangle.cv - dm);
    const d = !planche.deviation ? 0 : etat.modeDev === "fixe" ? etat.devFixe : M.deviationTableau(etat.tableau, cm);
    return { ...triangle, dm, cm, d, cc: M.norm360(cm - d) };
  }

  function chaine() {
    const { planche } = etat;
    const lignes = [["trueTrack", fmtCap(etat.rv), "route"]];
    if (planche.vent) lignes.push(["drift", fmtDerive(caps.derive), "op", "X = Rv − Cv"]);
    lignes.push(["trueHeading", fmtCap(caps.cv), "vrai", planche.vent ? "Cv = Rv − X" : "Cv = Rv"]);
    if (planche.dm) {
      lignes.push(["variationShort", fmtSigne(caps.dm), "op"]);
      lignes.push(["magHeading", fmtCap(caps.cm), "magnetique", "Cm = Cv − Dm"]);
    }
    if (planche.deviation) {
      lignes.push(["deviationShort", fmtSigne(caps.d), "op"]);
      lignes.push(["compassHeading", fmtCap(caps.cc), "compas", "Cc = Cm − d"]);
    }
    if (planche.vent) lignes.push(["gs", `${Math.round(caps.vs)} kt`, "op"]);
    $("chaine").innerHTML = lignes.map(([cle, valeur, classe, formule]) =>
      `<tr class="${classe}"><th scope="row">${t(cle)}</th><td class="formule">${formule && I18n.langue() === "fr" ? formule : ""}</td><td class="valeur">${valeur}</td></tr>`).join("");
  }

  function vecteurs() {
    const { planche } = etat;
    const liste = [{ angle: 0, longueur: 95, classe: "nord-vrai", texte: "Nv" }];
    if (planche.dm) liste.push({ angle: caps.dm, longueur: 120, classe: "nord-mag", texte: "Nm" });
    if (planche.deviation) liste.push({ angle: caps.dm + caps.d, longueur: 145, classe: "nord-compas", texte: "Nc" });
    const echelle = 170 / Math.max(etat.vp, caps.vs);
    const air = etat.vp * echelle;
    liste.push({ angle: caps.cv, longueur: air, classe: "cap", texte: "Cv" });
    if (planche.vent) {
      const a = (caps.cv * Math.PI) / 180;
      liste.push({ angle: etat.dirVent + 180, longueur: etat.vVent * echelle, x: air * Math.sin(a), y: -air * Math.cos(a), classe: "vent", texte: t("wind"), milieu: true });
      liste.push({ angle: etat.rv, longueur: caps.vs * echelle, classe: "route", texte: "Rv" });
    }
    return liste;
  }

  function afficher() {
    caps = calculer();
    $("alerte").hidden = !!caps;
    const annee = Math.floor(etat.annee);
    const p = carte.position();
    const ici = geo.declinaison(etat.annee)(p.lat, p.lon);
    const suivant = geo.declinaison(Math.min(M.ANNEE_MAX, etat.annee + 1))(p.lat, p.lon);
    const precedent = geo.declinaison(Math.min(M.ANNEE_MAX, etat.annee + 1) - 1)(p.lat, p.lon);
    $("annee-valeur").textContent = String(annee);
    $("annee").value = etat.annee;
    $("ici").textContent = t("here", {
      m: geo.nomModele(etat.annee), d: fmtSigne(ici, 2), v: fmtSigne(M.norm180(suivant - precedent), 2),
    });
    const heures = Math.floor(etat.duree), minutes = Math.floor((etat.duree - heures) * 60);
    $("temps-vol").textContent = t("flightTime", { t: `${heures} h ${String(minutes).padStart(2, "0")}`, n: Math.round(etat.distance) });
    $("intervalle").textContent = t("interval", { i: carte.intervalle().toLocaleString(I18n.langue()) });
    if (!caps) {
      $("chaine").innerHTML = "";
      carte.majAvion(etat.rv, []);
      return;
    }
    chaine();
    carte.majAvion(caps.cv, vecteurs());
    const capHi = M.norm360(caps.cv - etat.dmRef);
    hi.maj({ capDeg: capHi });
    compas.maj({ capDeg: caps.cc });
    const reference = etat.planche.dm ? etat.calage : "true";
    const ecart = M.norm180(capHi - (reference === "true" ? caps.cv : caps.cm));
    const decale = Math.abs(ecart) >= 0.05;
    calculCalage(reference);
    $("hi-etat").textContent = decale ? t(`hiGap${reference}`, { e: fmtDerive(ecart) }) : t(`hiOk${reference}`);
    $("hi-etat").classList.toggle("decale", decale);
    carteDeviation();
  }

  // Comment le pilote retrouve, depuis le compas, le cap à afficher au conservateur.
  function calculCalage(reference) {
    const { planche } = etat;
    let formule = `${t(reference === "true" ? "symCv" : "symCm")} = ${t("symCc")} ${fmtCap(caps.cc)}`;
    if (planche.deviation) formule += ` + d (${fmtDerive(caps.d)})`;
    if (reference === "true" && planche.dm) formule += ` + ${t("symDm")} (${fmtDerive(caps.dm)})`;
    if (planche.deviation || (reference === "true" && planche.dm)) formule += ` = ${fmtCap(reference === "true" ? caps.cv : caps.cm)}`;
    $("hi-calcul").textContent = formule;
    $("caler-mag").setAttribute("aria-pressed", String(reference === "magnetic"));
    $("caler-vrai").setAttribute("aria-pressed", String(reference === "true"));
  }

  function carteDeviation() {
    if (!etat.planche.deviation) return;
    const fixe = etat.modeDev === "fixe";
    $("carte-deviation").hidden = fixe;
    $("edition-tableau").hidden = fixe;
    if (fixe) return;
    const proche = Math.round(caps.cm / 30) % 12;
    const court = (a) => {
      const v = Math.round(M.norm360(a)) % 360;
      return { 0: "N", 90: "E", 180: "S", 270: "W" }[v] || String(v).padStart(3, "0");
    };
    // Deux rangées de six, comme les cartes de compas des avions légers.
    const ligne = (debut, titre, fonction) => `<tr><th scope="row">${titre}</th>${etat.tableau.slice(debut, debut + 6)
      .map((d, i) => `<td class="${debut + i === proche ? "actif" : ""}">${fonction(d, (debut + i) * 30)}</td>`).join("")}</tr>`;
    $("table-deviation").innerHTML = [0, 6].map((debut) =>
      ligne(debut, t("cardFor"), (d, cm) => court(cm)) + ligne(debut, t("cardCorrection"), (d) => `${d > 0 ? "−" : d < 0 ? "+" : ""}${Math.abs(d)}°`)).join("");
  }

  // Après un changement de réglage, le conservateur de cap est recalé.
  function recaler() {
    etat.dmRef = etat.calage === "true" ? 0 : dmCourante(carte.position());
  }

  function majCarte() {
    const visibles = $("isogones").checked;
    $("legende-isogones").hidden = $("ici").hidden = !visibles;
    carte.majDeclinaison(geo.declinaisonCarte(etat.annee), visibles);
  }

  function arreterVol() {
    if (vol) cancelAnimationFrame(vol);
    vol = null;
    $("vol").textContent = t("playFlight");
  }

  function arreterDefilement() {
    clearInterval(defilement);
    defilement = null;
    $("temps").textContent = t("playTime");
  }

  function lancerVol() {
    if (vol) { arreterVol(); return; }
    let precedent = null;
    if (!etat.trace.length) {
      etat.depart = carte.position();
      etat.trace = [[[etat.depart.lat, etat.depart.lon]]];
    }
    const pas = (instant) => {
      const ecoule = precedent === null ? 0 : Math.min(0.1, (instant - precedent) / 1000);
      precedent = instant;
      const c = calculer();
      if (!c) { arreterVol(); afficher(); return; }
      const heures = (ecoule * Number($("acceleration").value)) / 3600;
      const avant = carte.position();
      const apres = M.avancer(avant, etat.rv, c.vs * heures);
      if (Math.abs(apres.lat) > 80) { arreterVol(); return; }
      etat.duree += heures;
      etat.distance += c.vs * heures;
      if (Math.abs(apres.lon - avant.lon) > 180) etat.trace.push([]); // passage de l'antiméridien
      etat.trace[etat.trace.length - 1].push([apres.lat, apres.lon]);
      carte.trace.setLatLngs(etat.trace);
      carte.placer(apres);
      carte.suivre();
      afficher();
      vol = requestAnimationFrame(pas);
    };
    vol = requestAnimationFrame(pas);
    $("vol").textContent = t("pause");
  }

  function lancerDefilement() {
    if (defilement) { arreterDefilement(); return; }
    if (etat.annee >= M.ANNEE_MAX) etat.annee = M.ANNEE_MIN;
    const { pasParAn, anneesParSeconde } = planches.defilement;
    let pas = Math.round(etat.annee * pasParAn);
    defilement = setInterval(() => {
      etat.annee = Math.min(M.ANNEE_MAX, ++pas / pasParAn);
      majCarte();
      recaler();
      afficher();
      if (etat.annee >= M.ANNEE_MAX) arreterDefilement();
    }, 1000 / (pasParAn * anneesParSeconde));
    $("temps").textContent = t("pause");
  }

  function reinitialiserVol() {
    arreterVol();
    etat.trace = [];
    carte.trace.setLatLngs([]);
    etat.duree = etat.distance = 0;
  }

  function choisirPlanche(id) {
    etat.planche = planches.find((p) => p.id === id) || planches[0];
    const { planche } = etat;
    document.querySelectorAll("[data-si]").forEach((el) => { el.hidden = !planche[el.dataset.si]; });
    $("description").textContent = planche.description[I18n.langue()];
    $("isogones").checked = planche.dm;
    majCarte();
    recaler();
    afficher();
  }

  function traduire() {
    I18n.definir($("langue").value);
    document.documentElement.lang = I18n.langue();
    I18n.appliquer();
    $("planche").replaceChildren(...planches.map((p) => new Option(p.nom[I18n.langue()], p.id)));
    $("planche").value = etat.planche.id;
    $("temps").textContent = t(defilement ? "pause" : "playTime");
    $("vol").textContent = t(vol ? "pause" : "playFlight");
    $("description").textContent = etat.planche.description[I18n.langue()];
    // `cible` manque si le navigateur a gardé en cache une ancienne version des instruments.
    hi.cible?.setAttribute("title", t("hiKnob"));
    hi.cible?.setAttribute("aria-label", t("hiKnob"));
    pleinEcran.traduire();
    afficher();
  }

  // Champ numérique et éventuel curseur associé, liés à une propriété de l'état.
  function brancher(id, cle, { apres, boucle } = {}) {
    const champs = [$(id), $(`${id}-curseur`)].filter(Boolean);
    champs.forEach((champ) => {
      champ.value = etat[cle];
      champ.addEventListener("input", () => {
        let v = parseFloat(champ.value);
        if (!Number.isFinite(v)) return;
        const min = Number(champ.min), max = Number(champ.max);
        v = boucle ? M.norm360(v) : Math.min(max, Math.max(min, v));
        etat[cle] = v;
        champs.forEach((c) => { if (c !== champ) c.value = v; });
        apres?.();
        afficher();
      });
      champ.addEventListener("change", () => { champ.value = etat[cle]; });
    });
  }

  function brancherInterface() {
    brancher("vp", "vp");
    brancher("rv", "rv", { boucle: true });
    brancher("vvent", "vVent");
    brancher("dirvent", "dirVent", { boucle: true });
    brancher("dm-fixe", "dmFixe", { apres: recaler });
    brancher("dev-fixe", "devFixe");
    for (const [nom, cle] of [["mode-dm", "modeDm"], ["mode-dev", "modeDev"]]) {
      document.querySelectorAll(`input[name="${nom}"]`).forEach((radio) => {
        radio.checked = radio.value === etat[cle];
        radio.addEventListener("change", () => {
          etat[cle] = radio.value;
          $("dm-fixe").disabled = etat.modeDm !== "fixe";
          $("dev-fixe").disabled = etat.modeDev !== "fixe";
          recaler();
          afficher();
        });
      });
    }
    $("dm-fixe").disabled = etat.modeDm !== "fixe";
    $("dev-fixe").disabled = etat.modeDev !== "fixe";

    etat.tableau.forEach((d, i) => {
      const label = document.createElement("label");
      label.innerHTML = `${String(i * 30).padStart(3, "0")}° <input type="number" min="-15" max="15" step="1" value="${d}">`;
      label.querySelector("input").addEventListener("input", (e) => {
        const v = parseFloat(e.target.value);
        if (!Number.isFinite(v)) return;
        etat.tableau[i] = Math.min(15, Math.max(-15, v));
        afficher();
      });
      $("saisie-tableau").appendChild(label);
    });

    $("planche").addEventListener("change", (e) => choisirPlanche(e.target.value));
    $("langue").addEventListener("change", traduire);
    for (const [id, calage] of [["caler-mag", "magnetic"], ["caler-vrai", "true"]]) {
      $(id).addEventListener("click", () => { etat.calage = calage; recaler(); afficher(); });
    }
    $("annee").addEventListener("input", (e) => {
      arreterDefilement();
      etat.annee = Number(e.target.value);
      majCarte();
      recaler();
      afficher();
    });
    $("temps").addEventListener("click", lancerDefilement);
    $("vol").addEventListener("click", lancerVol);
    $("depart").addEventListener("click", () => {
      if (!etat.trace.length) return;
      reinitialiserVol();
      carte.placer(etat.depart);
      carte.suivre();
      recaler();
      afficher();
    });
    $("isogones").addEventListener("change", majCarte);
    for (const [id, nom] of [["vue-monde", "monde"], ["vue-france", "france"], ["vue-avion", "avion"]]) {
      $(id).addEventListener("click", () => carte.vue(nom));
    }
    carte.map.on("zoomend", afficher);
  }

  const lire = (url) => fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url} : ${r.status}`);
    return r.text();
  });

  I18n.appliquer();
  Promise.all([lire("WMM/IGRF14.shc"), lire("WMM/WMM.COF")]).then(([igrf, cof]) => {
    geo = M.creerGeomagnetisme({ igrf, cof, geoMagFactory, cof2Obj });
    hi = new window.Instruments.InstrumentHi($("inst-hi"), {
      dossier: "../../radionav/img/hi/",
      boutonSrc: "../../radionav/img/vor/vor_button.svg",
      onCalage(cap) {
        if (!caps) return;
        etat.dmRef = M.norm180(caps.cv - cap);
        afficher();
      },
    });
    compas = new window.Compas($("inst-compas"));
    carte = new window.CarteCapRoute("carte-monde", {
      t,
      onDeplacement(p) {
        reinitialiserVol();
        carte.placer({ lat: p.lat, lon: p.lng });
        recaler();
        afficher();
      },
    });
    pleinEcran = new window.PleinEcranCarte({
      map: carte.map, t, elements: ["alerte", "commandes-vol", "commandes-temps"], instruments: "instruments-caps",
    });
    brancherInterface();
    traduire();
    choisirPlanche(etat.planche.id);
  }).catch((e) => {
    console.error(e);
    $("alerte").hidden = false;
    $("alerte").textContent = t("loadError", { e: e.message });
  });
})();
