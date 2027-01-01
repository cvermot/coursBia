const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

test("l'altimètre conserve ses centres de rotation et son réglage lorsqu'il est réduit", () => {
  const element = () => ({
    style: {}, classList: { add() {} }, listeners: {}, children: [], attributes: {},
    appendChild(child) { this.children.push(child); },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute(name, value) { this.attributes[name] = value; },
    setPointerCapture() {},
    getBoundingClientRect() { return { width: 120 }; },
  });
  const window = {}, document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/js/instruments.js"), "utf8"), { window, document });
  let instrument;
  instrument = new window.Instruments.InstrumentAlt(element(), {
    onQnh(value) { instrument.maj({ altitudeFt: 4000, qnh: value }); },
  });
  instrument.maj({ altitudeFt: 4000, qnh: 995 });
  assert.equal(instrument.longue.style.transformOrigin, "50% 50%");
  assert.equal(instrument.disque.style.transformOrigin, "50% 50%");
  assert.equal(instrument.bouton.style.transformOrigin, `${37.6 / 240 * 100}% ${202.9 / 240 * 100}%`);
  instrument.cible.listeners.pointerdown({ button: 0, pointerId: 1, clientY: 100, preventDefault() {} });
  instrument.cible.listeners.pointermove({ clientY: 80 });
  assert.equal(instrument.qnh, 1005);
  assert.equal(instrument.cible.attributes["aria-valuenow"], "1005");
  instrument.maj({ altitudeFt: 4000, qnh: 1095 });
  instrument.cible.listeners.keydown({ key: "ArrowUp", preventDefault() {} });
  assert.equal(instrument.qnh, 1095);
  instrument.maj({ altitudeFt: 4000, qnh: 930 });
  instrument.cible.listeners.keydown({ key: "ArrowDown", preventDefault() {} });
  assert.equal(instrument.qnh, 930);
  assert.equal(instrument.cible.attributes["aria-valuemin"], "930");
  assert.equal(instrument.cible.attributes["aria-valuemax"], "1095");
});

test("le glissement de l'OBS reste stable même près du centre et après plusieurs mouvements", () => {
  function element() {
    return {
      style: {}, classList: { add() {} }, listeners: {}, children: [],
      appendChild(child) { this.children.push(child); },
      addEventListener(type, handler) { this.listeners[type] = handler; },
      setPointerCapture() {},
      getBoundingClientRect() { return { width: 240 }; },
    };
  }
  const window = {};
  const document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/js/instruments.js"), "utf8"), { window, document });
  let instrument;
  const values = [];
  instrument = new window.Instruments.InstrumentVor(element(), {
    onObs(value) {
      values.push(value);
      instrument.maj({ obsDeg: value, indication: { deviationDeg: 0, flag: false } });
    },
  });

  const cible = instrument.cible;
  cible.listeners.pointerdown({ button: 0, pointerId: 1, clientY: 100, preventDefault() {} });
  cible.listeners.pointermove({ clientY: 90 });
  cible.listeners.pointermove({ clientY: 90 });
  cible.listeners.pointermove({ clientY: 100 });
  assert.deepEqual(values, [10, 10, 0]);
  cible.listeners.lostpointercapture();
  cible.listeners.pointermove({ clientY: 50 });
  assert.deepEqual(values, [10, 10, 0]);
});

test("l'aiguille VOR conserve sa dernière position lorsque le flag apparaît", () => {
  const element = () => ({
    style: {}, classList: { add() {} }, children: [],
    appendChild(child) { this.children.push(child); },
    addEventListener() {},
  });
  const window = {}, document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/js/instruments.js"), "utf8"), { window, document });
  const instrument = new window.Instruments.InstrumentVor(element(), { onObs() {} });
  instrument.maj({ obsDeg: 0, indication: { deviationDeg: 5, flag: false, versus: "FROM" } });
  const position = instrument.aiguille.style.transform;
  instrument.maj({ obsDeg: 0, indication: { deviationDeg: 0, flag: true, versus: null } });
  assert.equal(instrument.aiguille.style.transform, position);
  assert.notEqual(instrument.aiguille.style.visibility, "hidden");
  assert.equal(instrument.flag.style.visibility, "visible");
});

test("l'ADF affiche le gisement et la rose selon le mode sélectionné", () => {
  const element = () => ({
    style: {}, classList: { add() {} }, listeners: {}, children: [],
    appendChild(child) { this.children.push(child); },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setPointerCapture() {},
    getBoundingClientRect() { return { width: 240 }; },
  });

  const window = {}, document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/js/instruments.js"), "utf8"), { window, document });
  const valeurs = [];
  const conteneur = element();
  const instrument = new window.Instruments.InstrumentAdf(conteneur, { onRose(value) { valeurs.push(value); } });
  instrument.maj({ mode: "standard", roseDeg: 70, capDeg: 120, gisementDeg: 35 });
  assert.equal(instrument.rose.style.transform, "rotate(0deg)");
  assert.equal(instrument.aiguille.style.transform, "rotate(35deg)");
  assert.equal(instrument.bouton.style.visibility, "hidden");
  instrument.maj({ mode: "mobile", roseDeg: 70, capDeg: 120, gisementDeg: 35 });
  assert.equal(instrument.rose.style.transform, "rotate(-70deg)");
  assert.equal(instrument.bouton.style.visibility, "visible");
  instrument.cible.listeners.pointerdown({ button: 0, pointerId: 1, clientY: 100, preventDefault() {} });
  instrument.cible.listeners.pointermove({ clientY: 90 });
  instrument.cible.listeners.lostpointercapture();
  instrument.cible.listeners.pointermove({ clientY: 80 });
  assert.deepEqual(valeurs, [80]);
  instrument.maj({ mode: "rmi", roseDeg: 70, capDeg: 120, gisementDeg: null });
  assert.equal(instrument.rose.style.transform, "rotate(-120deg)");
  assert.equal(instrument.aiguille.style.visibility, "hidden");
  assert.ok(conteneur.children.some((child) => child.src === "img/adf/adf_fond.svg"));
});

test("l'ILS indique la correction et centre ses aiguilles sans réception", () => {
  const element = () => ({
    style: {}, classList: { add() {} }, children: [],
    appendChild(child) { this.children.push(child); },
  });
  const window = {}, document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/js/instruments.js"), "utf8"), { window, document });
  const conteneur = element();
  const instrument = new window.Instruments.InstrumentIls(conteneur);
  const couches = conteneur.children.map((child) => child.src);
  assert.ok(couches.includes("img/ils/ils_case_fixed.svg"));
  assert.ok(couches.includes("img/ils/ils_hand_nav.svg"));
  assert.ok(couches.includes("img/ils/ils_hand_gs.svg"));
  assert.ok(couches.indexOf("img/ils/ils_case_fixed.svg") < couches.indexOf("img/ils/ils_hand_nav.svg"));
  assert.ok(couches.indexOf("img/ils/ils_case_fixed.svg") < couches.indexOf("img/ils/ils_hand_gs.svg"));
  instrument.maj({ disponible: true, localizerDeg: 1, glideDeg: -0.3 });
  assert.ok(instrument.nav.style.transform.startsWith("translateX(-"));
  assert.ok(instrument.gs.style.transform.startsWith("translateY(-"));
  assert.equal(instrument.flagNav.style.visibility, "hidden");
  instrument.maj({ disponible: false, localizerDeg: null, glideDeg: null });
  assert.equal(instrument.flagNav.style.visibility, "visible");
  assert.equal(instrument.flagGs.style.visibility, "visible");
  assert.equal(instrument.nav.style.visibility, "visible");
  assert.equal(instrument.gs.style.visibility, "visible");
  assert.equal(instrument.nav.style.transform, "translateX(0%)");
  assert.equal(instrument.gs.style.transform, "translateY(0%)");
  instrument.maj({ disponible: true, localizerDeg: -1, glideDeg: 0.3 });
  assert.equal(instrument.flagGs.style.visibility, "hidden");
  assert.ok(instrument.nav.style.transform.startsWith("translateX("));
  assert.notEqual(instrument.nav.style.transform, "translateX(0%)");
});

test("les aiguilles de vitesse indiquée et de vitesse verticale suivent leurs échelles", () => {
  const element = () => ({
    style: {}, classList: { add() {} }, children: [],
    appendChild(child) { this.children.push(child); },
  });
  const window = {}, document = { createElement: element };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/js/instruments.js"), "utf8"), { window, document });
  const asi = new window.Instruments.InstrumentAsi(element());
  asi.maj({ vitesseKt: 120 });
  assert.equal(asi.aiguille.style.transform, "rotate(190deg)");
  const vsi = new window.Instruments.InstrumentVsi(element());
  vsi.maj({ tauxFtMin: -1000 });
  assert.equal(vsi.aiguille.style.transform, "rotate(-86deg)");
});
