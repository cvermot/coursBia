const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const IlsNav = require("../docs/radionav/js/ils-nav.js");
const Nav = require("../docs/radionav/js/nav.js");

function demarrer(zoomInitial, vorDme, overrides = {}, langueNavigateur = "fr-FR") {
  const elements = new Map();
  let prochainFrame;
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id, style: {}, value: "", scrollLeft: 0, scrollTop: 0,
        classList: {
          valeurs: new Set(),
          toggle(nom, actif) { if (actif) this.valeurs.add(nom); else this.valeurs.delete(nom); },
          contains(nom) { return this.valeurs.has(nom); },
        },
        clientWidth: 400, clientHeight: 300, offsetHeight: 20, listeners: {}, attributes: {},
        addEventListener(type, fn) { this.listeners[type] = fn; },
        setAttribute(name, value) { this.attributes[name] = value; }, setCustomValidity(message) { this.validationMessage = message; },
        add() {}, setPointerCapture() {}, reportValidity() { return true; }, getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 300 }; },
        querySelector() { return element(`${id}-img`); },
      });
    }
    return elements.get(id);
  }
  const instruments = {};
  const Instrument = class {
    constructor(el, options) { this.options = options; this.cible = {}; instruments[el.id] = this; }
    maj(valeur) { this.valeur = valeur; }
  };
  const approche = {
    id: "test", nom: "Test", image: "test", capDeg: 180, penteDeg: 3,
    altitudeSeuilFt: 0, hauteurSeuilFt: 0,
    carte: { largeur: 1000, hauteur: 1000, seuilX: 500, seuilY: 600, pxParNm: 20, zoomInitial },
    surimpression: {}, profil: { largeur: 100, hauteur: 100, seuilX: 0, seuilY: 0, altitudeSeuilFt: 0, pxParNm: 1, pxParFt: 1 },
    depart: { distanceNm: 10, vitesseKt: 120 }, vorDme,
    piste: { longueurNm: 1.67, largeurNm: 0.024, decelerationKtParSec: 2.9 }, ...overrides,
  };
  const window = {
    IlsNav, Nav, ILS_APPROCHES: [approche], navigator: { language: langueNavigateur },
    Instruments: Object.fromEntries(["Ils", "Vsi", "Asi", "Hi", "Alt", "Vor"].map((nom) => [`Instrument${nom}`, Instrument])),
    addEventListener() {},
  };
  const lecteurs = [], identifications = [];
  window.Morse = { jouerIdentifications(indicatif, options) {
    const arreter = () => { arreter.arrete = true; };
    arreter.pret = Promise.resolve(true);
    identifications.push({ indicatif, dme: options.dme, arreter });
    return arreter;
  }, creerLecteurMarkers() {
    const lecteur = { pret: Promise.resolve(true), selections: [],
      selectionner(type) { this.selections.push(type); },
      arreter() { this.arrete = true; } };
    lecteurs.push(lecteur);
    return lecteur;
  } };
  const document = { documentElement: {}, querySelectorAll() { return []; }, getElementById: element,
    listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; } };
  const translations = fs.readFileSync(path.join(__dirname, "../docs/radionav/js/ils-translations.js"), "utf8");
  vm.runInNewContext(translations, { window, document });
  const script = fs.readFileSync(path.join(__dirname, "../docs/radionav/js/ils.js"), "utf8");
  vm.runInNewContext(script, { window, document, Option: class {}, cancelAnimationFrame() { prochainFrame = null; },
    requestAnimationFrame(fn) { prochainFrame = fn; return 1; } });
  element.instruments = instruments;
  element.lecteurs = lecteurs;
  element.identifications = identifications;
  element.document = document;
  element.window = window;
  element.frame = (instant) => { assert.ok(prochainFrame); const fn = prochainFrame; prochainFrame = null; fn(instant); };
  return element;
}

test("la langue suit le navigateur puis le sélecteur conserve l'état du vol", () => {
  for (const [locale, attendue] of [["fr-CA", "fr"], ["en-US", "en"], ["de-DE", "en"]]) {
    const element = demarrer(2, undefined, {}, locale);
    assert.equal(element("langue").value, attendue);
    assert.equal(element.document.documentElement.lang, attendue);
  }
  const element = demarrer(2);
  element("vol").listeners.click();
  element.frame(0);
  element.frame(1000);
  const altitude = element("altitude").value;
  element("langue").value = "en";
  element("langue").listeners.change();
  assert.equal(element.document.documentElement.lang, "en");
  assert.equal(element("vol").textContent, "⏸ Pause");
  assert.equal(element("altitude").value, altitude);
  assert.equal(element("vol").attributes["aria-pressed"], "true");
  assert.equal(element("etat-vol").textContent, element.window.IlsI18n.t("flying"));
  assert.equal(element("marker-IM").attributes["aria-label"], element.window.IlsI18n.t("markerOff", { type: "IM" }));
  element.frame(2000);
  assert.ok(element("altitude").value < altitude);
  element("vol").listeners.click();
  assert.equal(element("etat-vol").textContent, element.window.IlsI18n.t("paused"));
});

test("changer de langue conserve les markers et traduit une erreur de liaison", () => {
  const element = demarrer(1, undefined, {
    depart: { distanceNm: 3, vitesseKt: 120 },
    markers: [{ type: "MM", distanceNm: 3, altitudeFt: 0 }],
  });
  assert.equal(element("marker-MM").classList.contains("actif"), true);
  element("lier").checked = true;
  element("taux").listeners.input({ target: {
    validity: { valid: true }, valueAsNumber: 0,
    setCustomValidity: (message) => element("taux").setCustomValidity(message),
  } });
  assert.ok(element("erreur-liaison").textContent);
  element("langue").value = "en";
  element("langue").listeners.change();
  assert.equal(element("marker-MM").classList.contains("actif"), true);
  assert.equal(element("marker-MM").attributes["aria-label"],
    element.window.IlsI18n.t("markerReceived", { type: "MM" }));
  assert.equal(element("erreur-liaison").textContent, element.window.IlsI18n.t("linkImpossible"));
  assert.equal(element("taux").validationMessage, element("erreur-liaison").textContent);
});

test("le zoom initial cadre l'approche et les commandes conservent le centre visible", () => {
  const element = demarrer(2);
  const zone = element("zone-carte");
  assert.equal(element("zoom-valeur").textContent, "200 %");
  assert.equal(zone.scrollLeft, 100);
  assert.equal(zone.scrollTop, 150);
  element("zoom-plus").listeners.click();
  assert.equal(element("zoom-valeur").textContent, "250 %");
  assert.equal(zone.scrollLeft, 175);
  assert.equal(zone.scrollTop, 225);
  element("zoom-reset").listeners.click();
  assert.equal(element("zoom-valeur").textContent, "100 %");
});

test("le zoom initial est facultatif et rejette les valeurs hors limites", () => {
  assert.equal(demarrer(undefined)("zoom-valeur").textContent, "100 %");
  assert.throws(() => demarrer(5), /zoom initial.*entre 1 et 4/i);
  assert.throws(() => demarrer(NaN), /zoom initial.*entre 1 et 4/i);
});

test("le VOR-DME est masqué sans balise, et suit l'altitude et l'OBS avec une balise", () => {
  assert.equal(demarrer(1)("ensemble-vor").hidden, true);
  assert.equal(demarrer(1)("son-vor").disabled, true);
  const balise = { indicatif: "TEST", frequence: 113.75, estNm: 0, nordNm: 0, altitudeFt: 0, obsDeg: 180 };
  const element = demarrer(1, balise);
  assert.equal(element("ensemble-vor").hidden, false);
  assert.equal(element("son-vor").disabled, false);
  assert.equal(element("vor-identite").textContent, "VOR TEST 113.75 MHz");
  assert.equal(element("vor-obs").value, 180);
  assert.equal(element("vor-dme").textContent, "10.0");
  assert.equal(element.instruments["inst-vor"].valeur.indication.versus, "TO");
  element("vor-obs").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 270 } });
  assert.equal(element("vor-obs").value, 270);
  assert.equal(element.instruments["inst-vor"].valeur.indication.flag, true);
  element.instruments["inst-vor"].options.onObs(180);
  assert.equal(element("vor-obs").value, 180);
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 10000 } });
  assert.equal(element("vor-dme").textContent, "10.1");
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 0 } });
  assert.equal(element("vor-dme").textContent, "*");
  assert.equal(element.instruments["inst-vor"].valeur.indication.flag, true);
});

test("sans DME ILS ou sans réception, la distance affiche une étoile", () => {
  const element = demarrer(1);
  assert.equal(element("ils-dme-boite").hidden, undefined);
  assert.equal(element("ils-dme").textContent, "*");
  const balise = { indicatif: "BD", frequence: 110.3, distanceNm: -0.6, altitudeFt: 0 };
  element.window.ILS_APPROCHES.push({ ...element.window.ILS_APPROCHES[0], id: "avec-dme", ilsDme: balise });
  element("approche").value = "avec-dme";
  element("approche").listeners.change();
  assert.notEqual(element("ils-dme").textContent, "*");
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 0 } });
  assert.equal(element("ils-dme").textContent, "*");
  element("approche").value = "test";
  element("approche").listeners.change();
  assert.equal(element("ils-dme").textContent, "*");
});

test("un ILS sans DME conserve son indicatif sonore sans tonalité DME", () => {
  const element = demarrer(1, undefined, { ils: { indicatif: "CGC", frequence: 109.9 } });
  assert.equal(element("ils-identite").textContent, "CGC 109.90 MHz");
  assert.equal(element("ils-dme").textContent, "*");
  assert.equal(element("son-ils").disabled, false);
  element("son-ils").checked = true;
  element("son-ils").listeners.change();
  assert.equal(element.identifications[0].indicatif, "CGC");
  assert.equal(element.identifications[0].dme, false);
  element.window.ILS_APPROCHES.push({ ...element.window.ILS_APPROCHES[0], id: "avec-dme",
    ilsDme: { indicatif: "CGC", frequence: 109.9, distanceNm: -0.6, altitudeFt: 0 } });
  element("approche").value = "avec-dme";
  element("approche").listeners.change();
  assert.equal(element.identifications[0].arreter.arrete, true);
  assert.equal(element.identifications[1].dme, true);
});

test("le VOR-DME indique la distance oblique à la balise", () => {
  const balise = { indicatif: "BMC", frequence: 113.75, estNm: -1.241, nordNm: -1.010, altitudeFt: 161, obsDeg: 225 };
  const element = demarrer(1, balise, {
    altitudeSeuilFt: 151, depart: { distanceNm: 0, vitesseKt: 120 },
  });
  assert.equal(element("vor-dme").textContent, "1.6");
  assert.equal(element.instruments["inst-vor"].valeur.indication.flag, false);
});

test("le DME de l'ILS est distinct et tient compte de son décalage", () => {
  const element = demarrer(1, undefined, {
    altitudeSeuilFt: 151, depart: { distanceNm: 0, vitesseKt: 120 },
    ilsDme: { indicatif: "BD", frequence: 110.3, distanceNm: -0.6, altitudeFt: 207 },
  });
  assert.equal(element("ils-identite").textContent, "BD 110.30 MHz");
  assert.equal(element("ils-dme").textContent, "0.6");
});

test("la liaison conserve la pente dans les deux sens et refuse les combinaisons impossibles", () => {
  const element = demarrer(1);
  element("lier").checked = true;
  const saisir = (id, value) => element(id).listeners.input({ target: {
    validity: { valid: true }, valueAsNumber: value, setCustomValidity: (s) => element(id).setCustomValidity(s),
  } });
  saisir("vitesse", 100);
  assert.ok(Math.abs(element("taux").value - IlsNav.tauxDescente(100, 3)) < 1);
  saisir("taux", IlsNav.tauxDescente(150, 3));
  assert.equal(element("vitesse").value, 150);
  saisir("taux", 0);
  assert.ok(element("taux").validationMessage);
  assert.equal(element("vitesse").value, 150);
  saisir("taux", IlsNav.tauxDescente(120, 3));
  assert.equal(element("taux").validationMessage, "");
  assert.equal(element("vitesse").value, 120);
  element("lier").checked = false;
  saisir("taux", 400);
  assert.equal(element("vitesse").value, 120);
  assert.ok(Math.abs(element("pente").value - IlsNav.penteDescente(120, 400)) < 0.01);
});

test("la carte alterne entre VFR et carte d'approche et le reset restaure le scénario", () => {
  const element = demarrer(2, { indicatif: "BMC", frequence: 113.75, estNm: 0, nordNm: 0, altitudeFt: 0, obsDeg: 180 });
  assert.equal(element("carte-approche").src, "img/test-traj.svg");
  element("masquer-carte").listeners.click();
  assert.equal(element("fond-carte").style.visibility, "hidden");
  assert.equal(element("carte-approche").src, "img/test-axe.svg");
  element("exagerer").checked = true;
  element("magnetique").checked = true;
  element("magnetique").listeners.change();
  element("lier").checked = false;
  element("facteur").value = 10;
  element("zoom-plus").listeners.click();
  element("vor-obs").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 270 } });
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 5000 } });
  element("reinitialiser").listeners.click();
  assert.equal(element("carte-approche").src, "img/test-traj.svg");
  assert.equal(element("fond-carte").style.visibility, "visible");
  assert.equal(element("masquer-carte").attributes["aria-pressed"], "false");
  assert.equal(element("zoom-valeur").textContent, "200 %");
  assert.equal(element("facteur").value, 1);
  assert.equal(element("exagerer").checked, false);
  assert.equal(element("magnetique").checked, false);
  assert.equal(element("lier").checked, true);
  assert.equal(element("cap").disabled, false);
  assert.equal(element("vor-obs").value, 180);
  assert.equal(element("altitude").value, Math.round(IlsNav.altitudeIdeale(10, 0, 0, 3)));
});

test("déplacer la carte conserve la hauteur du profil avec ou sans exagération", () => {
  for (const exaggeration of [false, true]) {
    const element = demarrer(2);
    element("exagerer").checked = exaggeration;
    element("exagerer").listeners.change();
    const avant = element("avion-profil").style.top;
    const avion = element("avion-img");
    avion.listeners.pointerdown({ button: 0, preventDefault() {}, pointerId: 1 });
    avion.listeners.pointermove({ clientX: 300, clientY: 400 });
    avion.listeners.pointerup();
    assert.ok(Math.abs(parseFloat(element("avion-profil").style.top) - parseFloat(avant)) < 1e-8);
    assert.notEqual(parseFloat(element("avion-profil").style.left), 10);
    assert.equal(element("altitude").value, Math.round(IlsNav.altitudeIdeale(10, 0, 0, 3)));
  }
});

test("atterrit sur la piste puis ralentit progressivement jusqu'à l'arrêt", () => {
  const element = demarrer(1, undefined, { depart: { distanceNm: 0.1, vitesseKt: 120 } });
  element("vol").listeners.click();
  element.frame(0);
  element.frame(4000);
  assert.match(element("etat-vol").textContent, /Roulage/);
  assert.ok(element("vitesse").value < 120 && element("vitesse").value > 0);
  element("vol").listeners.click();
  assert.equal(element("etat-vol").textContent, "En pause");
  element("vol").listeners.click();
  element.frame(5000);
  element.frame(50000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
  assert.equal(element("vitesse").value, 0);
  element.window.ILS_APPROCHES.push({ ...element.window.ILS_APPROCHES[0], id: "autre" });
  element("approche").value = "autre";
  element("approche").listeners.change();
  assert.equal(element("vitesse").disabled, false);
  assert.equal(element("altitude").disabled, false);
  assert.equal(element("cap").disabled, false);
  element("reinitialiser").listeners.click();
  assert.equal(element("vitesse").value, 120);
  assert.equal(element("vitesse").disabled, false);
});

test("LFBD 23 freine plus rapidement après le toucher", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-lfbd-23.js"), "utf8"), { window });
  const piste = window.ILS_APPROCHES[0].piste;
  const element = demarrer(1, undefined, { depart: { distanceNm: 0.1, vitesseKt: 120 }, piste });
  element("vol").listeners.click();
  element.frame(0);
  element.frame(13000);
  assert.ok(element("vitesse").value > 60 && element("vitesse").value < 64);
  element.frame(25000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
  assert.equal(element("vitesse").value, 0);
});

test("LFBD 23 passe le FAF, le SDF et le MAPT avec les distances et altitudes attendues", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-lfbd-23.js"), "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  const element = demarrer(2, undefined, a);
  element("vol").listeners.click();
  element.frame(0);
  for (const [index, bd, bmc, altitude] of [
    [4, "8.9", "9.9", 2978], [3, "4.0", "5.0", 1420], [2, "0.6", "1.6", 339],
  ]) {
    const repere = a.profil.reperes[index];
    element.frame((a.depart.distanceNm - repere.distanceNm) * 30000);
    assert.equal(element("ils-dme").textContent, bd);
    assert.equal(element("vor-dme").textContent, bmc);
    assert.equal(element("altitude").value, altitude);
    assert.ok(Math.abs(parseFloat(element("avion-profil").style.left) * a.profil.largeur / 100 - repere.x) < 0.01);
    assert.ok(Math.abs(parseFloat(element("avion-profil").style.top) * a.profil.hauteur / 100 - repere.y) < 0.01);
    if (index >= 3) assert.equal(element("avion-profil").style.transform, "translate(-50%, -50%)");
  }
  element.frame(400000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
});

test("LFBD 29 suit le plan et atterrit avec les deux DME", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-lfbd-29.js"), "utf8"), { window });
  const element = demarrer(2, undefined, window.ILS_APPROCHES[0]);
  assert.equal(element("ils-identite").textContent, "BEI 111.15 MHz");
  assert.equal(element("ils-dme").textContent, "8.9");
  assert.equal(element("vor-identite").textContent, "VOR BMC 113.75 MHz");
  assert.equal(element("son-markers").disabled, true);
  assert.equal(element("avion-profil").classList.contains("vers-droite"), false);
  assert.ok(Math.abs(element.instruments["inst-ils"].valeur.localizerDeg) < 1e-8);
  assert.ok(Math.abs(element.instruments["inst-ils"].valeur.glideDeg) < 1e-8);
  assert.equal(element("vor-dme").textContent, "9.7");
  assert.ok(Math.abs(parseFloat(element("avion-profil").style.left) * window.ILS_APPROCHES[0].profil.largeur / 100 - 265.946) < 0.01);
  element("vol").listeners.click();
  element.frame(0);
  element.frame((window.ILS_APPROCHES[0].depart.distanceNm -
    window.ILS_APPROCHES[0].profil.reperes[3].distanceNm) * 30000);
  assert.equal(element("ils-dme").textContent, "4.0");
  assert.equal(element("vor-dme").textContent, "4.8");
  assert.equal(element("altitude").value, 1440);
  assert.equal(element("avion-profil").style.transform, "translate(-50%, -50%)");
  assert.ok(Math.abs(parseFloat(element("avion-profil").style.left) * window.ILS_APPROCHES[0].profil.largeur / 100 - 206.2) < 0.01);
  element.frame((window.ILS_APPROCHES[0].depart.distanceNm -
    window.ILS_APPROCHES[0].profil.reperes[2].distanceNm) * 30000);
  assert.equal(element("ils-dme").textContent, "0.7");
  assert.equal(element("vor-dme").textContent, "1.5");
  assert.equal(element("altitude").value, 391);
  assert.ok(Math.abs(parseFloat(element("avion-profil").style.left) * window.ILS_APPROCHES[0].profil.largeur / 100 - 137.753) < 0.01);
  element.frame(window.ILS_APPROCHES[0].depart.distanceNm * 30000);
  assert.equal(element("altitude").value, 210);
  assert.notEqual(element("etat-vol").textContent, "Roulage : décélération automatique");
  assert.ok(Math.abs(parseFloat(element("avion-profil").style.top) * window.ILS_APPROCHES[0].profil.hauteur / 100 - 115.953) < 0.01);
  element.frame(270000);
  assert.match(element("etat-vol").textContent, /Roulage/);
  assert.equal(element("avion-profil").style.transform, "translate(-50%, -100%)");
  assert.ok(Math.abs(parseFloat(element("avion-profil").style.top) *
    window.ILS_APPROCHES[0].profil.hauteur / 100 - 116.953) < 0.01);
  element.frame(300000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
  assert.equal(element("vitesse").value, 0);
  assert.equal(element("avion-profil").style.transform, "translate(-50%, -100%)");
  assert.ok(Math.abs(parseFloat(element("avion-profil").style.top) *
    window.ILS_APPROCHES[0].profil.hauteur / 100 - 116.953) < 0.01);
  element("reinitialiser").listeners.click();
  assert.equal(element("avion-profil").style.transform, "translate(-50%, -50%)");
  element.window.ILS_APPROCHES.push({ ...window.ILS_APPROCHES[0], id: "sans-ancrage",
    profil: { ...window.ILS_APPROCHES[0].profil, ancrageRoues: false } });
  element("approche").value = "sans-ancrage";
  element("approche").listeners.change();
  assert.equal(element("avion-profil").style.transform, "");
});

test("les approches LFBD et KMCI restent continues en descente, au toucher et au roulage", () => {
  for (const piste of ["lfbd-23", "lfbd-29", "kmci-19r"]) {
    const window = { IlsNav };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, `../docs/radionav/scenarios/ils-${piste}.js`), "utf8"), { window });
    const a = window.ILS_APPROCHES[0];
    const element = demarrer(2, undefined, a);
    const avion = element("avion-profil");
    assert.equal(avion.style.transform, "translate(-50%, -50%)");
    element("vol").listeners.click();
    element.frame(0);
    const debut = (a.depart.distanceNm - 0.7) * 30000;
    element.frame(debut);
    const hauteurVisible = () => parseFloat(avion.style.top) * 3 +
      avion.offsetHeight * (1 + parseFloat(avion.style.transform.split(",")[1]) / 100);
    let precedent = hauteurVisible();
    for (let instant = debut + 100; instant <= debut + 60000; instant += 100) {
      element.frame(instant);
      const actuel = hauteurVisible();
      assert.ok(actuel >= precedent - 1e-7, `${piste}, ${instant} : ${precedent} → ${actuel}`);
      precedent = actuel;
      if (element("etat-vol").textContent === "Avion arrêté sur la piste") break;
    }
    assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
    assert.equal(avion.style.transform, "translate(-50%, -100%)");
    assert.ok(Math.abs(precedent * a.profil.hauteur / 300 - a.profil.seuilY) < 1e-8);
  }
});

test("LFBD 29 : déplacer l'avion sur le profil conserve les distances et l'altitude", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-lfbd-29.js"), "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  const element = demarrer(2, undefined, a);
  const repere = a.profil.reperes[3];
  const avion = element("avion-profil");
  avion.listeners.pointerdown({ button: 0, preventDefault() {}, pointerId: 1 });
  avion.listeners.pointermove({ clientX: repere.x / a.profil.largeur * 400,
    clientY: repere.y / a.profil.hauteur * 300 });
  avion.listeners.pointerup();
  assert.equal(element("ils-dme").textContent, "4.0");
  assert.equal(element("vor-dme").textContent, "4.8");
  assert.equal(element("altitude").value, 1440);
  assert.ok(Math.abs(element("altitude").value -
    IlsNav.altitudeIdeale(repere.distanceNm, a.altitudeSeuilFt, a.hauteurSeuilFt, a.penteDeg)) < 1);
  assert.ok(Math.abs(element.instruments["inst-ils"].valeur.glideDeg) < 1e-8);
});

test("LFBG 23 passe les deux markers puis s'arrête sur la piste", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-lfbg-23.js"), "utf8"), { window });
  const element = demarrer(2, undefined, window.ILS_APPROCHES[0]);
  assert.equal(element("ils-identite").textContent, "CGC 109.90 MHz");
  assert.equal(element("ils-dme").textContent, "*");
  assert.equal(element("vor-identite").textContent, "VOR CNA 114.65 MHz");
  assert.equal(element("son-markers").disabled, false);
  element("son-markers").checked = true;
  element("son-markers").listeners.change();
  element("vol").listeners.click();
  element.frame(0);
  element.frame(63000);
  assert.equal(element("marker-OM").classList.contains("actif"), true);
  assert.equal(element("vor-dme").textContent, "4.4");
  assert.equal(element.lecteurs[0].selections.at(-1), "OM");
  element.frame(165000);
  assert.equal(element("marker-OM").classList.contains("actif"), false);
  assert.equal(element("marker-MM").classList.contains("actif"), true);
  assert.equal(element("vor-dme").textContent, "1.0");
  assert.equal(element.lecteurs[0].selections.at(-1), "MM");
  element.frame(210000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
  assert.equal(element("vitesse").value, 0);
  assert.equal(element.lecteurs[0].selections.at(-1), null);
});

test("KMCI 19R reçoit MM puis IM et s'arrête sur la piste", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-kmci-19r.js"), "utf8"), { window });
  const element = demarrer(2, undefined, window.ILS_APPROCHES[0]);
  assert.equal(element("ils-identite").textContent, "IPAJ 109.10 MHz");
  assert.equal(element("vor-identite").textContent, "VOR MCI 113.25 MHz");
  assert.equal(element("ils-dme").textContent, "7.3");
  assert.equal(element("son-markers").disabled, false);
  element("son-markers").checked = true;
  element("son-markers").listeners.change();
  element("vol").listeners.click();
  element.frame(0);
  element.frame(144000);
  assert.equal(element("marker-MM").classList.contains("actif"), true);
  assert.equal(element("marker-IM").classList.contains("actif"), false);
  assert.equal(element.lecteurs[0].selections.at(-1), "MM");
  element.frame(154500);
  assert.equal(element("marker-MM").classList.contains("actif"), false);
  assert.equal(element("marker-IM").classList.contains("actif"), true);
  assert.equal(element.lecteurs[0].selections.at(-1), "IM");
  element.frame(190000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
  assert.equal(element("vitesse").value, 0);
  assert.equal(element.lecteurs[0].selections.at(-1), null);
});

test("LFLB 18 conserve le cap magnétique et atterrit sur la piste", () => {
  const window = { IlsNav };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/scenarios/ils-lflb-18.js"), "utf8"), { window });
  const a = window.ILS_APPROCHES[0];
  const element = demarrer(2, undefined, a);
  assert.equal(element("avion-profil").classList.contains("vers-droite"), true);
  assert.equal(element("ils-identite").textContent, "CY 109.50 MHz");
  assert.equal(element("ils-dme").textContent, "12.1");
  assert.equal(element("vor-identite").textContent, "VOR CBY 115.40 MHz");
  assert.equal(element("son-markers").disabled, true);
  assert.equal(element("cap").value, 175);
  assert.match(element("avion").style.transform, /rotate\(176\.7deg\)/);
  assert.ok(Math.abs(element.instruments["inst-ils"].valeur.localizerDeg) < 1e-8);
  assert.ok(Math.abs(element.instruments["inst-ils"].valeur.glideDeg) < 1e-8);
  const initial = parseFloat(element("avion-profil").style.left);
  element("vol").listeners.click();
  element.frame(0);
  element.frame(180000);
  assert.ok(parseFloat(element("avion-profil").style.left) > initial);
  assert.ok(Math.abs(element.instruments["inst-ils"].valeur.localizerDeg) < 1e-8);
  element.frame(400000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
  assert.equal(element("vitesse").value, 0);
  element.window.ILS_APPROCHES.push({ ...a, id: "profil-inverse", profil: { ...a.profil, pxParNm: 1 } });
  element("approche").value = "profil-inverse";
  element("approche").listeners.change();
  assert.equal(element("avion-profil").classList.contains("vers-droite"), false);
});

test("la déclinaison s'applique aux radiales VOR et au contact avant le seuil", () => {
  const vor = { indicatif: "TEST", frequence: 110, estNm: 0, nordNm: 0, altitudeFt: 0, obsDeg: 180 };
  const element = demarrer(1, vor, { declinaisonDeg: 10, depart: { distanceNm: 0.05, vitesseKt: 120 } });
  const indication = element.instruments["inst-vor"].valeur.indication;
  assert.equal(indication.versus, "TO");
  assert.ok(Math.abs(indication.deviationDeg) < 1e-8);
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 1 } });
  element("vol").listeners.click();
  element.frame(0);
  element.frame(1000);
  assert.match(element("etat-vol").textContent, /Approche du seuil/);
  element.frame(50000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
});

test("un contact avant le seuil ou en dehors de la piste interrompt le vol", () => {
  for (const { cap, distance, altitude } of [
    { cap: 180, distance: 0.5, altitude: 1 },
    { cap: 90, distance: -0.5, altitude: 8 },
  ]) {
    const element = demarrer(1, undefined, { depart: { distanceNm: distance, vitesseKt: 120 } });
    element("cap").listeners.input({ target: { validity: { valid: true }, valueAsNumber: cap } });
    element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: altitude } });
    element("vol").listeners.click();
    element.frame(0);
    element.frame(1000);
    assert.match(element("etat-vol").textContent, /hors piste/);
  }
});

test("un toucher légèrement avant le seuil dans l'axe continue jusqu'à la piste", () => {
  const element = demarrer(1, undefined, { depart: { distanceNm: 0.05, vitesseKt: 120 } });
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 1 } });
  element("vol").listeners.click();
  element.frame(0);
  element.frame(1000);
  assert.match(element("etat-vol").textContent, /Approche du seuil/);
  assert.equal(element("altitude").value, 0);
  element.frame(3000);
  assert.match(element("etat-vol").textContent, /Roulage/);
  element.frame(50000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
});

test("le guidage récupère un léger écart sous le plan avant l'atterrissage", () => {
  const element = demarrer(1, undefined, { depart: { distanceNm: 2, vitesseKt: 120 } });
  const altitude = IlsNav.altitudeIdeale(2, 0, 0, 3) - 100;
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: altitude } });
  element("magnetique").checked = true;
  element("magnetique").listeners.change();
  element("vol").listeners.click();
  element.frame(0);
  element.frame(10000);
  assert.ok(element("taux").value < 500);
  element.frame(110000);
  assert.equal(element("etat-vol").textContent, "Avion arrêté sur la piste");
});

test("un toucher légèrement avant le seuil mais hors de l'axe reste hors piste", () => {
  const element = demarrer(1, undefined, { depart: { distanceNm: 0.05, vitesseKt: 120 } });
  element("cap").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 90 } });
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 8 } });
  element("vol").listeners.click();
  element.frame(0);
  element.frame(2000);
  assert.match(element("etat-vol").textContent, /hors piste/);
});

test("signale une sortie de piste pendant le ralentissement", () => {
  const element = demarrer(1, undefined, {
    depart: { distanceNm: 0.1, vitesseKt: 120 },
    piste: { longueurNm: 0.05, largeurNm: 0.024, decelerationKtParSec: 2.9 },
  });
  element("vol").listeners.click();
  element.frame(0);
  element.frame(10000);
  assert.match(element("etat-vol").textContent, /sortie de piste/);
  assert.ok(element("vitesse").value > 0);
});

test("refuse les configurations de piste et de markers incohérentes", () => {
  assert.throws(() => demarrer(1, undefined, { declinaisonDeg: NaN }), /Déclinaison magnétique invalide/);
  assert.throws(() => demarrer(1, undefined, { piste: { longueurNm: 1, largeurNm: 0, decelerationKtParSec: 1 } }), /piste invalide/);
  assert.throws(() => demarrer(1, undefined, { markers: [{ type: "OM", distanceNm: 3, altitudeFt: 0 },
    { type: "OM", distanceNm: 4, altitudeFt: 0 }] }), /marker invalide/);
  assert.throws(() => demarrer(1, undefined, { markers: [{ type: "IM", distanceNm: 3, altitudeFt: 0,
    demiLargeurParHauteur: -1 }] }), /marker invalide/);
});

test("les voyants des markers réagissent à la position même quand le son est désactivé", () => {
  const element = demarrer(1, undefined, {
    depart: { distanceNm: 3, vitesseKt: 120 },
    markers: [{ type: "OM", distanceNm: 3, altitudeFt: 0 }],
  });

  assert.equal(element("son-markers").disabled, false);
  assert.equal(element("son-markers").checked, false);
  assert.equal(element("marker-OM").classList.contains("actif"), true);
  assert.equal(element("marker-MM").classList.contains("actif"), false);
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 0 } });
  assert.equal(element("marker-OM").classList.contains("actif"), false);
});

test("l'écoute des markers est préparée hors couverture et s'arrête au masquage de l'onglet", () => {
  const element = demarrer(1, undefined, {
    depart: { distanceNm: 3, vitesseKt: 120 },
    markers: [{ type: "OM", distanceNm: 4, altitudeFt: 0 }],
  });
  element("son-markers").checked = true;
  element("son-markers").listeners.change();
  assert.equal(element.lecteurs.length, 1);
  const lecteur = element.lecteurs[0];
  assert.equal(lecteur.selections.at(-1), null);
  element("altitude").listeners.input({ target: { validity: { valid: true }, valueAsNumber: 6000 } });
  assert.equal(lecteur.selections.at(-1), "OM");
  element.document.hidden = true;
  element.document.listeners.visibilitychange();
  assert.equal(lecteur.arrete, true);
  assert.equal(element("son-markers").checked, false);
});
