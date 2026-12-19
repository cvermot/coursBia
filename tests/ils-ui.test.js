const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const IlsNav = require("../docs/radionav/js/ils-nav.js");

function demarrer(zoomInitial) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        style: {}, value: id === "surimpression" ? "axe" : "", scrollLeft: 0, scrollTop: 0,
        clientWidth: 400, clientHeight: 300, listeners: {},
        addEventListener(type, fn) { this.listeners[type] = fn; },
        setAttribute() {}, add() {}, querySelector() { return element(`${id}-img`); },
      });
    }
    return elements.get(id);
  }
  const Instrument = class { maj() {} };
  const approche = {
    id: "test", nom: "Test", image: "test", capDeg: 180, penteDeg: 3,
    altitudeSeuilFt: 0, hauteurSeuilFt: 0,
    carte: { largeur: 1000, hauteur: 1000, seuilX: 500, seuilY: 600, pxParNm: 20, zoomInitial },
    surimpression: {}, profil: { largeur: 100, hauteur: 100, seuilX: 0, seuilY: 0, altitudeSeuilFt: 0, pxParNm: 1, pxParFt: 1 },
    depart: { distanceNm: 10, vitesseKt: 120 },
  };
  const window = {
    IlsNav, Nav: {}, ILS_APPROCHES: [approche],
    Instruments: Object.fromEntries(["Ils", "Vsi", "Asi", "Hi", "Alt"].map((nom) => [`Instrument${nom}`, Instrument])),
    addEventListener() {},
  };
  const document = { getElementById: element, addEventListener() {} };
  const script = fs.readFileSync(path.join(__dirname, "../docs/radionav/js/ils.js"), "utf8");
  vm.runInNewContext(script, { window, document, Option: class {}, cancelAnimationFrame() {} });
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
