(function () {
  const { Nav, IlsNav, Instruments, ILS_APPROCHES } = window;
  const $ = (id) => document.getElementById(id);
  if (!ILS_APPROCHES?.length) {
    $("calibration-manquante").hidden = false;
    document.querySelectorAll("main input, main select, main button, #approche").forEach((el) => { el.disabled = true; });
    return;
  }
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const arrondi = (v, n = 0) => Math.round(v * 10 ** n) / 10 ** n;
  const select = $("approche");
  let approche, etat, animation = null, dernierInstant = null;
  let zoom = 1, echelle = 1, carteMasquee = false, obsDeg = 0;
  const instruments = {
    ils: new Instruments.InstrumentIls($("inst-ils")),
    vsi: new Instruments.InstrumentVsi($("inst-vsi")),
    asi: new Instruments.InstrumentAsi($("inst-asi")),
    hi: new Instruments.InstrumentHi($("inst-hi")),
    alt: new Instruments.InstrumentAlt($("inst-alt")),
  };
  instruments.vor = new Instruments.InstrumentVor($("inst-vor"), {
    onObs: (valeur) => { obsDeg = Nav.norm360(valeur); rendre(); },
  });

  function coordonnees() {
    return IlsNav.coordonnees((etat.x - approche.carte.seuilX) / approche.carte.pxParNm,
      (approche.carte.seuilY - etat.y) / approche.carte.pxParNm, approche.capDeg);
  }
  function positionCarte(distanceNm, lateralNm) {
    const p = IlsNav.position(distanceNm, lateralNm, approche.capDeg);
    return {
      x: approche.carte.seuilX + p.estNm * approche.carte.pxParNm,
      y: approche.carte.seuilY - p.nordNm * approche.carte.pxParNm,
    };
  }
  function pause(message = "En pause") {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
    dernierInstant = null;
    $("vol").textContent = "▶ Avancer";
    $("vol").setAttribute("aria-pressed", "false");
    $("etat-vol").textContent = message;
  }
  function champ(id, valeur) {
    if (document.activeElement !== $(id)) $(id).value = valeur;
  }
  function rendre() {
    const c = coordonnees();
    $("avion").style.transform = `translate(${etat.x}px, ${etat.y}px) rotate(${etat.capDeg}deg)`;
    const profil = approche.profil;
    const pointProfil = IlsNav.positionProfil(c.distanceNm, etat.altitudeFt, profil);
    $("avion-profil").style.top = `${100 * pointProfil.y / profil.hauteur}%`;
    $("avion-profil").style.left = `${100 * pointProfil.x / profil.largeur}%`;
    const indication = IlsNav.indication({
      ...c, altitudeFt: etat.altitudeFt, altitudeSeuilFt: approche.altitudeSeuilFt,
      hauteurSeuilFt: approche.hauteurSeuilFt, penteDeg: approche.penteDeg,
    });
    instruments.ils.maj(indication);
    instruments.vsi.maj({ tauxFtMin: -etat.taux });
    instruments.asi.maj({ vitesseKt: etat.vitesse });
    instruments.hi.maj({ capDeg: etat.capDeg });
    instruments.alt.maj({ altitudeFt: etat.altitudeFt });
    if (approche.vorDme) {
      const bal = approche.vorDme, carte = approche.carte;
      const position = { x: carte.seuilX + bal.estNm * carte.pxParNm,
        y: carte.seuilY - bal.nordNm * carte.pxParNm };
      const sol = Nav.distanceSolKm(position, etat, Nav.KM_PAR_NM / carte.pxParNm);
      const hauteurM = Nav.ftVersM(etat.altitudeFt - bal.altitudeFt);
      const porteeMaxNm = Nav.porteeNm(etat.altitudeFt - approche.altitudeSeuilFt)
        + Nav.porteeNm(bal.altitudeFt - approche.altitudeSeuilFt);
      const indicationVor = Nav.indicationVor({
        radialeDeg: Nav.radiale(position, etat), obsDeg, frequenceOk: true, distSolKm: sol, hauteurM, porteeMaxNm,
      });
      instruments.vor.maj({ obsDeg, indication: indicationVor });
      const enPortee = porteeMaxNm >= Nav.kmVersNm(sol);
      $("vor-dme").textContent = enPortee
        ? Nav.kmVersNm(Nav.distanceObliqueKm(sol, Nav.ftVersM(etat.altitudeFt), Nav.ftVersM(bal.altitudeFt))).toFixed(1)
        : "---";
      champ("vor-obs", Math.round(obsDeg) % 360);
    }
    champ("vitesse", arrondi(etat.vitesse, 1));
    champ("cap", arrondi(etat.capDeg, 1));
    champ("altitude", arrondi(etat.altitudeFt));
    champ("pente", arrondi(etat.pente, 2));
    champ("taux", arrondi(etat.taux));
  }
  function agrandir(centre) {
    const carte = approche.carte;
    const zone = $("zone-carte");
    centre ??= {
      x: (zone.scrollLeft + zone.clientWidth / 2) / echelle,
      y: (zone.scrollTop + zone.clientHeight / 2) / echelle,
    };
    const base = Math.min(zone.clientWidth / carte.largeur, zone.clientHeight / carte.hauteur);
    echelle = base * zoom;
    $("carte").style.width = `${carte.largeur}px`;
    $("carte").style.height = `${carte.hauteur}px`;
    $("carte").style.transform = `scale(${echelle})`;
    $("carte-etendue").style.width = `${carte.largeur * echelle}px`;
    $("carte-etendue").style.height = `${carte.hauteur * echelle}px`;
    zone.scrollLeft = centre.x * echelle - zone.clientWidth / 2;
    zone.scrollTop = centre.y * echelle - zone.clientHeight / 2;
    $("zoom-valeur").textContent = `${Math.round(zoom * 100)} %`;
    $("zoom-moins").disabled = zoom <= 1;
    $("zoom-plus").disabled = zoom >= 4;
  }
  function charger(sc) {
    pause();
    approche = sc;
    const carte = sc.carte, overlay = sc.surimpression;
    $("ensemble-vor").hidden = !sc.vorDme;
    if (sc.vorDme) {
      obsDeg = Nav.norm360(sc.vorDme.obsDeg ?? sc.capDeg);
      $("vor-identite").textContent = `VOR ${sc.vorDme.indicatif} ${sc.vorDme.frequence.toFixed(2)} MHz`;
    }
    etat = { ...positionCarte(sc.depart.distanceNm, 0), altitudeFt: IlsNav.altitudeIdeale(
      sc.depart.distanceNm, sc.altitudeSeuilFt, sc.hauteurSeuilFt, sc.penteDeg),
      capDeg: sc.capDeg, vitesse: sc.depart.vitesseKt, pente: sc.penteDeg,
      taux: IlsNav.tauxDescente(sc.depart.vitesseKt, sc.penteDeg) };
    $("fond-carte").src = carte.image;
    $("carte-approche").src = `img/${sc.image}-${$("surimpression").value}.svg`;
    Object.assign($("carte-approche").style, {
      left: "0", top: "0", width: `${overlay.largeur}px`, height: `${overlay.hauteur}px`,
      transform: `matrix(${overlay.a}, ${overlay.b}, ${-overlay.b}, ${overlay.a}, ${overlay.x}, ${overlay.y})`,
    });
    $("profil-image").src = `img/${sc.image}-plan.svg`;
    zoom = carte.zoomInitial ?? 1;
    if (!Number.isFinite(zoom) || zoom < 1 || zoom > 4) {
      throw new RangeError("Le zoom initial de la carte doit être compris entre 1 et 4.");
    }
    agrandir({ x: (etat.x + carte.seuilX) / 2, y: (etat.y + carte.seuilY) / 2 });
    rendre();
  }
  function avancer(instant) {
    if (dernierInstant !== null) {
      const secondes = (instant - dernierInstant) / 1000 * Number($("facteur").value);
      const distance = etat.vitesse * secondes / 3600;
      etat.x += distance * approche.carte.pxParNm * Math.sin(etat.capDeg * Math.PI / 180);
      etat.y -= distance * approche.carte.pxParNm * Math.cos(etat.capDeg * Math.PI / 180);
      etat.altitudeFt -= etat.taux * secondes / 60;
      if (etat.altitudeFt <= approche.altitudeSeuilFt || etat.x < 0 || etat.y < 0 ||
          etat.x > approche.carte.largeur || etat.y > approche.carte.hauteur) {
        etat.altitudeFt = Math.max(approche.altitudeSeuilFt, etat.altitudeFt);
        etat.x = borne(etat.x, 0, approche.carte.largeur);
        etat.y = borne(etat.y, 0, approche.carte.hauteur);
        rendre();
        pause("Fin de simulation : limite atteinte");
        return;
      }
      rendre();
    }
    dernierInstant = instant;
    animation = requestAnimationFrame(avancer);
  }
  function glisser(element, convertir) {
    let active = false;
    element.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      pause();
      active = true;
      element.setPointerCapture(e.pointerId);
    });
    element.addEventListener("pointermove", (e) => {
      if (!active) return;
      convertir(e);
      rendre();
    });
    for (const nom of ["pointerup", "pointercancel", "lostpointercapture"]) {
      element.addEventListener(nom, () => { active = false; });
    }
  }
  glisser($("avion").querySelector("img"), (e) => {
    const r = $("carte").getBoundingClientRect();
    etat.x = borne((e.clientX - r.left) / echelle, 0, approche.carte.largeur);
    etat.y = borne((e.clientY - r.top) / echelle, 0, approche.carte.hauteur);
  });
  glisser($("avion-profil"), (e) => {
    const r = $("profil").getBoundingClientRect(), p = approche.profil;
    const x = (e.clientX - r.left) / r.width * p.largeur;
    const y = (e.clientY - r.top) / r.height * p.hauteur;
    const point = IlsNav.depuisProfil({ x, y }, p);
    const pos = positionCarte(point.distanceNm, coordonnees().lateralNm);
    etat.x = borne(pos.x, 0, approche.carte.largeur);
    etat.y = borne(pos.y, 0, approche.carte.hauteur);
    etat.altitudeFt = borne(point.altitudeFt, 0, 30000);
  });

  for (const sc of ILS_APPROCHES) select.add(new Option(sc.nom, sc.id));
  select.addEventListener("change", () => charger(ILS_APPROCHES.find((s) => s.id === select.value)));
  $("surimpression").addEventListener("change", () => {
    $("carte-approche").src = `img/${approche.image}-${$("surimpression").value}.svg`;
  });
  $("masquer-carte").addEventListener("click", (e) => {
    carteMasquee = !carteMasquee;
    $("fond-carte").style.visibility = carteMasquee ? "hidden" : "visible";
    e.currentTarget.textContent = carteMasquee ? "Afficher la carte" : "Masquer la carte";
    e.currentTarget.setAttribute("aria-pressed", String(carteMasquee));
  });
  for (const [id, delta] of [["zoom-moins", -0.5], ["zoom-plus", 0.5], ["zoom-reset", 0]]) {
    $(id).addEventListener("click", () => { zoom = delta ? borne(zoom + delta, 1, 4) : 1; agrandir(); });
  }
  window.addEventListener("resize", () => agrandir());
  $("vor-obs").addEventListener("input", (e) => {
    if (e.target.validity.valid && Number.isFinite(e.target.valueAsNumber)) {
      obsDeg = Nav.norm360(e.target.valueAsNumber);
      rendre();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden && animation !== null) pause("Onglet masqué : vol en pause"); });
  for (const [id, key] of [["vitesse", "vitesse"], ["cap", "capDeg"], ["altitude", "altitudeFt"], ["pente", "pente"], ["taux", "taux"]]) {
    $(id).addEventListener("input", (e) => {
      if (!e.target.validity.valid || !Number.isFinite(e.target.valueAsNumber)) {
        if (animation !== null) pause("Corriger la valeur saisie");
        return;
      }
      etat[key] = e.target.valueAsNumber;
      if (id === "cap") etat.capDeg = Nav.norm360(etat.capDeg);
      if (id === "pente" || (id === "vitesse" && $("lier").checked)) {
        etat.taux = IlsNav.tauxDescente(etat.vitesse, etat.pente);
      } else if (id === "taux" || id === "vitesse") {
        etat.pente = IlsNav.penteDescente(etat.vitesse, etat.taux);
      }
      rendre();
    });
  }
  $("facteur").addEventListener("input", (e) => {
    if (!e.target.validity.valid && animation !== null) pause("Corriger le facteur de simulation");
  });
  $("vol").addEventListener("click", () => {
    if (animation !== null) return pause();
    if (!["vitesse", "cap", "altitude", "pente", "taux", "facteur"].every((id) => $(id).reportValidity())) return;
    $("vol").textContent = "⏸ Pause";
    $("vol").setAttribute("aria-pressed", "true");
    $("etat-vol").textContent = "Vol sans vent";
    animation = requestAnimationFrame(avancer);
  });
  charger(ILS_APPROCHES[0]);
})();
