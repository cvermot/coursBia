const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function charger(options = {}) {
  const contextes = [];
  class AudioContext {
    constructor() {
      this.state = options.state || "running";
      this.sampleRate = 8000;
      this.destination = {};
      contextes.push(this);
    }
    resume() {
      this.reprises = (this.reprises || 0) + 1;
      return options.resume ? options.resume(this) : Promise.resolve();
    }
    close() {
      this.fermetures = (this.fermetures || 0) + 1;
      this.state = "closed";
      return Promise.resolve();
    }
    createBuffer(canaux, longueur, taux) {
      assert.equal(canaux, 1);
      assert.equal(taux, this.sampleRate);
      const donnees = new Float32Array(longueur);
      return { getChannelData: () => donnees, length: longueur };
    }
    createBufferSource() {
      const source = {
        connect: () => {},
        start() { this.demarrages = (this.demarrages || 0) + 1; },
        stop() { this.arrets = (this.arrets || 0) + 1; },
        disconnect() { this.deconnexions = (this.deconnexions || 0) + 1; },
      };
      this.source = source;
      return source;
    }
  }
  const window = { AudioContext };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/radionav/js/morse.js"), "utf8"), { window });
  return { Morse: window.Morse, contextes };
}

function verifierTon(donnees, debut, frequence, taux) {
  for (let i = 50; i < 250; i++) {
    const attendu = 0.25 * Math.sin(2 * Math.PI * frequence * i / taux);
    assert.ok(Math.abs(donnees[debut + i] - attendu) < 1e-6);
  }
}

test("VOR : tampon de 10 s à 1020 Hz et arrêt idempotent", async () => {
  const { Morse, contextes } = charger();
  const arreter = Morse.jouerIdentifications("E");
  assert.equal(await arreter.pret, true);
  const audio = contextes[0];
  const source = audio.source;
  assert.equal(source.loop, true);
  assert.equal(source.buffer.length, 10 * audio.sampleRate);
  const donnees = source.buffer.getChannelData(0);
  verifierTon(donnees, 0, 1020, audio.sampleRate);
  assert.equal(donnees[Math.ceil(0.11 * audio.sampleRate)], 0);
  arreter();
  arreter();
  assert.equal(source.demarrages, 1);
  assert.equal(source.arrets, 1);
  assert.equal(source.deconnexions, 1);
  assert.equal(audio.fermetures, 1);
});

test("DME : départs espacés de 10 s, quatrième tonalité à 1350 Hz", async () => {
  const { Morse, contextes } = charger();
  const arreter = Morse.jouerIdentifications("E", { dme: true });
  await arreter.pret;
  const audio = contextes[0];
  const donnees = audio.source.buffer.getChannelData(0);
  assert.equal(donnees.length, 40 * audio.sampleRate);
  for (let i = 0; i < 4; i++) {
    verifierTon(donnees, i * 10 * audio.sampleRate, i === 3 ? 1350 : 1020, audio.sampleRate);
    assert.equal(donnees[(i * 10 + 1) * audio.sampleRate], 0);
  }
  arreter();
});

test("respecte les durées des signes et les silences entre lettres", async () => {
  const { Morse, contextes } = charger();
  const arreter = Morse.jouerIdentifications("AT");
  await arreter.pret;
  const audio = contextes[0];
  const donnees = audio.source.buffer.getChannelData(0);
  const taux = audio.sampleRate;
  verifierTon(donnees, 0, 1020, taux);
  assert.equal(donnees[Math.round(0.15 * taux)], 0);
  verifierTon(donnees, Math.round(0.22 * taux), 1020, taux);
  assert.equal(donnees[Math.round(0.7 * taux)], 0);
  verifierTon(donnees, Math.round(0.88 * taux), 1020, taux);
  assert.equal(donnees[Math.round(1.3 * taux)], 0);
  arreter();
});

test("attend le déblocage audio et permet un arrêt pendant la reprise", async () => {
  let debloquer;
  const { Morse, contextes } = charger({
    state: "suspended",
    resume: (audio) => new Promise((resolve) => {
      debloquer = () => { audio.state = "running"; resolve(); };
    }),
  });
  const arreter = Morse.jouerIdentifications("A");
  const audio = contextes[0];
  assert.equal(audio.reprises, 1);
  assert.equal(audio.source, undefined);
  arreter();
  debloquer();
  assert.equal(await arreter.pret, false);
  assert.equal(audio.source, undefined);
  assert.equal(audio.fermetures, 1);
});

test("la reprise réussie démarre et un refus est signalé puis nettoyé", async () => {
  const autorise = charger({
    state: "suspended",
    resume: (audio) => { audio.state = "running"; return Promise.resolve(); },
  });
  const arreter = autorise.Morse.jouerIdentifications("A");
  assert.equal(await arreter.pret, true);
  assert.equal(autorise.contextes[0].source.demarrages, 1);
  arreter();

  const refuse = charger({ state: "suspended", resume: () => Promise.reject(new Error("refus")) });
  const stop = refuse.Morse.jouerIdentifications("A");
  await assert.rejects(stop.pret, /refus/);
  assert.equal(refuse.contextes[0].fermetures, 1);
  stop();

  const bloque = charger({ state: "suspended" });
  const stopBloque = bloque.Morse.jouerIdentifications("A");
  await assert.rejects(stopBloque.pret, /bloqué/);
  assert.equal(bloque.contextes[0].fermetures, 1);
});

test("rejette les indicatifs non jouables sans modifier l'API existante", () => {
  const { Morse, contextes } = charger();
  assert.equal(typeof Morse.jouerEnBoucle, "function");
  assert.deepEqual(JSON.parse(JSON.stringify(Morse.segments("A"))), [[1, true], [1, false], [3, true]]);
  for (const indicatif of ["", "A B", "?", "O".repeat(12), null]) {
    assert.throws(() => Morse.jouerIdentifications(indicatif));
  }
  assert.throws(() => Morse.jouerIdentifications("A", { dme: "oui" }));
  assert.equal(contextes.length, 0);
});

test("markers : fréquences et rythmes distincts, changement et arrêt propres", async () => {
  const { Morse, contextes } = charger();
  const lecteur = Morse.creerLecteurMarkers();
  assert.equal(await lecteur.pret, true);
  const audio = contextes[0], taux = audio.sampleRate;
  for (const [type, frequence, duree, silence] of [
    ["OM", 400, 1, 0.3], ["MM", 1300, 0.6, 0.35], ["IM", 3000, 1, 0.12],
  ]) {
    lecteur.selectionner(type);
    const donnees = audio.source.buffer.getChannelData(0);
    assert.equal(donnees.length, Math.round(duree * taux));
    verifierTon(donnees, 0, frequence, taux);
    assert.equal(donnees[Math.round(silence * taux)], 0);
    const source = audio.source;
    lecteur.selectionner(null);
    assert.equal(source.arrets, 1);
  }
  assert.throws(() => lecteur.selectionner("TEST"));
  lecteur.arreter();
  lecteur.arreter();
  assert.equal(audio.fermetures, 1);
});

test("markers : arrêt avant autorisation et refus audio", async () => {
  let debloquer;
  const attente = charger({ state: "suspended", resume: (audio) => new Promise((resolve) => {
    debloquer = () => { audio.state = "running"; resolve(); };
  }) });
  const lecteur = attente.Morse.creerLecteurMarkers();
  lecteur.selectionner("OM");
  lecteur.arreter();
  debloquer();
  assert.equal(await lecteur.pret, false);
  assert.equal(attente.contextes[0].source, undefined);
  const refus = charger({ state: "suspended", resume: () => Promise.reject(new Error("refus")) });
  const bloque = refus.Morse.creerLecteurMarkers();
  await assert.rejects(bloque.pret, /refus/);
  assert.equal(refus.contextes[0].fermetures, 1);
});
