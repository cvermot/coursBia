const test = require("node:test");
const assert = require("node:assert/strict");
require("../docs/plaques/js/model.js");

const { pathsFor, palette, uniformPaletteIndex, initialPlates, defaultHoles, redistributePartialHoles, openHoles } = globalThis.PlaquesModel;
const scenarios = require("../docs/plaques/scenarios/scenarios.js");
const names = scenarios[0].plaques.map((p) => p.fr);
const plate = (holes, extra = {}) => ({ active: true, mode: "passante", offsetX: 0, holes, ...extra });
const hole = (x, y, r = .2) => ({ x, y, r });

test("une flèche droite ne suit pas des trous décalés de proche en proche", () => {
  const result = pathsFor([plate([hole(0, 0)]), plate([hole(.3, 0)]), plate([hole(.6, 0)])]);
  assert.equal(result.blocked, true);
  assert.equal(result.paths[0].crossed, 2);
});

test("un trou commun traverse toutes les plaques et respecte leur déplacement", () => {
  const plates = [plate([hole(0, 0)]), plate([hole(0, 0)], { offsetX: 17.5 })];
  const result = pathsFor(plates);
  assert.equal(result.blocked, false);
  assert.equal(result.paths[0].complete, true);
  plates[1].offsetX = 175;
  assert.equal(pathsFor(plates).blocked, true);
});

test("une barrière active arrête la flèche, une barrière inactive ne compte pas", () => {
  const plates = [plate([hole(0, 0)]), plate([hole(0, 0)], { mode: "bloquante" })];
  assert.equal(pathsFor(plates).paths[0].stopIndex, 1);
  assert.equal(pathsFor(plates).blocked, true);
  plates[1].active = false;
  assert.equal(pathsFor(plates).blocked, false);
  assert.equal(pathsFor([]).blocked, true);
});

test("une plaque bloquante ferme uniquement le trou commun", () => {
  const plates = [
    plate([hole(-.5, 0), hole(.5, 0)]),
    plate([hole(-.5, 0), hole(.5, 0)], { mode: "bloquante" }),
    plate([hole(-.5, 0), hole(.5, 0)]),
  ];
  assert.deepEqual(openHoles(plates[1]), [plates[1].holes[1]]);
  const paths = pathsFor(plates).paths;
  assert.equal(paths.find((p) => p.x < 0).stopIndex, 1);
  assert.equal(paths.find((p) => p.x > 0).complete, true);
  assert.equal(pathsFor(plates).blocked, false);
  plates[0].mode = "bloquante";
  assert.equal(pathsFor(plates).paths.length, 1);
  assert.equal(pathsFor(plates).paths[0].complete, true);
  plates[0].mode = "passante";
  plates[1].mode = "passante";
  assert.equal(pathsFor(plates).paths.length, 2);
});

test("les ouvertures de plusieurs plaques peuvent partager une intersection sans partager de centre", () => {
  const result = pathsFor([
    plate([hole(0, 0, 1)]),
    plate([hole(1.6, 0, 1)]),
    plate([hole(.8, 1.3856, 1)]),
  ]);
  assert.equal(result.blocked, false);
  assert.equal(result.paths[0].crossed, 3);
});

test("le dégradé utilise la palette entière et reste réparti", () => {
  assert.equal(palette.length, 100);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => uniformPaletteIndex(i, 5)), [0, 25, 50, 74, 99]);
  assert.equal(uniformPaletteIndex(0, 1), 49);
});

test("les plaques initiales ont des trous différents et un seul alignement commun", () => {
  const plates = initialPlates(names);
  assert.equal(new Set(plates.map((p) => JSON.stringify(p.holes))).size, plates.length);
  assert.equal(new Set(plates.map((p) => p.holes[0].r)).size, plates.length);
  const paths = pathsFor(plates).paths;
  assert.equal(paths.filter((path) => path.complete).length, 1);
  assert.equal(paths.length, plates[0].holes.length);
  const path = paths.find((p) => p.complete);
  for (const p of plates) {
    assert.equal(p.holes.filter((h) => Math.hypot(path.x - h.x, path.y - h.y) < h.r).length, 1);
    assert.ok(Math.hypot(path.x - p.holes[0].x, path.y - p.holes[0].y) < p.holes[0].r);
  }
});

test("les plaques ajoutées gardent un passage commun et des alignements partiels variables", () => {
  let state = 42;
  const random = () => { state = (state * 16807) % 2147483647; return (state - 1) / 2147483646; };
  const plates = initialPlates(names, random);
  plates[1].name = "Barrière personnalisée";
  plates[1].mode = "bloquante";
  plates[1].active = false;
  plates[1].offsetX = 12;
  for (let i = plates.length; i < 10; i++) {
    plates.push(plate(defaultHoles(i, random, plates[0].holes.slice(1))));
    redistributePartialHoles(plates, random);
    assert.equal(plates[1].name, "Barrière personnalisée");
    assert.equal(plates[1].mode, "bloquante");
    assert.equal(plates[1].active, false);
    assert.equal(plates[1].offsetX, 12);
  }
  plates[1].mode = "passante";
  plates[1].active = true;
  plates[1].offsetX = 0;
  const common = plates.map((p) => p.holes[0]);
  const lengths = new Set();
  for (let run = 0; run < 50; run++) {
    redistributePartialHoles(plates, random);
    const paths = pathsFor(plates).paths;
    assert.equal(paths.filter((path) => path.complete).length, 1);
    const partial = paths.filter((path) => !path.complete && path.crossed >= 3);
    assert.ok(partial.length >= 2);
    assert.notEqual(partial[0].crossed, partial[1].crossed);
    partial.forEach((path) => lengths.add(path.crossed));
  }
  assert.ok(lengths.has(9), "un chemin peut s'arrêter à la dernière plaque");
  assert.ok(lengths.size > 2);
  assert.deepEqual(plates.map((p) => p.holes[0]), common);
  assert.equal(new Set(plates.map((p) => JSON.stringify(p.holes))).size, plates.length);
  assert.equal(new Set(plates.map((p) => p.holes[0].r)).size, plates.length);
});

test("les longueurs partielles initiales sont variables dès cinq plaques", () => {
  let state = 12345;
  const random = () => { state = (state * 16807) % 2147483647; return (state - 1) / 2147483646; };
  const lengths = new Set();
  for (let run = 0; run < 30; run++) {
    const paths = pathsFor(initialPlates(names, random)).paths;
    lengths.add(paths.find((path) => !path.complete && path.crossed >= 3).crossed);
  }
  assert.deepEqual([...lengths].sort(), [3, 4]);
});

test("plusieurs chemins partiels apparaissent dès quatre plaques et après chaque ajout", () => {
  let state = 726;
  const random = () => { state = (state * 16807) % 2147483647; return (state - 1) / 2147483646; };
  const plates = initialPlates(names.slice(0, 4), random);
  for (let count = 4; count <= 9; count++) {
    const paths = pathsFor(plates).paths;
    const partial = paths.filter((path) => !path.complete && path.crossed > 2);
    assert.equal(paths.filter((path) => path.complete).length, 1);
    assert.ok(partial.length >= 2, `${count} plaques`);
    if (count > 4) assert.notEqual(partial[0].crossed, partial[1].crossed);
    plates.push(plate(defaultHoles(count, random, plates[0].holes.slice(1))));
    redistributePartialHoles(plates, random);
  }
});

test("les scénarios contiennent un exemple BEA et un scénario vierge", () => {
  assert.equal(scenarios.find((s) => s.id === "bea").plaques.length, 5);
  assert.deepEqual(initialPlates(scenarios.find((s) => s.id === "vierge").plaques), []);
});

test("la génération aléatoire varie le nombre et la taille sans déplacer les trous au bord ni les superposer", () => {
  const counts = new Set(), radii = new Set(), alignedRadii = [], quadrants = new Set();
  for (let run = 1; run <= 20; run++) {
    let state = run;
    const random = () => { state = (state * 16807) % 2147483647; return (state - 1) / 2147483646; };
    const plates = initialPlates(names, random);
    const paths = pathsFor(plates).paths;
    assert.equal(paths.filter((path) => path.complete).length, 1);
    const partial = paths.filter((path) => !path.complete && path.crossed >= 3);
    assert.ok(partial.length >= 2);
    assert.notEqual(partial[0].crossed, partial[1].crossed);
    const centers = plates.map(({ holes }) => holes[0]);
    assert.ok(Math.max(...centers.map((h) => h.x)) - Math.min(...centers.map((h) => h.x)) > .01);
    for (const { holes } of plates) {
      counts.add(holes.length);
      alignedRadii.push(holes[0].r);
      for (let i = 0; i < holes.length; i++) {
        const a = holes[i];
        assert.ok(Math.abs(a.x) + a.r < 1 && Math.abs(a.y) + a.r < 1);
        if (i > 0) {
          assert.ok(a.r >= .10 && a.r < .22);
          radii.add(a.r);
          quadrants.add(`${Math.sign(a.x)},${Math.sign(a.y)}`);
        }
        for (const b of holes.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r);
      }
    }
  }
  assert.deepEqual([...counts].sort(), [3, 4, 5]);
  assert.ok(radii.size > 20);
  assert.ok(Math.max(...radii) > .20);
  assert.ok(Math.max(...alignedRadii) - Math.min(...alignedRadii) > .08);
  assert.equal(quadrants.size, 4);
});
