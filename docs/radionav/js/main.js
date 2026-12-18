(function () {
  const { Nav, Instruments, Morse, I18n } = window;
  const t = I18n.t;
  const COULEUR_VOR = "#d6249f";
  const COULEUR_ADF = "#3676b9";
  const NS = "http://www.w3.org/2000/svg";
  const $ = (id) => document.getElementById(id);
  const arrondi = (v, n = 1) => (Math.round(v * 10 ** n) / 10 ** n).toString();
  const estNdb = (balise) => balise.type === "NDB" || balise.type === "NDB-DME";

  let scenario, kmParPx;
  let etat; // { x, y, capDeg, altitudeFt, recepteurs: [...] }
  let elCarte, surcouche, elAvion, instHi, instAlt;
  let animation = null, dernierInstant = null;
  let zoom = 1, echelleBase = 1, carteMasquee = false;
  let statutVol = "paused";

  // ---------- mise en place d'un scénario ----------
  function charger(sc) {
    pauseVol();
    arreterMorse();
    scenario = sc;
    kmParPx = sc.carte.largeurKm / sc.carte.largeurPx;
    etat = { x: sc.depart.x, y: sc.depart.y, capDeg: sc.depart.capDeg, altitudeFt: sc.depart.altitudeFt, recepteurs: [], adf: null };
    $("in-alt-ft").max = sc.altitudeMaxFt;
    $("in-alt-m").max = Nav.ftVersM(sc.altitudeMaxFt);
    $("in-alt-range").max = sc.altitudeMaxFt;
    construireCarte();
    construireRecepteurs();
    construireAdf();
    zoom = 1;
    ajuster();
    rendre();
  }

  function construireCarte() {
    const { carte, balises } = scenario;
    elCarte = $("carte");
    elCarte.innerHTML = "";
    elCarte.style.width = carte.largeurPx + "px";
    elCarte.style.height = carte.hauteurPx + "px";
    const fond = document.createElement("img");
    fond.className = "fond";
    fond.src = carte.image;
    fond.style.visibility = carteMasquee ? "hidden" : "visible";
    elCarte.appendChild(fond);

    surcouche = document.createElementNS(NS, "svg");
    surcouche.setAttribute("class", "surcouche");
    surcouche.setAttribute("viewBox", `0 0 ${carte.largeurPx} ${carte.hauteurPx}`);
    elCarte.appendChild(surcouche);
    balises.forEach((b) => {
      const g = document.createElementNS(NS, "g");
      const picto = { VOR: "vor", "VOR-DME": "vordme", DME: "dme", NDB: "ndb", "NDB-DME": "ndbdme" }[b.type];
      const image = document.createElementNS(NS, "image");
      image.setAttribute("href", `img/picto-${picto}.svg`);
      image.setAttribute("x", Math.max(0, Math.min(b.x - 20, carte.largeurPx - 40)));
      image.setAttribute("y", Math.max(0, Math.min(b.y - 20, carte.hauteurPx - 40)));
      image.setAttribute("width", "40");
      image.setAttribute("height", "40");
      const texte = document.createElementNS(NS, "text");
      texte.textContent = b.indicatif;
      texte.setAttribute("font-size", "30");
      texte.setAttribute("font-weight", "bold");
      texte.setAttribute("stroke", "#fff");
      texte.setAttribute("stroke-width", "6");
      texte.setAttribute("paint-order", "stroke");
      g.append(image, texte);
      surcouche.appendChild(g);
      const largeur = texte.getBBox().width;
      texte.setAttribute("x", Math.max(4, Math.min(b.x + 24, carte.largeurPx - largeur - 4)));
      texte.setAttribute("y", Math.max(30, Math.min(b.y - 20, carte.hauteurPx - 6)));
    });

    elAvion = document.createElement("div");
    elAvion.id = "avion";
    elAvion.innerHTML = '<img src="img/silhouetteAvion.svg" alt="avion" draggable="false"><div class="poignee" title="Tourner l\'avion"></div>';
    elCarte.appendChild(elAvion);
    brancherAvion();
  }

  function pointCarte(e) {
    const r = elCarte.getBoundingClientRect();
    const k = r.width / scenario.carte.largeurPx;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }

  function brancherAvion() {
    const img = elAvion.querySelector("img");
    const poignee = elAvion.querySelector(".poignee");
    let decalage = null;
    img.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      pauseVol();
      img.setPointerCapture(e.pointerId);
      const p = pointCarte(e);
      decalage = { x: etat.x - p.x, y: etat.y - p.y };
    });
    img.addEventListener("pointermove", (e) => {
      if (!decalage) return;
      const p = pointCarte(e);
      placer(p.x + decalage.x, p.y + decalage.y);
    });
    img.addEventListener("pointerup", () => (decalage = null));
    img.addEventListener("pointercancel", () => (decalage = null));
    img.addEventListener("lostpointercapture", () => (decalage = null));
    img.addEventListener("dragstart", (e) => e.preventDefault());
    elAvion.addEventListener("wheel", (e) => {
      e.preventDefault();
      definirCap(etat.capDeg + (e.deltaY < 0 ? 5 : -5));
    }, { passive: false });

    let tourne = false;
    poignee.addEventListener("pointerdown", (e) => { poignee.setPointerCapture(e.pointerId); tourne = true; });
    poignee.addEventListener("pointermove", (e) => {
      if (!tourne) return;
      const p = pointCarte(e);
      definirCap(Math.round((Math.atan2(p.x - etat.x, etat.y - p.y) * 180) / Math.PI));
    });
    poignee.addEventListener("pointerup", () => (tourne = false));
    poignee.addEventListener("pointercancel", () => (tourne = false));
  }

  function placer(x, y) {
    etat.x = Math.max(0, Math.min(scenario.carte.largeurPx, x));
    etat.y = Math.max(0, Math.min(scenario.carte.hauteurPx, y));
    rendre();
  }
  function definirCap(deg) {
    etat.capDeg = Nav.norm360(deg);
    rendre();
  }
  function definirAltitudeFt(ft) {
    etat.altitudeFt = Math.max(0, Math.min(scenario.altitudeMaxFt, ft));
    rendre();
  }

  function pauseVol(message = "paused") {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
    dernierInstant = null;
    $("vol").textContent = t("fly");
    $("vol").setAttribute("aria-pressed", "false");
    statutVol = message;
    $("vol-statut").textContent = t(statutVol);
  }

  function avancer(instant) {
    if (dernierInstant !== null) {
      const position = Nav.avancer(etat, Number($("in-vitesse").value), (instant - dernierInstant) / 1000, kmParPx, scenario.carte);
      placer(position.x, position.y);
      if (position.limite) {
        pauseVol("boundary");
        return;
      }
    }
    dernierInstant = instant;
    animation = requestAnimationFrame(avancer);
  }

  function vitesseValide() {
    const champ = $("in-vitesse");
    return champ.value !== "" && champ.validity.valid && Number.isFinite(champ.valueAsNumber) && champ.valueAsNumber > 0;
  }

  function majVitesse() {
    const valide = vitesseValide();
    $("vitesse-kmh").textContent = valide ? `${Math.round(Nav.nmVersKm($("in-vitesse").valueAsNumber))} km/h` : "— km/h";
    if (!valide && animation !== null) pauseVol("invalidSpeed");
  }

  // La vue entière tient dans la largeur et, si possible, dans la hauteur de l'écran.
  function ajuster() {
    const zone = $("zone-carte");
    const ancienK = echelleBase * zoom;
    const centreX = (zone.scrollLeft + zone.clientWidth / 2) / ancienK;
    const centreY = (zone.scrollTop + zone.clientHeight / 2) / ancienK;
    const bord = 2 * zone.clientTop;
    const largeurDisponible = $("cadre-carte").clientWidth - bord;
    const controles = $("avion-controles");
    controles.style.width = "100%";
    for (let i = 0; i < 3; i++) {
      const hauteurDisponible = Math.max(180, window.innerHeight - zone.getBoundingClientRect().top
        - controles.offsetHeight - 38);
      echelleBase = Math.min(largeurDisponible / scenario.carte.largeurPx, hauteurDisponible / scenario.carte.hauteurPx);
      zone.style.width = `${scenario.carte.largeurPx * echelleBase + bord}px`;
      zone.style.height = `${scenario.carte.hauteurPx * echelleBase + bord}px`;
      controles.style.width = zone.style.width;
    }
    appliquerZoom(centreX, centreY);
  }

  function appliquerZoom(centreX, centreY) {
    const zone = $("zone-carte");
    const k = echelleBase * zoom;
    elCarte.style.transform = `scale(${k})`;
    $("carte-etendue").style.width = `${scenario.carte.largeurPx * k}px`;
    $("carte-etendue").style.height = `${scenario.carte.hauteurPx * k}px`;
    zone.scrollLeft = centreX * k - zone.clientWidth / 2;
    zone.scrollTop = centreY * k - zone.clientHeight / 2;
    $("zoom-valeur").textContent = `${Math.round(zoom * 100)} %`;
    $("zoom-moins").disabled = zoom <= 1;
    $("zoom-plus").disabled = zoom >= 4;
  }

  function changerZoom(nouveauZoom) {
    const zone = $("zone-carte");
    const k = echelleBase * zoom;
    const centreX = (zone.scrollLeft + zone.clientWidth / 2) / k;
    const centreY = (zone.scrollTop + zone.clientHeight / 2) / k;
    zoom = Math.max(1, Math.min(4, Math.round(nouveauZoom * 10) / 10));
    appliquerZoom(centreX, centreY);
  }

  function brancherFrequence(conteneur, zoneSaisie, balises, initiale, unite, onChange) {
    const label = document.createElement("label");
    const nom = document.createElement("span");
    nom.dataset.i18n = "frequency";
    nom.textContent = t("frequency");
    const liste = document.createElement("select");
    liste.setAttribute("aria-label", t("frequencyAria", { unit: unite }));
    liste.dataset.unite = unite;
    balises.forEach((b) => liste.add(new Option(`${b.frequence} ${unite} – ${b.indicatif}`, String(b.frequence))));
    const autre = new Option(t("otherFrequency"), "autre");
    autre.dataset.i18n = "otherFrequency";
    liste.add(autre);
    const saisie = document.createElement("input");
    saisie.type = "number";
    saisie.step = unite === "MHz" ? "0.05" : "1";
    saisie.min = unite === "MHz" ? "108" : "190";
    saisie.max = unite === "MHz" ? "117.95" : "1750";
    saisie.setAttribute("aria-label", t("otherFrequencyAria", { unit: unite }));
    saisie.dataset.unite = unite;
    const champ = document.createElement("label");
    champ.hidden = true;
    champ.append(saisie, document.createTextNode(` ${unite}`));
    label.append(nom, document.createTextNode(" "), liste);
    conteneur.appendChild(label);
    zoneSaisie.appendChild(champ);
    liste.value = balises.some((b) => b.frequence === initiale) ? String(initiale) : "autre";
    if (liste.value === "autre") { champ.hidden = false; saisie.value = initiale; }
    const actualiser = () => {
      champ.hidden = liste.value !== "autre";
      const valeur = liste.value === "autre" ? saisie.valueAsNumber : Number(liste.value);
      onChange(Number.isFinite(valeur) ? valeur : null);
    };
    liste.addEventListener("change", actualiser);
    saisie.addEventListener("input", actualiser);
  }

  function construireAdf() {
    const conteneur = $("recepteur-adf");
    const balises = scenario.balises.filter(estNdb);
    conteneur.innerHTML = "";
    $("ensemble-adf").hidden = !balises.length;
    if (!balises.length) return;
    const config = scenario.adf || {};
    const a = { frequence: config.frequenceParDefaut ?? balises[0].frequence,
      mode: config.mode ?? "standard", roseDeg: 0, arretMorse: null, morseIndicatif: null };
    const boite = document.createElement("section");
    boite.className = "boite recepteur adf";
    boite.style.setProperty("--couleur", COULEUR_ADF);
    boite.innerHTML = `
      <div class="instr"></div>
      <div class="infos">
        <h2>ADF <span class="indic"></span></h2>
        <div class="ligne frequence"></div>
        <div class="ligne"><label><span data-i18n="mode">Mode</span> <select class="mode" data-i18n-title="modeHint"><option value="standard" data-i18n="standard">Standard</option><option value="mobile" data-i18n="mobile">Rose mobile</option><option value="rmi">RMI</option></select></label></div>
        <div class="ligne reglage"><label><span data-i18n="rose">Rose</span> <input class="rose" type="number" min="0" max="360" step="1"> °</label></div>
        <div class="ligne petit statut"></div>
        <div class="dme adf-dme" hidden>
          <div class="petit" style="color:#8c8" data-i18n="dme">DME (distance oblique)</div>
          <div class="ligne"><input class="adf-d-nm" type="number" disabled> NM <input class="adf-d-km" type="number" disabled> km</div>
          <div class="petit sol" style="color:#8c8"></div>
        </div>
        <div class="ligne"><label><input class="morse" type="checkbox"> <span data-i18n="morse">Écouter l'indicatif (morse)</span></label></div>
        <div class="ligne"><label><input class="trait" type="checkbox" checked> <span data-i18n="adfTrace">Afficher la direction de la balise</span></label></div>
        <div class="ligne"><label><input class="gisement" type="checkbox"> <span data-i18n="angleTrace">Afficher l'angle de gisement</span></label></div>
      </div>`;
    conteneur.appendChild(boite);
    I18n.appliquer(boite);
    a.el = { indic: boite.querySelector(".indic"), mode: boite.querySelector(".mode"),
      rose: boite.querySelector(".rose"), reglage: boite.querySelector(".reglage"),
      statut: boite.querySelector(".statut"), dme: boite.querySelector(".adf-dme"),
      dmeNm: boite.querySelector(".adf-d-nm"), dmeKm: boite.querySelector(".adf-d-km"),
      dmeSol: boite.querySelector(".adf-dme .sol"), morse: boite.querySelector(".morse"),
      trait: boite.querySelector(".trait"), gisement: boite.querySelector(".gisement") };
    a.trace = document.createElementNS(NS, "g");
    a.trace.innerHTML = `<line class="liaison" stroke="${COULEUR_ADF}" stroke-width="6"/>
      <line class="axe" stroke="${COULEUR_ADF}" stroke-width="3" stroke-dasharray="10 8"/>
      <path class="arc" fill="none" stroke="${COULEUR_ADF}" stroke-width="4"/>
      <text class="angle" fill="${COULEUR_ADF}" font-size="26" font-weight="bold" stroke="white" stroke-width="5" paint-order="stroke"></text>`;
    surcouche.insertBefore(a.trace, surcouche.firstChild);
    a.instrument = new Instruments.InstrumentAdf(boite.querySelector(".instr"), {
      onRose: (v) => { a.roseDeg = Nav.norm360(v); rendre(); },
    });
    a.el.mode.value = a.mode;
    a.el.mode.disabled = Boolean(config.verrouille);
    a.el.mode.addEventListener("change", () => { a.mode = a.el.mode.value; rendre(); });
    a.el.rose.addEventListener("input", () => {
      const v = a.el.rose.valueAsNumber;
      if (Number.isFinite(v)) { a.roseDeg = Nav.norm360(v); rendre(); }
    });
    a.el.morse.addEventListener("change", rendre);
    a.el.trait.addEventListener("change", rendre);
    a.el.gisement.addEventListener("change", rendre);
    etat.adf = a;
    brancherFrequence(boite.querySelector(".frequence"), boite.querySelector(".frequence"), balises, a.frequence, "kHz", (v) => {
      a.frequence = v; rendre();
    });
  }

  // ---------- récepteur VOR/DME, accordable sur les balises du scénario ----------
  function construireRecepteurs() {
    const conteneur = $("recepteurs");
    conteneur.innerHTML = "";
    const disponibles = scenario.balises.filter((b) => ["VOR", "VOR-DME", "DME"].includes(b.type));
    conteneur.parentElement.hidden = disponibles.length === 0;
    if (!disponibles.length) return;
    {
      const b = disponibles[0];
      const r = {
        couleur: COULEUR_VOR,
        frequence: scenario.frequenceParDefaut ?? b.frequence,
        obsDeg: Nav.norm360(scenario.obsParDefaut ?? 0),
        arretMorse: null,
        morseIndicatif: null,
      };
      const boite = document.createElement("section");
      boite.className = "boite recepteur";
      boite.style.setProperty("--couleur", r.couleur);
      boite.innerHTML = `
        <div class="instr"></div>
        <div class="infos">
          <h2>VOR/DME <span class="indic"></span></h2>
          <div class="ligne frequence"></div>
          <div class="ligne reglages"><label>OBS <input class="obs" type="number" min="0" max="360" step="1"> °</label></div>
          <div class="ligne petit statut"></div>
          <div class="ligne qd" data-i18n-title="qdHint"><span>QDR <b class="qdr">---</b>°</span><span>QDM <b class="qdm">---</b>°</span></div>
          <div class="dme">
            <div class="petit" style="color:#8c8" data-i18n="dme">DME (distance oblique)</div>
            <div class="ligne"><input class="d-nm" type="number" min="0" step="0.5"> NM <input class="d-km" type="number" min="0" step="1"> km</div>
            <div class="petit sol" style="color:#8c8"></div>
          </div>
          <div class="ligne"><label><input class="morse" type="checkbox"> <span data-i18n="morse">Écouter l'indicatif (morse)</span></label></div>
          <div class="ligne"><label><input class="trait" type="checkbox" checked> <span data-i18n="vorTrace">Afficher la radiale ou la distance au sol</span></label></div>
        </div>`;
      conteneur.appendChild(boite);
      I18n.appliquer(boite);
      r.el = {
        boite,
        indic: boite.querySelector(".indic"),
        obs: boite.querySelector(".obs"),
        statut: boite.querySelector(".statut"),
        qdr: boite.querySelector(".qdr"), qdm: boite.querySelector(".qdm"),
        nm: boite.querySelector(".d-nm"), km: boite.querySelector(".d-km"), sol: boite.querySelector(".sol"),
        morse: boite.querySelector(".morse"), trait: boite.querySelector(".trait"),
      };
      r.vor = new Instruments.InstrumentVor(boite.querySelector(".instr"), {
        onObs: (v) => { r.obsDeg = Nav.norm360(v); rendre(); },
      });

      r.radialeSvg = document.createElementNS(NS, "line");
      r.routeSvg = document.createElementNS(NS, "line");
      r.routeSvg.setAttribute("stroke", r.couleur);
      r.routeSvg.setAttribute("stroke-width", "3");
      r.routeSvg.setAttribute("stroke-dasharray", "18 12");
      r.routeSvg.setAttribute("opacity", ".6");
      r.radialeSvg.setAttribute("stroke", r.couleur);
      r.radialeSvg.setAttribute("stroke-width", "6");
      surcouche.insertBefore(r.routeSvg, surcouche.firstChild);
      surcouche.insertBefore(r.radialeSvg, surcouche.firstChild);

      brancherFrequence(boite.querySelector(".frequence"), boite.querySelector(".reglages"), disponibles, r.frequence, "MHz", (v) => {
        r.frequence = v; rendre();
      });
      r.el.obs.addEventListener("input", () => {
        const v = parseFloat(r.el.obs.value);
        if (!isNaN(v)) { r.obsDeg = Nav.norm360(v); rendre(); }
      });
      const depuisDme = (valeurKm) => {
        const bal = balise(r);
        if (!bal || isNaN(valeurKm)) return;
        const sol = Nav.distanceSolDepuisObliqueKm(valeurKm, Nav.ftVersM(etat.altitudeFt), bal.altitudeM) / kmParPx;
        const rad = (Nav.radiale(bal, etat) * Math.PI) / 180;
        placer(bal.x + sol * Math.sin(rad), bal.y - sol * Math.cos(rad));
      };
      r.el.nm.addEventListener("input", () => depuisDme(Nav.nmVersKm(parseFloat(r.el.nm.value))));
      r.el.km.addEventListener("input", () => depuisDme(parseFloat(r.el.km.value)));
      r.el.morse.addEventListener("change", rendre);
      r.el.trait.addEventListener("change", rendre);
      etat.recepteurs.push(r);
    }
  }

  function balise(r) {
    return scenario.balises.find((b) => ["VOR", "VOR-DME", "DME"].includes(b.type) && Math.abs(b.frequence - r.frequence) < 0.005) || null;
  }

  function mesurerDme(bal, altitudeAvionM) {
    const altitudeBaliseM = bal.altitudeM ?? 0;
    const solKm = Nav.distanceSolKm(bal, etat, kmParPx);
    const enPortee = Nav.porteeNm(Nav.mVersFt(altitudeAvionM - altitudeBaliseM)) >= Nav.kmVersNm(solKm);
    return {
      enPortee,
      solKm,
      obliqueKm: Nav.distanceObliqueKm(solKm, altitudeAvionM, altitudeBaliseM),
    };
  }

  function arreterMorse() {
    (etat ? etat.recepteurs : []).forEach((r) => r.arretMorse && r.arretMorse());
    if (etat?.adf?.arretMorse) etat.adf.arretMorse();
  }

  // ---------- affichage ----------
  function majChamp(input, valeur) {
    if (document.activeElement !== input) input.value = valeur;
  }

  function brancherOrdreInstruments() {
    const conteneur = $("ensembles-instruments");
    const ensembles = [...conteneur.querySelectorAll(".ensemble")];
    let source = null;
    const deplacer = (element, cible) => {
      if (element === cible) return;
      const enfants = [...conteneur.children];
      conteneur.insertBefore(element, enfants.indexOf(element) < enfants.indexOf(cible) ? cible.nextElementSibling : cible);
      $("ordre-statut").textContent = t("order", { items: [...conteneur.children].filter((e) => !e.hidden).map((e) => t(e.dataset.groupe)).join(t("then")) });
    };
    ensembles.forEach((element) => {
      const poignee = element.querySelector(".poignee-ensemble");
      poignee.addEventListener("click", () => {
        const visibles = [...conteneur.children].filter((autre) => !autre.hidden);
        const cible = visibles[(visibles.indexOf(element) + 1) % visibles.length];
        if (!cible || cible === element) return;
        deplacer(element, cible);
        poignee.focus();
      });
      poignee.addEventListener("dragstart", (e) => {
        source = element;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", element.dataset.nom);
      });
      poignee.addEventListener("dragend", () => {
        source = null;
        ensembles.forEach((ensemble) => ensemble.classList.remove("cible-deplacement"));
      });
      element.addEventListener("dragover", (e) => {
        if (!source || source === element) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        element.classList.add("cible-deplacement");
      });
      element.addEventListener("dragleave", (e) => {
        if (!element.contains(e.relatedTarget)) element.classList.remove("cible-deplacement");
      });
      element.addEventListener("drop", (e) => {
        if (!source || source === element) return;
        e.preventDefault();
        element.classList.remove("cible-deplacement");
        deplacer(source, element);
      });
    });
  }

  function rendre() {
    const altM = Nav.ftVersM(etat.altitudeFt);
    elAvion.style.transform = `translate(${etat.x}px, ${etat.y}px) rotate(${etat.capDeg}deg)`;
    majChamp($("in-cap"), Math.round(etat.capDeg));
    majChamp($("in-alt-ft"), Math.round(etat.altitudeFt));
    majChamp($("in-alt-m"), Math.round(altM));
    $("in-alt-range").value = etat.altitudeFt;
    instHi.maj({ capDeg: etat.capDeg });
    instAlt.maj({ altitudeFt: etat.altitudeFt });

    etat.recepteurs.forEach((r) => {
      const bal = balise(r);
      const aVor = bal && (bal.type === "VOR" || bal.type === "VOR-DME");
      const aDme = bal && (bal.type === "DME" || bal.type === "VOR-DME");
      let ind = { flag: true, versus: null, deviationDeg: 0 };
      let oblique = null;
      let sol = null;
      let radiale = null;
      if (bal) {
        radiale = Nav.radiale(bal, etat);
        sol = Nav.distanceSolKm(bal, etat, kmParPx);
        const hauteurM = altM - bal.altitudeM;
        ind = Nav.indicationVor({ radialeDeg: radiale, obsDeg: r.obsDeg, frequenceOk: Boolean(aVor), distSolKm: sol, hauteurM });
        const enPortee = Nav.porteeNm(Nav.mVersFt(hauteurM)) >= Nav.kmVersNm(sol);
        if (enPortee && aDme) oblique = Nav.distanceObliqueKm(sol, altM, bal.altitudeM);
        else sol = null;
      }
      r.vor.maj({ obsDeg: r.obsDeg, indication: ind });
      const e = r.el;
      majChamp(e.obs, Math.round(r.obsDeg));
      const enPortee = bal && Nav.porteeNm(Nav.mVersFt(altM - bal.altitudeM)) >= Nav.kmVersNm(Nav.distanceSolKm(bal, etat, kmParPx));
      e.indic.textContent = enPortee ? bal.indicatif : "";
      const pad = (v) => String(Math.round(v) % 360).padStart(3, "0");
      e.qdr.textContent = !aVor || !enPortee || ind.flag ? "---" : pad(radiale);
      e.qdm.textContent = !aVor || !enPortee || ind.flag ? "---" : pad(Nav.norm360(radiale + 180));
      e.nm.disabled = e.km.disabled = oblique === null;
      majChamp(e.nm, oblique === null ? "" : arrondi(Nav.kmVersNm(oblique), 1));
      majChamp(e.km, oblique === null ? "" : arrondi(oblique, 1));
      e.nm.placeholder = e.km.placeholder = "---";
      e.sol.textContent = sol === null ? "" : t("groundDistance", { nm: arrondi(Nav.kmVersNm(sol), 1), km: arrondi(sol, 1) });
      e.statut.textContent = !bal
        ? t("noVor")
        : !enPortee
          ? t("outOfRange")
          : !aVor
            ? t("dmeOnly")
          : ind.flag
            ? t("cone")
            : t("radial", { deg: Math.round(radiale), direction: t(ind.versus === "TO" ? "to" : "from") });

      // tracés sur la carte
      const afficherVor = aVor && enPortee && !ind.flag && e.trait.checked;
      const afficherDme = aDme && !aVor && enPortee && e.trait.checked;
      r.radialeSvg.setAttribute("visibility", afficherVor || afficherDme ? "visible" : "hidden");
      r.radialeSvg.setAttribute("stroke-dasharray", afficherDme ? "18 12" : "none");
      r.routeSvg.setAttribute("visibility", afficherVor ? "visible" : "hidden");
      if (bal) {
        r.radialeSvg.setAttribute("x1", bal.x); r.radialeSvg.setAttribute("y1", bal.y);
        r.radialeSvg.setAttribute("x2", etat.x); r.radialeSvg.setAttribute("y2", etat.y);
        const a = (r.obsDeg * Math.PI) / 180, L = 3000;
        r.routeSvg.setAttribute("x1", bal.x - L * Math.sin(a)); r.routeSvg.setAttribute("y1", bal.y + L * Math.cos(a));
        r.routeSvg.setAttribute("x2", bal.x + L * Math.sin(a)); r.routeSvg.setAttribute("y2", bal.y - L * Math.cos(a));
      }

      // morse
      const veut = bal && enPortee && e.morse.checked ? bal.indicatif : null;
      if (veut !== r.morseIndicatif) {
        if (r.arretMorse) r.arretMorse();
        r.arretMorse = veut ? Morse.jouerEnBoucle(veut) : null;
        r.morseIndicatif = veut;
      }
    });

    const a = etat.adf;
    if (a) {
      const bal = scenario.balises.find((b) => estNdb(b) && b.frequence === a.frequence);
      const aDme = bal?.type === "NDB-DME";
      const dme = aDme ? mesurerDme(bal, altM) : null;
      const gisement = bal && (bal.x !== etat.x || bal.y !== etat.y) ? Nav.gisement(bal, etat) : null;
      a.instrument.maj({ mode: a.mode, roseDeg: a.roseDeg, capDeg: etat.capDeg, gisementDeg: gisement });
      a.el.indic.textContent = bal ? bal.indicatif : "";
      a.el.dme.hidden = !aDme;
      a.el.dmeNm.disabled = a.el.dmeKm.disabled = !dme?.enPortee;
      majChamp(a.el.dmeNm, dme?.enPortee ? arrondi(Nav.kmVersNm(dme.obliqueKm), 1) : "");
      majChamp(a.el.dmeKm, dme?.enPortee ? arrondi(dme.obliqueKm, 1) : "");
      a.el.dmeNm.placeholder = a.el.dmeKm.placeholder = "---";
      a.el.dmeSol.textContent = dme?.enPortee
        ? t("groundDistance", { nm: arrondi(Nav.kmVersNm(dme.solKm), 1), km: arrondi(dme.solKm, 1) })
        : "";
      a.el.statut.textContent = !bal ? t("noAdf") :
        gisement === null ? t("overhead") : t("bearing", { deg: Math.round(gisement) % 360 });
      a.el.reglage.hidden = a.mode !== "mobile";
      majChamp(a.el.rose, Math.round(a.roseDeg));
      const liaison = a.trace.querySelector(".liaison");
      const axe = a.trace.querySelector(".axe");
      const arc = a.trace.querySelector(".arc");
      const angle = a.trace.querySelector(".angle");
      const montrerAngle = gisement !== null && a.el.gisement.checked;
      liaison.setAttribute("visibility", bal && (a.el.trait.checked || montrerAngle) ? "visible" : "hidden");
      [axe, arc, angle].forEach((el) => el.setAttribute("visibility", montrerAngle ? "visible" : "hidden"));
      if (bal) {
        liaison.setAttribute("x1", etat.x); liaison.setAttribute("y1", etat.y);
        liaison.setAttribute("x2", bal.x); liaison.setAttribute("y2", bal.y);
      }
      if (montrerAngle) {
        const rayon = 100;
        const point = (deg, r) => ({ x: etat.x + r * Math.sin(deg * Math.PI / 180), y: etat.y - r * Math.cos(deg * Math.PI / 180) });
        const debut = point(etat.capDeg, rayon);
        const fin = point(etat.capDeg + gisement, rayon);
        const etiquette = point(etat.capDeg + gisement / 2, rayon + 30);
        axe.setAttribute("x1", etat.x); axe.setAttribute("y1", etat.y);
        axe.setAttribute("x2", debut.x); axe.setAttribute("y2", debut.y);
        arc.setAttribute("d", `M ${debut.x} ${debut.y} A ${rayon} ${rayon} 0 ${gisement > 180 ? 1 : 0} 1 ${fin.x} ${fin.y}`);
        angle.setAttribute("x", Math.max(4, Math.min(etiquette.x, scenario.carte.largeurPx - 80)));
        angle.setAttribute("y", Math.max(26, Math.min(etiquette.y, scenario.carte.hauteurPx - 6)));
        angle.textContent = `${Math.round(gisement) % 360}°`;
      }
      const veut = bal && a.el.morse.checked ? bal.indicatif : null;
      if (veut !== a.morseIndicatif) {
        if (a.arretMorse) a.arretMorse();
        a.arretMorse = veut ? Morse.jouerEnBoucle(veut) : null;
        a.morseIndicatif = veut;
      }
    }
  }

  function traduire() {
    document.documentElement.lang = I18n.langue();
    document.title = `${t("title")} — Cours BIA`;
    I18n.appliquer();
    [...$("scenario").options].forEach((option, i) => {
      const sc = window.VOR_SCENARIOS[i];
      option.textContent = I18n.langue() === "en" ? (sc.nomEn || sc.nom) : sc.nom;
    });
    document.querySelectorAll(".frequence select[data-unite]").forEach((el) => {
      el.setAttribute("aria-label", t("frequencyAria", { unit: el.dataset.unite }));
    });
    document.querySelectorAll("input[data-unite]").forEach((el) => {
      el.setAttribute("aria-label", t("otherFrequencyAria", { unit: el.dataset.unite }));
    });
    document.querySelectorAll(".cible-obs").forEach((el) => { el.title = t("obsHint"); });
    document.querySelectorAll(".cible-adf").forEach((el) => { el.title = t("roseHint"); });
    elAvion.querySelector("img").alt = t("plane");
    elAvion.querySelector(".poignee").title = t("turnPlane");
    $("masquer-carte").textContent = t(carteMasquee ? "showMap" : "hideMap");
    $("vol").textContent = t(animation === null ? "fly" : "pause");
    $("vol-statut").textContent = t(statutVol);
    if ($("ordre-statut").textContent) {
      const groupes = [...$("ensembles-instruments").children].filter((el) => !el.hidden).map((el) => t(el.dataset.groupe));
      $("ordre-statut").textContent = t("order", { items: groupes.join(t("then")) });
    }
    rendre();
    ajuster();
  }

  // ---------- initialisation ----------
  function init() {
    $("langue").value = I18n.langue();
    instHi = new Instruments.InstrumentHi($("inst-hi"));
    instAlt = new Instruments.InstrumentAlt($("inst-alt"));
    brancherOrdreInstruments();

    const select = $("scenario");
    window.VOR_SCENARIOS.forEach((s, i) => select.add(new Option(s.nom, i)));
    select.addEventListener("change", () => { charger(window.VOR_SCENARIOS[select.value]); traduire(); });

    $("in-cap").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) definirCap(v); });
    $("cap-moins").addEventListener("click", () => definirCap(etat.capDeg - 10));
    $("cap-plus").addEventListener("click", () => definirCap(etat.capDeg + 10));
    $("in-vitesse").addEventListener("input", majVitesse);
    $("vol").addEventListener("click", () => {
      if (animation !== null) {
        pauseVol();
      } else if (!vitesseValide()) {
        pauseVol("invalidSpeed");
        $("in-vitesse").reportValidity();
      } else {
        $("vol").textContent = t("pause");
        $("vol").setAttribute("aria-pressed", "true");
        statutVol = "flying";
        $("vol-statut").textContent = t(statutVol);
        dernierInstant = null;
        animation = requestAnimationFrame(avancer);
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && animation !== null) pauseVol("tabHidden");
    });
    $("in-alt-ft").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) definirAltitudeFt(v); });
    $("in-alt-m").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) definirAltitudeFt(Nav.mVersFt(v)); });
    $("in-alt-ft").addEventListener("change", (e) => { e.target.value = Math.round(etat.altitudeFt); });
    $("in-alt-m").addEventListener("change", (e) => { e.target.value = Math.round(Nav.ftVersM(etat.altitudeFt)); });
    $("in-alt-range").addEventListener("input", (e) => definirAltitudeFt(parseFloat(e.target.value)));
    $("zoom-moins").addEventListener("click", () => changerZoom(zoom - 0.1));
    $("zoom-plus").addEventListener("click", () => changerZoom(zoom + 0.1));
    $("zoom-reset").addEventListener("click", () => changerZoom(1));
    $("masquer-carte").addEventListener("click", (e) => {
      const fond = elCarte.querySelector(".fond");
      carteMasquee = !carteMasquee;
      fond.style.visibility = carteMasquee ? "hidden" : "visible";
      e.currentTarget.textContent = t(carteMasquee ? "showMap" : "hideMap");
      e.currentTarget.setAttribute("aria-pressed", String(carteMasquee));
    });
    window.addEventListener("resize", () => scenario && ajuster());

    charger(window.VOR_SCENARIOS[0]);
    traduire();
    $("langue").addEventListener("change", (e) => {
      I18n.definir(e.target.value);
      traduire();
    });
  }
  init();
})();
