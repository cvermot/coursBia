const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const Model = require("../docs/simu/volStabilise/js/forces.js");
const I18n = require("../docs/simu/volStabilise/js/translations.js");
const scenarios = require("../docs/simu/volStabilise/scenarios/scenarios.js");

function demarrer(hash = "") {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id, style: {}, value: "", attributes: {}, listeners: {},
        setAttribute(name, value) { this.attributes[name] = String(value); },
        toggleAttribute(name, force) { if (force) this.attributes[name] = ""; else delete this.attributes[name]; },
        querySelector(selector) { return element(`${id} ${selector}`); },
        addEventListener(type, fn) { this.listeners[type] = fn; },
        replaceChildren() {},
      });
    }
    return elements.get(id);
  }
  const document = { getElementById: element, querySelectorAll: () => [], documentElement: {} };
  const location = { hash };
  const window = { ForcesVol: Model, ForcesI18n: { ...I18n, appliquer() {} }, FORCES_SCENARIOS: scenarios };
  const source = fs.readFileSync("docs/simu/volStabilise/js/main.js", "utf8");
  vm.runInNewContext(source, {
    document, window, location, navigator: { language: "fr-FR" },
    history: { replaceState() {} },
    Option: class { constructor(text, value) { this.text = text; this.value = value; } },
  });
  element.angle = (value) => element("angle").listeners.input({ target: { value: String(value) } });
  element.scenario = (value) => element("scenario").listeners.change({ target: { value } });
  return element;
}

test("en vue latérale, descente et montée orientent la poussée et la silhouette dans le bon sens", () => {
  const el = demarrer();
  assert.equal(el("avion").attributes["data-vue"], "laterale");
  assert.match(el("avion").style.transform, /translate\(-30%, -52%\)/);
  assert.equal(el("angle").min, -35);
  assert.equal(el("angle").max, 35);
  el.angle(-20);
  assert.match(el("avion").style.transform, /rotate\(-20deg\)/);
  assert.ok(Number(el("vecteur-poussee line").attributes.y2) > 210);
  assert.match(el("resultat").textContent, /Descente/);
  el.angle(20);
  assert.match(el("avion").style.transform, /rotate\(20deg\)/);
  assert.ok(Number(el("vecteur-poussee line").attributes.x2) < 350);
  assert.ok(Number(el("vecteur-poussee line").attributes.y2) < 210);
  assert.match(el("point-cle").textContent, /inférieure/);
});

test("la composante normale du poids est opposée à la portance et masquée en virage", () => {
  const el = demarrer();
  assert.ok("hidden" in el("vecteur-poids-normal").attributes);
  for (const [mode, angle] of [["trajectoire", 25], ["trajectoire", -25], ["plane", -15]]) {
    el.scenario(mode);
    el.angle(angle);
    const tip = (id) => el(`${id} path`).attributes.d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).slice(0, 2).map(Number);
    const lift = tip("vecteur-portance");
    const normal = tip("vecteur-poids-normal");
    assert.ok(!("hidden" in el("vecteur-poids-normal").attributes));
    assert.ok(Math.abs((lift[0] - 350) + (normal[0] - 350)) < 1e-10);
    assert.ok(Math.abs((lift[1] - 210) + (normal[1] - 210)) < 1e-10);
  }
  el.scenario("virage");
  assert.equal(el("avion").attributes["data-vue"], "face");
  assert.match(el("avion").style.transform, /translate\(-50%, -50%\)/);
  assert.ok("hidden" in el("vecteur-poids-normal").attributes);
  assert.equal(el("legende-poids-normal").hidden, true);
});

test("W⊥ et W∥ décomposent le poids, W∥ s'opposant à la traînée en vol plané", () => {
  const el = demarrer();
  const numbers = (id) => el(id).attributes.d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  for (const [mode, angle] of [["trajectoire", 25], ["trajectoire", -25], ["plane", -15]]) {
    el.scenario(mode);
    el.angle(angle);
    const [x, y] = numbers("vecteur-poids-longitudinal path");
    const [nx, ny] = numbers("vecteur-poids-normal path");
    const [wx, wy] = numbers("vecteur-poids path");
    const { x1, y1 } = el("vecteur-poids-longitudinal line").attributes;
    close(x - x1, wx - nx);
    close(y - y1, wy - ny);
    if (mode === "plane") {
      const [dx, dy] = numbers("vecteur-trainee path");
      close(x - 350, 350 - dx);
      close(y - 210, 210 - dy);
    }
  }
  el.scenario("virage");
  assert.ok("hidden" in el("vecteur-poids-longitudinal").attributes);
  assert.ok("hidden" in el("decomposition").attributes);
});

test("les virages sont symétriques et les forces hors du plan sont masquées", () => {
  const el = demarrer();
  el.scenario("virage");
  assert.equal(el("angle").min, -70);
  assert.equal(el("angle").max, 70);
  assert.ok("hidden" in el("vecteur-poussee").attributes);
  assert.ok("hidden" in el("vecteur-trainee").attributes);
  assert.ok("hidden" in el("vecteur-centripete").attributes);
  el.angle(-60);
  assert.match(el("resultat").textContent, /gauche/);
  assert.ok(Number(el("vecteur-centripete line").attributes.x2) > 350);
  assert.match(el("avion").style.transform, /rotate\(60deg\)/);
  assert.ok(!("hidden" in el("vecteur-centripete").attributes));
  el.angle(60);
  assert.match(el("resultat").textContent, /droite/);
  assert.ok(Number(el("vecteur-centripete line").attributes.x2) < 350);
  assert.match(el("avion").style.transform, /rotate\(-60deg\)/);
  assert.equal(el("valeur-portance").textContent, "2,00 W");
  el.scenario("trajectoire");
  assert.equal(el("avion").attributes["data-vue"], "laterale");
  assert.match(el("avion").style.transform, /translate\(-30%, -52%\)/);
  assert.ok(!("hidden" in el("vecteur-poussee").attributes));
  assert.ok("hidden" in el("vecteur-centripete").attributes);
});

test("en virage, le poids apparent est opposé à la portance sans remplacer le poids réel", () => {
  const el = demarrer();
  assert.ok("hidden" in el("vecteur-poids-apparent").attributes);
  el.scenario("virage");
  assert.ok("hidden" in el("vecteur-poids-apparent").attributes);
  assert.equal(el("valeur-poids-apparent").textContent, "1,00 W");
  for (const angle of [-1, 1]) {
    el.angle(angle);
    assert.notEqual(el("vecteur-poids text").attributes["text-anchor"],
      el("vecteur-poids-apparent text").attributes["text-anchor"]);
  }
  for (const angle of [-70, -60, 60, 70]) {
    el.angle(angle);
    const tip = (id) => el(`${id} path`).attributes.d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).slice(0, 2).map(Number);
    const lift = tip("vecteur-portance");
    const apparent = tip("vecteur-poids-apparent");
    assert.ok(!("hidden" in el("vecteur-poids-apparent").attributes));
    assert.ok(Math.abs(lift[0] + apparent[0] - 700) < 1e-10);
    assert.ok(Math.abs(lift[1] + apparent[1] - 420) < 1e-10);
    assert.equal(el("valeur-poids-apparent").textContent, el("valeur-portance").textContent);
    assert.equal(el("valeur-poids").textContent, "1,00 W");
  }
  assert.equal(el("legende-poids-apparent").hidden, false);
  assert.equal(el("note-poids-apparent").hidden, false);
  el.scenario("plane");
  assert.ok("hidden" in el("vecteur-poids-apparent").attributes);
  assert.equal(el("legende-poids-apparent").hidden, true);
  assert.equal(el("note-poids-apparent").hidden, true);
  assert.equal(el("ligne-poids-apparent").hidden, true);
});

test("la vue planée masque la poussée et montre la finesse sans autoriser le palier", () => {
  const el = demarrer();
  el.scenario("plane");
  assert.equal(el("angle").min, -35);
  assert.equal(el("angle").max, -1);
  assert.equal(el("angle").value, -6);
  assert.ok("hidden" in el("vecteur-poussee").attributes);
  assert.equal(el("ligne-poussee").hidden, false);
  assert.equal(el("valeur-poussee").textContent, "0,00 W");
  assert.equal(el("ligne-finesse").hidden, false);
  assert.equal(el("valeur-finesse").textContent, "9,51");
  el.angle(-30);
  assert.equal(el("valeur-finesse").textContent, "1,73");
  el.scenario("virage");
  assert.equal(el("ligne-finesse").hidden, true);
});

test("le trait des flèches s'arrête à la base de la pointe", () => {
  const el = demarrer();
  el.angle(-30);
  const line = el("vecteur-trainee line").attributes;
  const path = el("vecteur-trainee path").attributes.d;
  const points = path.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
  const [tipX, tipY, leftX, leftY, rightX, rightY] = points;
  assert.ok(Math.abs(Number(line.x2) - (leftX + rightX) / 2) < 1e-10);
  assert.ok(Math.abs(Number(line.y2) - (leftY + rightY) / 2) < 1e-10);
  assert.ok(Math.hypot(tipX - Number(line.x2), tipY - Number(line.y2)) > 0);
});

test("les anciens liens montée et descente restent fonctionnels", () => {
  assert.equal(demarrer("#montee")("angle").value, 12);
  assert.equal(demarrer("#descente")("angle").value, -12);
});
