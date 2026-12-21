(function () {
  const { Nav, IlsNav, Instruments, ILS_APPROCHES, Morse, IlsI18n } = window;
  const $ = (id) => document.getElementById(id);
  const t = (key, params) => IlsI18n.t(key, params);
  const langue = $("langue");
  function traduirePage() {
    IlsI18n.definir(langue.value);
    document.documentElement.lang = IlsI18n.langue();
    IlsI18n.appliquer();
  }
  langue.value = /^fr(?:-|$)/i.test(window.navigator.language) ? "fr" : "en";
  traduirePage();
  langue.addEventListener("change", () => {
    traduirePage();
    if (ILS_APPROCHES?.length) actualiserLangue();
  });
  if (!ILS_APPROCHES?.length) {
    $("calibration-manquante").hidden = false;
    document.querySelectorAll("main input, main select, main button, #approche").forEach((el) => { el.disabled = true; });
    return;
  }
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const arrondi = (v, n = 0) => Math.round(v * 10 ** n) / 10 ** n;
  const capCarte = (cap) => cap + (approche.declinaisonDeg ?? 0);
  const select = $("approche");
  let approche, etat, animation = null, dernierInstant = null;
  let zoom = 1, echelle = 1, carteMasquee = false, obsDeg = 0, decalageProfilFt = 0;
  let statutVol = "paused", erreurAudio = null;
  function afficherStatut(key) {
    statutVol = key;
    $("etat-vol").textContent = t(key);
  }
  function afficherErreurAudio(key, params) {
    erreurAudio = key ? { key, params } : null;
    $("erreur-audio").textContent = key ? t(key, params) : "";
  }
  let lecteurMarkers = null;
  const sons = { ils: { actif: false, arret: null, indicatif: null, dme: false },
    vor: { actif: false, arret: null, indicatif: null, dme: false } };
  function majBoutonSon(type) {
    $("son-" + type).checked = sons[type].actif;
  }
  function arreterMarkers() {
    if (lecteurMarkers) lecteurMarkers.arreter();
    lecteurMarkers = null;
    $("son-markers").checked = false;
  }
  function actualiserMarkers(c) {
    const recus = (approche.markers || []).filter((marker) =>
      IlsNav.markerRecu({ ...c, altitudeFt: etat.altitudeFt }, marker));
    for (const type of ["OM", "MM", "IM"]) {
      const recu = recus.some((marker) => marker.type === type);
      $("marker-" + type).classList.toggle("actif", recu);
      $("marker-" + type).setAttribute("aria-label", t(recu ? "markerReceived" : "markerOff", { type }));
    }
    if (lecteurMarkers) {
      try {
        lecteurMarkers.selectionner(["IM", "MM", "OM"].find((type) =>
          recus.some((marker) => marker.type === type)) || null);
      } catch (erreur) {
        arreterMarkers();
        afficherErreurAudio("audioError", { message: erreur.message });
      }
    }
  }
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
  instruments.vor.cible.title = t("obsHint");

  function coordonnees() {
    return IlsNav.coordonnees((etat.x - approche.carte.seuilX) / approche.carte.pxParNm,
      (approche.carte.seuilY - etat.y) / approche.carte.pxParNm, capCarte(approche.capDeg));
  }
  function positionCarte(distanceNm, lateralNm) {
    const p = IlsNav.position(distanceNm, lateralNm, capCarte(approche.capDeg));
    return {
      x: approche.carte.seuilX + p.estNm * approche.carte.pxParNm,
      y: approche.carte.seuilY - p.nordNm * approche.carte.pxParNm,
    };
  }
  function pause(message = "paused") {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
    dernierInstant = null;
    $("vol").textContent = t("fly");
    $("vol").setAttribute("aria-pressed", "false");
    afficherStatut(message);
  }
  function champ(id, valeur) {
    if (document.activeElement !== $(id)) $(id).value = valeur;
  }
  function actualiserSon(type, indicatif, dme = false) {
    const son = sons[type];
    const voulu = son.actif ? indicatif : null;
    if (son.indicatif === voulu && (!voulu || son.dme === dme)) return;
    if (son.arret) son.arret();
    son.arret = null;
    son.indicatif = voulu;
    son.dme = dme;
    if (voulu) {
      try {
        const arret = Morse.jouerIdentifications(voulu, { dme });
        son.arret = arret;
        arret.pret.catch(() => {
          if (son.arret !== arret) return;
          arret();
          son.arret = null;
          son.indicatif = null;
          son.actif = false;
          majBoutonSon(type);
          afficherErreurAudio("audioUnavailable");
        });
      } catch (erreur) {
        son.indicatif = null;
        son.actif = false;
        majBoutonSon(type);
        afficherErreurAudio("audioError", { message: erreur.message });
      }
    }
  }
  function rendre() {
    const c = coordonnees();
    const facteurAffichage = $("exagerer").checked && !etat.auSol && !etat.avantPiste ? 3 : 1;
    const exagere = IlsNav.positionExageree(c.distanceNm, c.lateralNm, etat.altitudeFt, approche, facteurAffichage);
    const affichage = positionCarte(c.distanceNm, exagere.lateralNm);
    $("avion").style.transform = `translate(${affichage.x}px, ${affichage.y}px) rotate(${capCarte(etat.capDeg)}deg)`;
    const profil = approche.profil;
    const altitudeProfil = exagere.altitudeFt + decalageProfilFt;
    const pointProfil = IlsNav.positionProfil(c.distanceNm, altitudeProfil, profil);
    const avionProfil = $("avion-profil");
    if (profil.ancrageRoues) {
      const hauteurProfil = $("profil").getBoundingClientRect().height;
      // Une transition suffisamment longue évite une remontée visuelle au toucher.
      const hauteurAvion = hauteurProfil ? avionProfil.offsetHeight * profil.hauteur / hauteurProfil : 0;
      const transitionFt = Math.max(600, hauteurAvion / profil.pxParFt);
      const fraction = borne((altitudeProfil - profil.altitudeSeuilFt) / transitionFt, 0, 1);
      avionProfil.style.transform = `translate(-50%, ${-100 + 50 * fraction}%)${profil.pxParNm < 0 ? " scaleX(-1)" : ""}`;
    } else avionProfil.style.transform = "";
    $("avion-profil").style.top = `${100 * pointProfil.y / profil.hauteur}%`;
    $("avion-profil").style.left = `${100 * pointProfil.x / profil.largeur}%`;
    const indication = IlsNav.indication({
      ...c, altitudeFt: etat.altitudeFt, altitudeSeuilFt: approche.altitudeSeuilFt,
      hauteurSeuilFt: approche.hauteurSeuilFt, penteDeg: approche.penteDeg,
    });
    instruments.ils.maj(indication);
    actualiserMarkers(c);
    const baliseIls = approche.ils ?? approche.ilsDme;
    actualiserSon("ils", indication.disponible && baliseIls ? baliseIls.indicatif : null, !!approche.ilsDme);
    instruments.vsi.maj({ tauxFtMin: -etat.taux });
    instruments.asi.maj({ vitesseKt: etat.vitesse });
    instruments.hi.maj({ capDeg: etat.capDeg });
    instruments.alt.maj({ altitudeFt: etat.altitudeFt });
    if (approche.ilsDme) {
      const bal = approche.ilsDme;
      const position = positionCarte(bal.distanceNm, 0);
      const sol = Nav.distanceSolKm(position, etat, Nav.KM_PAR_NM / approche.carte.pxParNm);
      const portee = Nav.porteeNm(etat.altitudeFt - approche.altitudeSeuilFt)
        + Nav.porteeNm(bal.altitudeFt - approche.altitudeSeuilFt);
      $("ils-dme").textContent = Nav.kmVersNm(sol) <= portee
        ? Nav.kmVersNm(Nav.distanceObliqueKm(sol, Nav.ftVersM(etat.altitudeFt), Nav.ftVersM(bal.altitudeFt))).toFixed(1)
        : "*";
    } else $("ils-dme").textContent = "*";
    if (approche.vorDme) {
      const bal = approche.vorDme, carte = approche.carte;
      const position = { x: carte.seuilX + bal.estNm * carte.pxParNm,
        y: carte.seuilY - bal.nordNm * carte.pxParNm };
      const sol = Nav.distanceSolKm(position, etat, Nav.KM_PAR_NM / carte.pxParNm);
      const hauteurM = Nav.ftVersM(etat.altitudeFt - bal.altitudeFt);
      const porteeMaxNm = Nav.porteeNm(etat.altitudeFt - approche.altitudeSeuilFt)
        + Nav.porteeNm(bal.altitudeFt - approche.altitudeSeuilFt);
      const indicationVor = Nav.indicationVor({
        radialeDeg: Nav.norm360(Nav.radiale(position, etat) - (approche.declinaisonDeg ?? 0)),
        obsDeg, frequenceOk: true, distSolKm: sol, hauteurM, porteeMaxNm,
      });
      instruments.vor.maj({ obsDeg, indication: indicationVor });
      const enPortee = porteeMaxNm >= Nav.kmVersNm(sol);
      actualiserSon("vor", enPortee ? bal.indicatif : null, true);
      $("vor-dme").textContent = enPortee
        ? Nav.kmVersNm(Nav.distanceObliqueKm(sol, Nav.ftVersM(etat.altitudeFt), Nav.ftVersM(bal.altitudeFt))).toFixed(1)
        : "*";
      champ("vor-obs", Math.round(obsDeg) % 360);
    } else actualiserSon("vor", null);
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
    arreterMarkers();
    if (sc.declinaisonDeg !== undefined && !Number.isFinite(sc.declinaisonDeg)) {
      throw new Error("Déclinaison magnétique invalide.");
    }
    if (sc.piste && ["longueurNm", "largeurNm", "decelerationKtParSec"].some((key) =>
      !Number.isFinite(sc.piste[key]) || sc.piste[key] <= 0)) {
      throw new Error("Configuration de piste invalide.");
    }
    if (sc.markers !== undefined && !Array.isArray(sc.markers)) {
      throw new Error("Configuration de markers invalide.");
    }
    const typesMarkers = new Set();
    for (const marker of sc.markers || []) {
      if (!["OM", "MM", "IM"].includes(marker.type) || typesMarkers.has(marker.type) ||
          !Number.isFinite(marker.distanceNm) || !Number.isFinite(marker.altitudeFt) ||
          (marker.lateralNm !== undefined && !Number.isFinite(marker.lateralNm)) ||
          ["demiLongueurParHauteur", "demiLargeurParHauteur"].some((key) =>
            marker[key] !== undefined && (!Number.isFinite(marker[key]) || marker[key] <= 0))) {
        throw new Error("Configuration de marker invalide.");
      }
      typesMarkers.add(marker.type);
    }
    approche = sc;
    $("avion-profil").classList.toggle("vers-droite", sc.profil.pxParNm < 0);
    decalageProfilFt = 0;
    for (const id of ["vitesse", "altitude", "lier", "magnetique"]) $(id).disabled = false;
    for (const id of ["cap", "pente", "taux"]) $(id).disabled = $("magnetique").checked;
    const carte = sc.carte, overlay = sc.surimpression;
    const baliseIls = sc.ils ?? sc.ilsDme;
    $("son-ils").disabled = !baliseIls;
    $("ils-identite").textContent = baliseIls ? `${baliseIls.indicatif} ${baliseIls.frequence.toFixed(2)} MHz` : "";
    $("ensemble-vor").hidden = !sc.vorDme;
    $("son-vor").disabled = !sc.vorDme;
    $("son-markers").disabled = !typesMarkers.size;
    $("markers-statut").textContent = typesMarkers.size ? "" : t("noMarkers");
    if (sc.vorDme) {
      obsDeg = Nav.norm360(sc.vorDme.obsDeg ?? sc.capDeg);
      $("vor-identite").textContent = `VOR ${sc.vorDme.indicatif} ${sc.vorDme.frequence.toFixed(2)} MHz`;
    }
    etat = { ...positionCarte(sc.depart.distanceNm, 0), altitudeFt: IlsNav.altitudeIdeale(
      sc.depart.distanceNm, sc.altitudeSeuilFt, sc.hauteurSeuilFt, sc.penteDeg),
      capDeg: sc.capDeg, vitesse: sc.depart.vitesseKt, pente: sc.penteDeg,
      taux: IlsNav.tauxDescente(sc.depart.vitesseKt, sc.penteDeg) };
    $("fond-carte").src = carte.image;
    $("carte-approche").src = `img/${sc.image}-${carteMasquee ? "axe" : "traj"}.svg`;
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
      let reste = (instant - dernierInstant) / 1000 * Number($("facteur").value);
      decalageProfilFt *= Math.exp(-reste / 10);
      while (reste > 0) {
        const secondes = Math.min(reste, 0.1);
        const c = coordonnees();
        if (etat.avantPiste) {
          const angle = capCarte(etat.capDeg) * Math.PI / 180;
          const progression = etat.vitesse * secondes / 3600;
          const prochainX = etat.x + progression * approche.carte.pxParNm * Math.sin(angle);
          const prochainY = etat.y - progression * approche.carte.pxParNm * Math.cos(angle);
          const prochain = IlsNav.coordonnees((prochainX - approche.carte.seuilX) / approche.carte.pxParNm,
            (approche.carte.seuilY - prochainY) / approche.carte.pxParNm, capCarte(approche.capDeg));
          const fraction = prochain.distanceNm <= 0
            ? c.distanceNm / (c.distanceNm - prochain.distanceNm) : 1;
          etat.x += (prochainX - etat.x) * fraction;
          etat.y += (prochainY - etat.y) * fraction;
          reste -= secondes * fraction;
          const position = coordonnees();
          if (Math.abs(position.lateralNm) > approche.piste.largeurNm / 2 || prochain.distanceNm >= c.distanceNm) {
            rendre();
            pause("offRunway");
            return;
          }
          if (fraction < 1 || position.distanceNm <= 1e-8) {
            etat.avantPiste = false;
            etat.auSol = true;
            for (const id of ["vitesse", "cap", "altitude", "pente", "taux", "lier", "magnetique"]) $(id).disabled = true;
            afficherStatut("rollout");
          }
          continue;
        }
        if (etat.auSol) {
          const duree = Math.min(secondes, etat.vitesse / approche.piste.decelerationKtParSec);
          const vitesseFinale = Math.max(0, etat.vitesse - approche.piste.decelerationKtParSec * duree);
          const distance = (etat.vitesse + vitesseFinale) / 2 * duree / 3600;
          etat.x += distance * approche.carte.pxParNm * Math.sin(capCarte(etat.capDeg) * Math.PI / 180);
          etat.y -= distance * approche.carte.pxParNm * Math.cos(capCarte(etat.capDeg) * Math.PI / 180);
          etat.vitesse = vitesseFinale;
          const position = coordonnees();
          if (!IlsNav.surPiste(position.distanceNm, position.lateralNm, approche.piste)) {
            rendre();
            pause("runwayExit");
            return;
          }
          if (etat.vitesse === 0) {
            rendre();
            pause("stopped");
            return;
          }
          reste -= secondes;
          continue;
        }
        if ($("magnetique").checked && c.distanceNm > 0) {
          Object.assign(etat, IlsNav.guidage({ ...c, ...etat }, approche, secondes));
          etat.pente = IlsNav.penteDescente(etat.vitesse, etat.taux);
        }
        const distance = etat.vitesse * secondes / 3600;
        const variationAltitude = etat.taux * secondes / 60;
        const touche = variationAltitude >= 0 && etat.altitudeFt - variationAltitude <= approche.altitudeSeuilFt;
        const fraction = touche && variationAltitude > 0
          ? borne((etat.altitudeFt - approche.altitudeSeuilFt) / variationAltitude, 0, 1) : touche ? 0 : 1;
        etat.x += distance * fraction * approche.carte.pxParNm * Math.sin(capCarte(etat.capDeg) * Math.PI / 180);
        etat.y -= distance * fraction * approche.carte.pxParNm * Math.cos(capCarte(etat.capDeg) * Math.PI / 180);
        etat.altitudeFt -= variationAltitude * fraction;
        reste -= secondes * fraction;
        if (etat.x < 0 || etat.y < 0 || etat.x > approche.carte.largeur || etat.y > approche.carte.hauteur) {
          etat.x = borne(etat.x, 0, approche.carte.largeur);
          etat.y = borne(etat.y, 0, approche.carte.hauteur);
          rendre();
          pause("mapBoundary");
          return;
        }
        if (touche) {
          etat.altitudeFt = approche.altitudeSeuilFt;
          const contact = coordonnees();
          if (!IlsNav.surPiste(contact.distanceNm, contact.lateralNm, approche.piste)) {
            const ecartCap = Math.abs(((etat.capDeg - approche.capDeg + 540) % 360) - 180);
            if (approche.piste && contact.distanceNm > 0 && contact.distanceNm <= 0.1 &&
                Math.abs(contact.lateralNm) <= approche.piste.largeurNm / 2 && ecartCap < 90) {
              etat.avantPiste = true;
              etat.taux = 0;
              etat.pente = 0;
              decalageProfilFt = 0;
              for (const id of ["vitesse", "cap", "altitude", "pente", "taux", "lier", "magnetique"]) $(id).disabled = true;
              afficherStatut("groundApproach");
              continue;
            }
            rendre();
            pause("offRunway");
            return;
          }
          etat.auSol = true;
          decalageProfilFt = 0;
          etat.taux = 0;
          etat.pente = 0;
          for (const id of ["vitesse", "cap", "altitude", "pente", "taux", "lier", "magnetique"]) $(id).disabled = true;
          afficherStatut("rollout");
        }
      }
      rendre();
    }
    dernierInstant = instant;
    animation = requestAnimationFrame(avancer);
  }
  function glisser(element, convertir) {
    let active = false;
    element.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || etat.auSol || etat.avantPiste) return;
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
    const precedent = coordonnees();
    const ancienAffichage = IlsNav.positionExageree(precedent.distanceNm, precedent.lateralNm,
      etat.altitudeFt, approche, $("exagerer").checked ? 3 : 1).altitudeFt + decalageProfilFt;
    const r = $("carte").getBoundingClientRect();
    const x = (e.clientX - r.left) / echelle, y = (e.clientY - r.top) / echelle;
    const c = IlsNav.coordonnees((x - approche.carte.seuilX) / approche.carte.pxParNm,
      (approche.carte.seuilY - y) / approche.carte.pxParNm, capCarte(approche.capDeg));
    const pos = positionCarte(c.distanceNm, c.lateralNm / ($("exagerer").checked ? 3 : 1));
    etat.x = borne(pos.x, 0, approche.carte.largeur);
    etat.y = borne(pos.y, 0, approche.carte.hauteur);
    const nouveau = coordonnees();
    decalageProfilFt = ancienAffichage - IlsNav.positionExageree(nouveau.distanceNm, nouveau.lateralNm,
      etat.altitudeFt, approche, $("exagerer").checked ? 3 : 1).altitudeFt;
  });
  glisser($("avion-profil"), (e) => {
    decalageProfilFt = 0;
    const r = $("profil").getBoundingClientRect(), p = approche.profil;
    const x = (e.clientX - r.left) / r.width * p.largeur;
    const y = (e.clientY - r.top) / r.height * p.hauteur;
    const point = IlsNav.depuisProfil({ x, y }, p);
    const pos = positionCarte(point.distanceNm, coordonnees().lateralNm);
    etat.x = borne(pos.x, 0, approche.carte.largeur);
    etat.y = borne(pos.y, 0, approche.carte.hauteur);
    const ideal = IlsNav.altitudeIdeale(point.distanceNm, approche.altitudeSeuilFt, approche.hauteurSeuilFt, approche.penteDeg);
    etat.altitudeFt = borne(ideal + (point.altitudeFt - ideal) / ($("exagerer").checked ? 3 : 1), 0, 30000);
  });

  for (const sc of ILS_APPROCHES) select.add(new Option(sc.nom, sc.id));
  select.addEventListener("change", () => charger(ILS_APPROCHES.find((s) => s.id === select.value)));
  function majCarte() {
    $("fond-carte").style.visibility = carteMasquee ? "hidden" : "visible";
    $("carte-approche").src = `img/${approche.image}-${carteMasquee ? "axe" : "traj"}.svg`;
    $("masquer-carte").textContent = t(carteMasquee ? "showMap" : "hideMap");
    $("masquer-carte").setAttribute("aria-pressed", String(carteMasquee));
  }
  $("masquer-carte").addEventListener("click", () => {
    carteMasquee = !carteMasquee;
    majCarte();
  });
  for (const [id, delta] of [["zoom-moins", -0.5], ["zoom-plus", 0.5], ["zoom-reset", 0]]) {
    $(id).addEventListener("click", () => { zoom = delta ? borne(zoom + delta, 1, 4) : 1; agrandir(); });
  }
  window.addEventListener("resize", () => { agrandir(); rendre(); });
  $("exagerer").addEventListener("change", () => { decalageProfilFt = 0; rendre(); });
  $("magnetique").addEventListener("change", () => {
    for (const id of ["cap", "pente", "taux"]) $(id).disabled = $("magnetique").checked;
    $("erreur-liaison").textContent = "";
    $("taux").setCustomValidity("");
  });
  $("lier").addEventListener("change", () => {
    $("taux").setCustomValidity("");
    $("erreur-liaison").textContent = "";
    rendre();
  });
  $("vor-obs").addEventListener("input", (e) => {
    if (e.target.validity.valid && Number.isFinite(e.target.valueAsNumber)) {
      obsDeg = Nav.norm360(e.target.valueAsNumber);
      rendre();
    }
  });
  for (const type of ["ils", "vor"]) {
    $("son-" + type).addEventListener("change", () => {
      sons[type].actif = $("son-" + type).checked;
      majBoutonSon(type);
      afficherErreurAudio(null);
      rendre();
    });
  }
  $("son-markers").addEventListener("change", () => {
    afficherErreurAudio(null);
    if (!$("son-markers").checked) return arreterMarkers();
    try {
      const lecteur = Morse.creerLecteurMarkers();
      lecteurMarkers = lecteur;
      lecteur.pret.catch((erreur) => {
        if (lecteurMarkers !== lecteur) return;
        arreterMarkers();
        afficherErreurAudio("audioError", { message: erreur.message });
      });
      rendre();
    } catch (erreur) {
      arreterMarkers();
      afficherErreurAudio("audioError", { message: erreur.message });
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (animation !== null) pause("tabHidden");
      for (const type of ["ils", "vor"]) {
        sons[type].actif = false;
        actualiserSon(type, null);
        majBoutonSon(type);
      }
      arreterMarkers();
    }
  });
  for (const [id, key] of [["vitesse", "vitesse"], ["cap", "capDeg"], ["altitude", "altitudeFt"], ["pente", "pente"], ["taux", "taux"]]) {
    $(id).addEventListener("input", (e) => {
      $("taux").setCustomValidity("");
      $("erreur-liaison").textContent = "";
      if (!e.target.validity.valid || !Number.isFinite(e.target.valueAsNumber)) {
        if (animation !== null) pause("invalidInput");
        return;
      }
      if (id === "taux" && $("lier").checked) {
        const vitesse = IlsNav.vitessePourTaux(e.target.valueAsNumber, etat.pente);
        if (vitesse === null || vitesse < 1 || vitesse > 235) {
          const message = t("linkImpossible");
          e.target.setCustomValidity(message);
          $("erreur-liaison").textContent = message;
          if (animation !== null) pause("invalidRate");
          return;
        }
        etat.vitesse = vitesse;
      }
      etat[key] = e.target.valueAsNumber;
      if (id === "altitude") decalageProfilFt = 0;
      if (id === "cap") etat.capDeg = Nav.norm360(etat.capDeg);
      if (id === "pente" || (id === "vitesse" && $("lier").checked && !$("magnetique").checked)) {
        etat.taux = IlsNav.tauxDescente(etat.vitesse, etat.pente);
      } else if ((id === "taux" && !$("lier").checked) || id === "vitesse") {
        etat.pente = IlsNav.penteDescente(etat.vitesse, etat.taux);
      }
      rendre();
    });
  }
  $("facteur").addEventListener("input", (e) => {
    if (!e.target.validity.valid && animation !== null) pause("invalidFactor");
  });
  $("vol").addEventListener("click", () => {
    if (animation !== null) return pause();
    if (etat.auSol && etat.vitesse === 0) return;
    if (!["vitesse", "cap", "altitude", "pente", "taux", "facteur"].every((id) => $(id).reportValidity())) return;
    $("vol").textContent = t("pause");
    $("vol").setAttribute("aria-pressed", "true");
    afficherStatut(etat.auSol ? "rollout" : etat.avantPiste ? "groundApproach" : "flying");
    animation = requestAnimationFrame(avancer);
  });
  function reinitialiser(sc) {
    arreterMarkers();
    for (const type of ["ils", "vor"]) {
      sons[type].actif = false;
      actualiserSon(type, null);
      majBoutonSon(type);
    }
    carteMasquee = false;
    decalageProfilFt = 0;
    $("lier").checked = true;
    $("magnetique").checked = false;
    $("exagerer").checked = false;
    $("facteur").value = 1;
    for (const id of ["vitesse", "cap", "altitude", "pente", "taux", "lier", "magnetique"]) $(id).disabled = false;
    $("taux").setCustomValidity("");
    $("erreur-liaison").textContent = "";
    afficherErreurAudio(null);
    charger(sc);
    majCarte();
    for (const [id, valeur] of [["vitesse", etat.vitesse], ["cap", etat.capDeg], ["altitude", arrondi(etat.altitudeFt)],
      ["pente", etat.pente], ["taux", arrondi(etat.taux)], ["vor-obs", Math.round(obsDeg) % 360]]) $(id).value = valeur;
  }
  $("reinitialiser").addEventListener("click", () => reinitialiser(approche));
  function actualiserLangue() {
    instruments.vor.cible.title = t("obsHint");
    $("vol").textContent = t(animation === null ? "fly" : "pause");
    afficherStatut(statutVol);
    if (erreurAudio) afficherErreurAudio(erreurAudio.key, erreurAudio.params);
    if ($("erreur-liaison").textContent) {
      const message = t("linkImpossible");
      $("taux").setCustomValidity(message);
      $("erreur-liaison").textContent = message;
    }
    $("markers-statut").textContent = approche.markers?.length ? "" : t("noMarkers");
    majCarte();
    for (const type of ["OM", "MM", "IM"]) {
      const recu = $("marker-" + type).classList.contains("actif");
      $("marker-" + type).setAttribute("aria-label", t(recu ? "markerReceived" : "markerOff", { type }));
    }
  }
  select.value = ILS_APPROCHES[0].id;
  reinitialiser(ILS_APPROCHES[0]);
})();
