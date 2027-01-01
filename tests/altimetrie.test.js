const test = require("node:test");
const assert = require("node:assert");
const A = require("../docs/simu/altimetrie/js/modele.js");
const { Mnt, LIMITE, EMPRISE, dansEmprise } = require("../docs/simu/altimetrie/js/mnt.js");
const Geo = require("../docs/simu/js/geo.js");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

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

test("MNT : les limites nord et est sont exclues comme dans le lecteur", () => {
  assert.ok(dansEmprise({ lat: EMPRISE.sud, lon: EMPRISE.ouest }));
  assert.ok(!dansEmprise({ lat: EMPRISE.nord, lon: 2 }));
  assert.ok(!dansEmprise({ lat: 46, lon: EMPRISE.est }));
  assert.ok(!dansEmprise({ lat: NaN, lon: 2 }));
});

test("isobares : les segments sont reliés pour conserver les pointillés", () => {
  const segments = [[[0, 1], [0, 2]], [[0, 0], [0, 1]], [[0, 3], [0, 2]], [[1, 0], [1, 1]]];
  const lignes = Geo.joindreSegments(segments);
  assert.strictEqual(lignes.length, 2);
  assert.strictEqual(lignes[0].length, 4);
  assert.deepStrictEqual(new Set(lignes[0].map((p) => p[1])), new Set([0, 1, 2, 3]));
});

test("météo : les anticyclones déforment le champ autour de la dépression", () => {
  const c = A.centreTempete(0);
  const nord = A.qnh(c.lat + 6, c.lon, 0);
  const sud = A.qnh(c.lat - 6, c.lon, 0);
  assert.ok(Math.abs(nord - sud) > 1);
  assert.ok(A.qnh(c.lat, c.lon, 0) < nord);
});

test("météo : les centres affichés se déplacent et sont des extrema du champ", () => {
  const avant = A.centresMeteo(-18), apres = A.centresMeteo(18);
  avant.forEach((c, i) => assert.ok(c.lat !== apres[i].lat || c.lon !== apres[i].lon));
  const extrema = A.extremaMeteo(0);
  assert.strictEqual(extrema.filter((c) => c.type === "low").length, 2);
  assert.strictEqual(extrema.filter((c) => c.type === "high").length, 2);
  extrema.forEach((c) => {
    const signe = c.type === "high" ? 1 : -1;
    for (const [dy, dx] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) {
      assert.ok(signe * (c.pression - A.qnh(c.lat + dy, c.lon + dx, 0)) > 0);
    }
  });

  test("coupe de vol : cote ASFC au droit de l'avion et silhouette orientée vers la droite", () => {
    const window = { AltModele: A, AltI18n: { langue: () => "fr" } };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/simu/altimetrie/js/coupe.js"), "utf8"), { window });
    const svg = { clientWidth: 1200, clientHeight: 300, setAttribute() {} };
    window.Coupe.vol(svg, {
      profil: { distances: [0, 100], sol: [0, 1000], qnh: [1013, 1013] },
      longueur: 100, position: 50, altitude: 5000, sol: 500 / A.M_PAR_FT,
      calage: 1013, consigne: 5000, t: () => "",
    });
    const cote = svg.innerHTML.match(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)" class="cote qfe"\/>/);
    const image = svg.innerHTML.match(/<image[^>]+x="([^"]+)"[^>]+width="56"[^>]+transform="translate\(([^ ]+) 0\) scale\(-1 1\)"/);
    assert.ok(cote && image);
    assert.strictEqual(Number(cote[1]), Number(cote[3]));
    assert.strictEqual(Number(cote[1]), Number(image[1]) + 28);
    assert.strictEqual(Number(image[2]), 2 * Number(cote[1]));
  });
});
