const test = require("node:test");
const assert = require("node:assert/strict");
require("../docs/plaques/js/model.js");

const { pathsFor, palette, uniformPaletteIndex } = globalThis.PlaquesModel;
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
