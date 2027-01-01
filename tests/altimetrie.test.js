const test = require("node:test");
const assert = require("node:assert");
const A = require("../docs/simu/altimetrie/js/modele.js");
const { Mnt, LIMITE } = require("../docs/simu/altimetrie/js/mnt.js");

test("altimétrie : QFE, QNH et standard pour une même altitude réelle", () => {
  const qnh = 995, terrain = 1090;
  assert.ok(Math.abs(A.indication(4000, A.qfe(qnh, terrain), qnh) - (4000 - terrain)) < 0.001);
  assert.strictEqual(A.indication(4000, qnh, qnh), 4000);
  assert.strictEqual(A.indication(4000, 1013, qnh), 4000 + 18.25 * 28);
});

test("altimétrie : de haute vers basse pression, l'avion descend à indication constante", () => {
  assert.ok(A.altitudeVraie(4500, 1017, 1005) < 4500);
});

test("altimétrie : alertes de calage de part et d'autre de 3000 ft ASFC", () => {
  const cas = (altitude, calage) => A.controleCalage({ altitude, sol: 1000, calage, qnhLocal: 1000 });
  assert.strictEqual(cas(900, 1000), "collision");
  assert.strictEqual(cas(3000, 1000), null);
  assert.strictEqual(cas(3000, 1005), "calerQnh");
  assert.strictEqual(cas(4500, 1000), "passerStandard");
  assert.strictEqual(cas(4500, 1013), null);
});

test("MNT : fichier nord ou sud selon la latitude, fenêtres limitées aux points, null hors emprise", async () => {
  const lectures = [];
  const geotiff = {
    fromUrl: async (url) => ({
      getImageCount: async () => 1,
      getImage: async () => ({
        getWidth: () => 17653,
        getHeight: () => 5865,
        readRasters: async ({ window: [x0, y0, x1, y1] }) => {
          lectures.push({ url, taille: (x1 - x0) * (y1 - y0) });
          return [new Int16Array((x1 - x0) * (y1 - y0)).fill(url.includes("nord") ? 100 : 200)];
        },
      }),
    }),
  };
  const points = [{ lat: LIMITE + 0.001, lon: 2 }, { lat: LIMITE - 0.001, lon: 2 }, { lat: 60, lon: 2 }];
  assert.deepStrictEqual(await new Mnt({ geotiff }).altitudes(points), [100, 200, null]);
  assert.deepStrictEqual(lectures.map((l) => l.taille), [1, 1]);
});
