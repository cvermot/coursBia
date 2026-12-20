const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const IlsNav = require("../docs/radionav/js/ils-nav.js");
const Nav = require("../docs/radionav/js/nav.js");

function demarrer(zoomInitial, vorDme, overrides = {}) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id, style: {}, value: "", scrollLeft: 0, scrollTop: 0,
        clientWidth: 400, clientHeight: 300, listeners: {}, attributes: {},
        addEventListener(type, fn) { this.listeners[type] = fn; },
        setAttribute(name, value) { this.attributes[name] = value; }, setCustomValidity(message) { this.validationMessage = message; },
        add() {}, setPointerCapture() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 300 }; },
        querySelector() { return element(`${id}-img`); },
      });
    }
    return elements.get(id);
  }
  const instruments = {};
  const Instrument = class {
    constructor(el, options) { this.options = options; instruments[el.id] = this; }
    maj(valeur) { this.valeur = valeur; }
  };
  const approche = {
    id: "test", nom: "Test", image: "test", capDeg: 180, penteDeg: 3,
    altitudeSeuilFt: 0, hauteurSeuilFt: 0,
    carte: { largeur: 1000, hauteur: 1000, seuilX: 500, seuilY: 600, pxParNm: 20, zoomInitial },
    surimpression: {}, profil: { largeur: 100, hauteur: 100, seuilX: 0, seuilY: 0, altitudeSeuilFt: 0, pxParNm: 1, pxParFt: 1 },
    depart: { distanceNm: 10, vitesseKt: 120 }, vorDme, ...overrides,
  };
  const window = {
    IlsNav, Nav, ILS_APPROCHES: [approche],
    Instruments: Object.fromEntries(["Ils", "Vsi", "Asi", "Hi", "Alt", "Vor"].map((nom) => [`Instrument${nom}`, Instrument])),
    addEventListener() {},
  };
  const document = { getElementById: element, addEventListener() {} };
  const script = fs.readFileSync(path.join(__dirname, "../docs/radionav/js/ils.js"), "utf8");
  vm.runInNewContext(script, { window, document, Option: class {}, cancelAnimationFrame() {} });
  element.instruments = instruments;
  return element;
}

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
  assert.equal(element("vor-dme").textContent, "---");
  assert.equal(element.instruments["inst-vor"].valeur.indication.flag, true);
});

test("au seuil 23 le DME BMC indique 1,6 NM", () => {
  const balise = { indicatif: "BMC", frequence: 113.75, estNm: -1.241, nordNm: -1.010, altitudeFt: 161, obsDeg: 225 };
  const element = demarrer(1, balise, {
    altitudeSeuilFt: 151, depart: { distanceNm: 0, vitesseKt: 120 },
  });
  assert.equal(element("vor-dme").textContent, "1.6");
  assert.equal(element.instruments["inst-vor"].valeur.indication.flag, false);
});

test("le DME de l'ILS est distinct et affiche 0,6 NM au seuil", () => {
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
