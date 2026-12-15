(function () {
  const { Nav, Instruments, Morse } = window;
  const COULEUR_VOR = "#d6249f";
  const $ = (id) => document.getElementById(id);
  const arrondi = (v, n = 1) => (Math.round(v * 10 ** n) / 10 ** n).toString();

  let scenario, kmParPx;
  let etat; // { x, y, capDeg, altitudeFt, recepteurs: [...] }
  let elCarte, surcouche, elAvion, instHi, instAlt;
  let animation = null, dernierInstant = null;
  let zoom = 1, echelleBase = 1;

  // ---------- mise en place d'un scénario ----------
  function charger(sc) {
    pauseVol();
    arreterMorse();
    scenario = sc;
    kmParPx = sc.carte.largeurKm / sc.carte.largeurPx;
    etat = { x: sc.depart.x, y: sc.depart.y, capDeg: sc.depart.capDeg, altitudeFt: sc.depart.altitudeFt, recepteurs: [] };
    construireCarte();
    construireRecepteurs();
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
    elCarte.appendChild(fond);

    const NS = "http://www.w3.org/2000/svg";
    surcouche = document.createElementNS(NS, "svg");
    surcouche.setAttribute("class", "surcouche");
    surcouche.setAttribute("viewBox", `0 0 ${carte.largeurPx} ${carte.hauteurPx}`);
    elCarte.appendChild(surcouche);
    balises.forEach((b) => {
      const g = document.createElementNS(NS, "g");
      g.innerHTML = `<circle cx="${b.x}" cy="${b.y}" r="16" fill="none" stroke="#000" stroke-width="3"/>
        <text x="${b.x + 22}" y="${b.y - 18}" font-size="30" font-weight="bold" stroke="#fff" stroke-width="6" paint-order="stroke">${b.indicatif}</text>`;
      surcouche.appendChild(g);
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
    etat.altitudeFt = Math.max(0, ft);
    rendre();
  }

  function pauseVol(message = "En pause. Vol sans vent, en temps réel.") {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
    dernierInstant = null;
    $("vol").textContent = "▶ Avancer";
    $("vol").setAttribute("aria-pressed", "false");
    $("vol-statut").textContent = message;
  }

  function avancer(instant) {
    if (dernierInstant !== null) {
      const position = Nav.avancer(etat, Number($("in-vitesse").value), (instant - dernierInstant) / 1000, kmParPx, scenario.carte);
      placer(position.x, position.y);
      if (position.limite) {
        pauseVol("Limite de la carte atteinte : vol en pause.");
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
    if (!valide && animation !== null) pauseVol("Saisir une vitesse sol valide supérieure ou égale à 1 kt.");
  }

  // La vue entière tient dans la largeur et, si possible, dans la hauteur de l'écran.
  function ajuster() {
    const zone = $("zone-carte");
    const ancienK = echelleBase * zoom;
    const centreX = (zone.scrollLeft + zone.clientWidth / 2) / ancienK;
    const centreY = (zone.scrollTop + zone.clientHeight / 2) / ancienK;
    const hauteurDisponible = Math.max(180, window.innerHeight - zone.getBoundingClientRect().top
      - $("avion-controles").offsetHeight - 38);
    const bord = 2 * zone.clientTop;
    const largeurDisponible = $("cadre-carte").clientWidth - bord;
    echelleBase = Math.min(largeurDisponible / scenario.carte.largeurPx, hauteurDisponible / scenario.carte.hauteurPx);
    zone.style.width = `${scenario.carte.largeurPx * echelleBase + bord}px`;
    zone.style.height = `${scenario.carte.hauteurPx * echelleBase + bord}px`;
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

  // ---------- récepteur VOR/DME, accordable sur les balises du scénario ----------
  function construireRecepteurs() {
    const conteneur = $("recepteurs");
    conteneur.innerHTML = "";
    {
      const b = scenario.balises[0];
      const r = {
        couleur: COULEUR_VOR,
        frequence: scenario.frequenceParDefaut ?? b.frequence,
        obsDeg: 0,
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
          <div class="ligne"><label>Fréquence <input class="f" type="number" min="108" max="117.95" step="0.05"> MHz</label></div>
          <div class="ligne"><label>OBS <input class="obs" type="number" min="0" max="360" step="1"> °</label></div>
          <div class="ligne petit statut"></div>
          <div class="ligne qd" title="QDR : route magnétique de la balise vers l'avion (radiale). QDM : route magnétique de l'avion vers la balise (QDR ± 180°)."><span>QDR <b class="qdr">---</b>°</span><span>QDM <b class="qdm">---</b>°</span></div>
          <div class="dme">
            <div class="petit" style="color:#8c8">DME (distance oblique)</div>
            <div class="ligne"><input class="d-nm" type="number" min="0" step="0.5"> NM <input class="d-km" type="number" min="0" step="1"> km</div>
            <div class="petit sol" style="color:#8c8"></div>
          </div>
          <div class="ligne"><label><input class="morse" type="checkbox"> Écouter l'indicatif (morse)</label></div>
          <div class="ligne"><label><input class="trait" type="checkbox" checked> Afficher la radiale sur la carte</label></div>
        </div>`;
      conteneur.appendChild(boite);
      r.el = {
        boite,
        indic: boite.querySelector(".indic"),
        f: boite.querySelector(".f"), obs: boite.querySelector(".obs"),
        statut: boite.querySelector(".statut"),
        qdr: boite.querySelector(".qdr"), qdm: boite.querySelector(".qdm"),
        nm: boite.querySelector(".d-nm"), km: boite.querySelector(".d-km"), sol: boite.querySelector(".sol"),
        morse: boite.querySelector(".morse"), trait: boite.querySelector(".trait"),
      };
      r.vor = new Instruments.InstrumentVor(boite.querySelector(".instr"), {
        onObs: (v) => { r.obsDeg = Nav.norm360(v); rendre(); },
      });

      const NS = "http://www.w3.org/2000/svg";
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

      r.el.f.value = r.frequence.toFixed(2);
      r.el.f.addEventListener("input", () => {
        const v = parseFloat(r.el.f.value);
        if (!isNaN(v)) { r.frequence = v; rendre(); }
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
    return scenario.balises.find((b) => Math.abs(b.frequence - r.frequence) < 0.005) || null;
  }

  function arreterMorse() {
    (etat ? etat.recepteurs : []).forEach((r) => r.arretMorse && r.arretMorse());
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
      if (element.nextElementSibling === cible) conteneur.insertBefore(cible, element);
      else conteneur.insertBefore(element, cible);
      $("ordre-statut").textContent = `Ordre : ${[...conteneur.children].map((e) => e.dataset.nom).join(", puis ")}.`;
    };
    ensembles.forEach((element) => {
      const poignee = element.querySelector(".poignee-ensemble");
      poignee.addEventListener("click", () => {
        deplacer(element, ensembles.find((autre) => autre !== element));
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
    $("in-alt-range").value = Math.min(etat.altitudeFt, 12000);
    instHi.maj({ capDeg: etat.capDeg });
    instAlt.maj({ altitudeFt: etat.altitudeFt });

    etat.recepteurs.forEach((r) => {
      const bal = balise(r);
      let ind = { flag: true, versus: null, deviationDeg: 0 };
      let oblique = null;
      let sol = null;
      let radiale = null;
      if (bal) {
        radiale = Nav.radiale(bal, etat);
        sol = Nav.distanceSolKm(bal, etat, kmParPx);
        const hauteurM = altM - bal.altitudeM;
        ind = Nav.indicationVor({ radialeDeg: radiale, obsDeg: r.obsDeg, frequenceOk: true, distSolKm: sol, hauteurM });
        const enPortee = Nav.porteeNm(Nav.mVersFt(hauteurM)) >= Nav.kmVersNm(sol);
        if (enPortee) oblique = Nav.distanceObliqueKm(sol, altM, bal.altitudeM);
        else sol = null;
      }
      r.vor.maj({ obsDeg: r.obsDeg, indication: ind });
      const e = r.el;
      majChamp(e.obs, Math.round(r.obsDeg));
      e.indic.textContent = bal && oblique !== null ? bal.indicatif : "";
      const pad = (v) => String(Math.round(v) % 360).padStart(3, "0");
      e.qdr.textContent = oblique === null ? "---" : pad(radiale);
      e.qdm.textContent = oblique === null ? "---" : pad(Nav.norm360(radiale + 180));
      e.nm.disabled = e.km.disabled = oblique === null;
      majChamp(e.nm, oblique === null ? "" : arrondi(Nav.kmVersNm(oblique), 1));
      majChamp(e.km, oblique === null ? "" : arrondi(oblique, 1));
      e.nm.placeholder = e.km.placeholder = "---";
      e.sol.textContent = sol === null ? "" : `Distance au sol : ${arrondi(Nav.kmVersNm(sol), 1)} NM = ${arrondi(sol, 1)} km`;
      e.statut.textContent = !bal
        ? "Aucune balise reçue sur cette fréquence : flag."
        : oblique === null
          ? "Balise hors de portée : flag."
          : ind.flag
            ? "Balise reçue mais indication inutilisable (flag) : cône de silence ou perpendiculaire à la radiale."
            : `Radiale actuelle : ${Math.round(radiale)}° — ${ind.versus === "TO" ? "vers (TO)" : "depuis (FROM)"} la balise.`;

      // tracés sur la carte
      const afficher = bal && oblique !== null && e.trait.checked;
      [r.radialeSvg, r.routeSvg].forEach((l) => l.setAttribute("visibility", afficher ? "visible" : "hidden"));
      if (bal) {
        r.radialeSvg.setAttribute("x1", bal.x); r.radialeSvg.setAttribute("y1", bal.y);
        r.radialeSvg.setAttribute("x2", etat.x); r.radialeSvg.setAttribute("y2", etat.y);
        const a = (r.obsDeg * Math.PI) / 180, L = 3000;
        r.routeSvg.setAttribute("x1", bal.x - L * Math.sin(a)); r.routeSvg.setAttribute("y1", bal.y + L * Math.cos(a));
        r.routeSvg.setAttribute("x2", bal.x + L * Math.sin(a)); r.routeSvg.setAttribute("y2", bal.y - L * Math.cos(a));
      }

      // morse
      const veut = bal && oblique !== null && e.morse.checked ? bal.indicatif : null;
      if (veut !== r.morseIndicatif) {
        if (r.arretMorse) r.arretMorse();
        r.arretMorse = veut ? Morse.jouerEnBoucle(veut) : null;
        r.morseIndicatif = veut;
      }
    });
  }

  // ---------- initialisation ----------
  function init() {
    instHi = new Instruments.InstrumentHi($("inst-hi"));
    instAlt = new Instruments.InstrumentAlt($("inst-alt"));
    brancherOrdreInstruments();

    const select = $("scenario");
    window.VOR_SCENARIOS.forEach((s, i) => select.add(new Option(s.nom, i)));
    select.addEventListener("change", () => charger(window.VOR_SCENARIOS[select.value]));

    $("in-cap").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) definirCap(v); });
    $("cap-moins").addEventListener("click", () => definirCap(etat.capDeg - 10));
    $("cap-plus").addEventListener("click", () => definirCap(etat.capDeg + 10));
    $("in-vitesse").addEventListener("input", majVitesse);
    $("vol").addEventListener("click", () => {
      if (animation !== null) {
        pauseVol();
      } else if (!vitesseValide()) {
        pauseVol("Saisir une vitesse sol valide supérieure ou égale à 1 kt.");
        $("in-vitesse").reportValidity();
      } else {
        $("vol").textContent = "⏸ Pause";
        $("vol").setAttribute("aria-pressed", "true");
        $("vol-statut").textContent = "Vol sans vent, en temps réel. Le déplacement manuel met le vol en pause.";
        dernierInstant = null;
        animation = requestAnimationFrame(avancer);
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && animation !== null) pauseVol("Onglet masqué : vol en pause.");
    });
    $("in-alt-ft").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) definirAltitudeFt(v); });
    $("in-alt-m").addEventListener("input", (e) => { const v = parseFloat(e.target.value); if (!isNaN(v)) definirAltitudeFt(Nav.mVersFt(v)); });
    $("in-alt-range").addEventListener("input", (e) => definirAltitudeFt(parseFloat(e.target.value)));
    $("zoom-moins").addEventListener("click", () => changerZoom(zoom - 0.1));
    $("zoom-plus").addEventListener("click", () => changerZoom(zoom + 0.1));
    $("zoom-reset").addEventListener("click", () => changerZoom(1));
    window.addEventListener("resize", () => scenario && ajuster());

    charger(window.VOR_SCENARIOS[0]);
  }
  init();
})();
