const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = fs.readFileSync(require("node:path").join(__dirname, "../docs/radionav/js/plein-ecran.js"), "utf8");

function demarrer({ tactile = false, pleinEcran = false, api = false } = {}) {
  const conseil = { hidden: true };
  const ecouteurs = {};
  const window = {
    innerWidth: pleinEcran ? 1920 : 1400, innerHeight: pleinEcran ? 1080 : 900,
    screen: { width: 1920, height: 1080 },
    matchMedia: () => ({ matches: !tactile }),
    setTimeout(fn, delai) { this.delai = delai; this.expirer = fn; },
    addEventListener(type, fn) { ecouteurs[type] = fn; },
  };
  const document = {
    fullscreenElement: api ? {} : null,
    getElementById: () => conseil,
    addEventListener(type, fn) { ecouteurs[type] = fn; },
  };
  vm.runInNewContext(script, { window, document });
  return { conseil, window, document, ecouteurs };
}

test("le conseil F11 disparaît après quelques secondes", () => {
  const { conseil, window } = demarrer();
  assert.equal(conseil.hidden, false);
  assert.equal(window.delai, 8000);
  window.expirer();
  assert.equal(conseil.hidden, true);
});

test("le conseil disparaît à l'entrée en plein écran et reste masqué", () => {
  for (const mode of ["f11", "api"]) {
    const { conseil, window, document, ecouteurs } = demarrer();
    if (mode === "f11") {
      window.innerWidth = 1920;
      window.innerHeight = 1080;
      ecouteurs.resize();
    } else {
      document.fullscreenElement = {};
      ecouteurs.fullscreenchange();
    }
    assert.equal(conseil.hidden, true);
    document.fullscreenElement = null;
    window.innerHeight = 900;
    ecouteurs.resize();
    assert.equal(conseil.hidden, true);
  }
});

test("le conseil reste masqué sur écran tactile ou en plein écran au chargement", () => {
  for (const options of [{ tactile: true }, { pleinEcran: true }, { api: true }]) {
    assert.equal(demarrer(options).conseil.hidden, true);
  }
});
