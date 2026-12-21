const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("les textes de l'interface existent en français et en anglais", () => {
  const dir = path.join(__dirname, "../docs/radionav");
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(dir, "js/translations.js"), "utf8"), { window });
  const sources = ["index.html", "js/main.js"].map((file) => fs.readFileSync(path.join(dir, file), "utf8")).join("\n");
  const keys = new Set([
    ...Array.from(sources.matchAll(/data-i18n(?:-html|-title|-aria-label)?="([^"]+)"/g), (match) => match[1]),
    ...Array.from(sources.matchAll(/\bt\("(\w+)"/g), (match) => match[1]),
    "showMap", "hideMap", "fly", "pause", "paused", "flying", "boundary", "invalidSpeed", "tabHidden",
    "to", "from", "groupVor", "groupAdf", "groupFlight", "frequency",
  ]);
  const params = { unit: "{unit}", nm: "{nm}", km: "{km}", deg: "{deg}", direction: "{direction}", items: "{items}" };
  for (const key of keys) {
    window.I18n.definir("fr");
    const french = window.I18n.t(key, params);
    window.I18n.definir("en");
    const english = window.I18n.t(key, params);
    assert.ok(french && english, key);
    assert.deepEqual([...french.matchAll(/\{(\w+)\}/g)].map((m) => m[1]), [...english.matchAll(/\{(\w+)\}/g)].map((m) => m[1]), key);
  }
});

test("l'HTML ne contient pas de texte de repli français pour les éléments traduits", () => {
  const html = fs.readFileSync(path.join(__dirname, "../docs/radionav/index.html"), "utf8");
  const elements = [...html.matchAll(/<([a-z][\w-]*)\b[^>]*\bdata-i18n(?:-html)?="[^"]+"[^>]*>([\s\S]*?)<\/\1>/g)];
  assert.ok(elements.length > 0);
  for (const [, tag, content] of elements) {
    assert.equal(content.trim(), "", `<${tag}> should be populated from translations`);
  }
});

test("l'interface ILS et ses états sont traduits dans les deux langues", () => {
  const dir = path.join(__dirname, "../docs/radionav");
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(dir, "js/ils-translations.js"), "utf8"), { window });
  const sources = ["ils.html", "js/ils.js"].map((file) => fs.readFileSync(path.join(dir, file), "utf8")).join("\n");
  const keys = new Set([
    ...Array.from(sources.matchAll(/data-i18n(?:-html|-title|-aria-label|-alt)?="([^"]+)"/g), (match) => match[1]),
    ...Array.from(sources.matchAll(/\bt\("(\w+)"/g), (match) => match[1]),
    "fly", "pause", "paused", "mapBoundary", "stopped", "rollout", "offRunway", "runwayExit",
    "tabHidden", "markerReceived", "markerOff", "noMarkers", "showMap", "hideMap", "linkImpossible",
    "audioUnavailable", "audioError", "flying", "groundApproach", "invalidInput", "invalidRate", "invalidFactor",
  ]);
  for (const key of keys) {
    const params = { type: "{type}", message: "{message}" };
    window.IlsI18n.definir("fr");
    const french = window.IlsI18n.t(key, params);
    window.IlsI18n.definir("en");
    const english = window.IlsI18n.t(key, params);
    assert.ok(french && english, key);
    assert.deepEqual([...french.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
      [...english.matchAll(/\{(\w+)\}/g)].map((m) => m[1]), key);
  }
  for (const langue of ["fr", "en"]) {
    window.IlsI18n.definir(langue);
    const sources = window.IlsI18n.t("sourceLinks");
    for (const fournisseur of ["DIRCAM", "SIA", "FAA"]) assert.match(sources, new RegExp(fournisseur));
    assert.doesNotMatch(sources, /enaire/i);
  }
});

test("le scénario Bilbao expose HIG en NDB-DME et configure un OBS initial", () => {
  const window = { VOR_SCENARIOS: [] };
  const file = path.join(__dirname, "../docs/radionav/scenarios/bilbao-pampelune.js");
  vm.runInNewContext(fs.readFileSync(file, "utf8"), { window });
  const scenario = window.VOR_SCENARIOS[0];
  const hig = scenario.balises.find((beacon) => beacon.id === "HIG");
  assert.equal(hig.type, "NDB-DME");
  assert.equal(hig.frequence, 328);
  assert.equal(scenario.obsParDefaut, 225);
});
