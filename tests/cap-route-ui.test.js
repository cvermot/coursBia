const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const model = require("../docs/simu/capRoute/js/model.js");
const planches = require("../docs/simu/capRoute/scenarios/scenarios.js");

function element() {
  return {
    style: {}, dataset: {}, children: [], listeners: {}, value: "", checked: false,
    min: "0", max: "360", classList: { add() {}, toggle() {} },
    appendChild(child) { this.children.push(child); },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute(name, value) { this[name] = value; },
    setPointerCapture() {},
    getBoundingClientRect() { return { width: 240 }; },
    replaceChildren(...children) { this.children = children; },
    querySelector() { return element(); },
    fire(type, data = {}) { this.listeners[type]({ target: this, preventDefault() {}, ...data }); },
  };
}

function load(file, context) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs", file), "utf8"), context);
}

test("isogones : l'interpolation entre ancres reste proche du modèle exact", () => {
  const context = {};
  context.window = context;
  load("simu/capRoute/lib/geomagJS/geomag.js", context);
  load("simu/capRoute/lib/geomagJS/cof2Obj.js", context);
  const lire = (f) => fs.readFileSync(path.join(__dirname, "../docs/simu/capRoute/WMM", f), "utf8");
  const geo = model.creerGeomagnetisme({
    igrf: lire("IGRF14.shc"), cof: lire("WMM.COF"), geoMagFactory: context.geoMagFactory, cof2Obj: context.cof2Obj,
  });
  for (const annee of [1900, 1962.4, 2000, 2023.8, 2027.2, 2030]) {
    for (const [lat, lon] of [[45, 0], [-35, 150], [60, -100]]) {
      const ecart = model.norm180(geo.declinaisonCarte(annee)(lat, lon) - geo.declinaison(annee)(lat, lon));
      assert.ok(Math.abs(ecart) < 0.2, `${annee} ${lat},${lon} : ${ecart}`);
    }
  }
});

test("le bouton du conservateur ajuste la rose au glissement, à la molette et au clavier", () => {
  const window = {}, document = { createElement: element };
  load("radionav/js/instruments.js", { window, document });
  const values = [], container = element();
  let hi;
  hi = new window.Instruments.InstrumentHi(container, {
    boutonSrc: "bouton.svg",
    onCalage(cap) { values.push(cap); hi.maj({ capDeg: cap }); },
  });
  hi.maj({ capDeg: 350 });
  hi.cible.fire("pointerdown", { button: 0, pointerId: 1, clientY: 100 });
  hi.cible.fire("pointermove", { clientY: 90 });
  hi.cible.fire("pointermove", { clientY: 100 });
  hi.cible.fire("lostpointercapture");
  hi.cible.fire("pointermove", { clientY: 80 });
  container.fire("wheel", { deltaY: -1 });
  hi.cible.fire("keydown", { key: "ArrowLeft" });
  assert.deepEqual(values, [360, 350, 351, 350]);
  assert.equal(hi.face.style.transform, "rotate(-350deg)");
  assert.equal(hi.bouton.src, "bouton.svg");
  const sansBouton = new window.Instruments.InstrumentHi(element());
  sansBouton.maj({ capDeg: 40 });
  assert.equal(sansBouton.face.style.transform, "rotate(-40deg)");
});

test("planche 3 : instruments visibles ; carte : corrections signées et calage indépendant", async () => {
  const elements = new Map(), radios = {
    "mode-dm": ["modele", "fixe"].map((value) => Object.assign(element(), { value })),
    "mode-dev": ["tableau", "fixe"].map((value) => Object.assign(element(), { value })),
  };
  const conditional = ["instruments", "deviation", "dm", "vent"].map((si) => Object.assign(element(), { dataset: { si } }));
  const document = {
    documentElement: {},
    createElement: element,
    getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    querySelectorAll(selector) {
      if (selector === "[data-si]") return conditional;
      const match = selector.match(/input\[name="(.+)"\]/);
      return match ? radios[match[1]] : [];
    },
  };
  const $ = (id) => document.getElementById(id);
  $("langue").value = "fr";
  $("isogones").checked = true;
  const window = {
    CapRouteModel: { ...model, creerGeomagnetisme: () => ({ declinaison: () => () => 10, declinaisonCarte: () => () => 10, nomModele: () => "test" }) },
    CAPROUTE_PLANCHES: planches,
    CapRouteI18n: { t: (key, values) => values?.e ? `${key} ${values.e}` : key, langue: () => "fr", definir() {}, appliquer() {} },
    Compas: class { maj(value) { this.value = value; } },
    PleinEcranCarte: class { traduire() {} },
    CarteCapRoute: class {
      constructor() { this.trace = { setLatLngs() {} }; this.map = { on() {} }; }
      position() { return { lat: 44, lon: 0 }; }
      intervalle() { return 2; }
      majDeclinaison() {}
      majAvion() {}
    },
  };
  load("radionav/js/instruments.js", { window, document });
  const context = {
    window, document, console, Date, Option: function (text, value) { this.value = value; },
    fetch: async () => ({ ok: true, text: async () => "" }), geoMagFactory: {}, cof2Obj: {},
  };
  load("simu/capRoute/js/main.js", context);
  await new Promise((resolve) => setImmediate(resolve));
  $("planche").value = "rv-cv";
  $("planche").fire("change");
  assert.equal(conditional.find((el) => el.dataset.si === "instruments").hidden, false);
  assert.equal(conditional.find((el) => el.dataset.si === "deviation").hidden, true);
  assert.equal($("hi-etat").textContent, "hiOktrue");
  assert.equal($("isogones").checked, false);
  assert.equal($("legende-isogones").hidden, true);
  const hi = $("inst-hi");
  const face = hi.children[0], knob = hi.children[3];
  const original = face.style.transform;
  knob.fire("keydown", { key: "ArrowRight" });
  assert.notEqual(face.style.transform, original);
  assert.match($("hi-etat").textContent, /^hiGaptrue/);
  $("caler-vrai").fire("click");
  assert.equal(face.style.transform, original);

  $("planche").value = "cv-cm-cc";
  $("planche").fire("change");
  assert.equal($("isogones").checked, true);
  // Déclinaison simulée de 10° Est : le calage magnétique retranche 10° au cap vrai.
  assert.equal($("hi-etat").textContent, "hiOktrue");
  assert.equal(face.style.transform, "rotate(-60deg)");
  assert.match($("hi-calcul").textContent, /^symCv = symCc .* \+ symDm \(\+10\.0°\) = 060°$/);
  $("caler-mag").fire("click");
  assert.equal($("hi-etat").textContent, "hiOkmagnetic");
  assert.equal(face.style.transform, "rotate(-50deg)");
  assert.match($("hi-calcul").textContent, /^symCm = symCc .* = 050°$/);
  const card = $("table-deviation").innerHTML;
  assert.match(card, /−1°/);
  assert.match(card, /\+1°/);
  assert.match(card, /0°/);
  assert.doesNotMatch(card, />059</);
});
