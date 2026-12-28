const test = require("node:test");
const assert = require("node:assert/strict");
require("../docs/plaques/js/model.js");

const { pathsFor, palette, uniformPaletteIndex, initialPlates, defaultHoles, hasLegacyHoles, hasFixedHoles } = globalThis.PlaquesModel;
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
  const plates = initialPlates();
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

test("les plaques ajoutées gardent un passage commun sans partager tous leurs trous", () => {
  const plates = initialPlates();
  for (let i = plates.length; i < 10; i++) plates.push(plate(defaultHoles(i)));
  assert.equal(new Set(plates.map((p) => JSON.stringify(p.holes))).size, plates.length);
  assert.equal(new Set(plates.map((p) => p.holes[0].r)).size, plates.length);
  assert.equal(pathsFor(plates).paths.filter((path) => path.complete).length, 1);
});

test("la migration reconnaît les trous par défaut précédents sans modifier les trous personnalisés", () => {
  assert.equal(hasLegacyHoles([{ x: -.32, y: .05, r: .18 }, { x: .5, y: -.2, r: .16 }, { x: -.48, y: .32, r: .15 }]), true);
  assert.equal(hasLegacyHoles([{ x: -.35, y: -.05, r: .18 }, { x: .42, y: .35, r: .16 }]), true);
  assert.equal(hasLegacyHoles(defaultHoles(0)), false);
  assert.equal(hasLegacyHoles([hole(0, 0)]), false);
  assert.equal(hasFixedHoles([
    { x: -.32 - .024, y: .05 + .024, r: .12 },
    { x: .54 - .09, y: .52 - .1, r: .12 },
    { x: -.58 - .09, y: -.52 + .1, r: .11 },
  ], 0), true);
});

test("la génération aléatoire varie le nombre et la taille sans déplacer les trous au bord ni les superposer", () => {
  const few = defaultHoles(0, () => .9);
  const many = defaultHoles(0, () => .1);
  assert.equal(few.length, 3);
  assert.equal(many.length, 5);
  assert.notEqual(few[0].r, many[0].r);
  for (let run = 1; run <= 20; run++) {
    let state = run;
    const random = () => { state = (state * 16807) % 2147483647; return (state - 1) / 2147483646; };
    const plates = initialPlates("fr", random);
    assert.equal(pathsFor(plates).paths.filter((path) => path.complete).length, 1);
    for (const { holes } of plates) {
      for (let i = 0; i < holes.length; i++) {
        const a = holes[i];
        assert.ok(Math.abs(a.x) + a.r < 1 && Math.abs(a.y) + a.r < 1);
        for (const b of holes.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r);
      }
    }
  }
});
