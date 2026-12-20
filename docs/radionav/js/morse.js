// Génération sonore de l'indicatif en morse (WebAudio).
(function (root) {
  const CODE = {
    A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---",
    K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-",
    U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
    0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
  };
  const UNITE_S = 0.11;
  const FREQUENCE_HZ = 1020;
  const PAUSE_ENTRE_REPETITIONS_S = 3;

  let ctx = null;

  // Liste des segments [duréeUnités, son(bool)] pour un indicatif
  function segments(indicatif) {
    const out = [];
    [...indicatif.toUpperCase()].forEach((lettre, i) => {
      if (i > 0) out.push([3, false]);
      [...(CODE[lettre] || "")].forEach((s, j) => {
        if (j > 0) out.push([1, false]);
        out.push([s === "." ? 1 : 3, true]);
      });
    });
    return out;
  }

  // Joue en boucle l'indicatif ; renvoie une fonction d'arrêt
  function jouerEnBoucle(indicatif) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = FREQUENCE_HZ;
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    let actif = true;
    let timer = null;

    const jouer = () => {
      if (!actif) return;
      let t = ctx.currentTime + 0.05;
      segments(indicatif).forEach(([unites, son]) => {
        const d = unites * UNITE_S;
        if (son) {
          gain.gain.setTargetAtTime(0.25, t, 0.005);
          gain.gain.setTargetAtTime(0, t + d, 0.005);
        }
        t += d;
      });
      timer = setTimeout(jouer, (t - ctx.currentTime + PAUSE_ENTRE_REPETITIONS_S) * 1000);
    };
    jouer();

    return () => {
      actif = false;
      clearTimeout(timer);
      gain.gain.cancelScheduledValues(0);
      gain.gain.value = 0;
      osc.stop();
      osc.disconnect();
    };
  }

  // Le tampon bouclé garantit les départs à 10 s sur l'horloge audio,
  // sans dépendre de la précision des timers JavaScript.
  function jouerIdentifications(indicatif, { dme = false } = {}) {
    if (typeof indicatif !== "string" || !/^[a-z0-9]+$/i.test(indicatif)) {
      throw new TypeError("Indicatif morse invalide");
    }
    if (typeof dme !== "boolean") throw new TypeError("L'option dme doit être un booléen");
    const sequence = segments(indicatif);
    const duree = sequence.reduce((total, [unites]) => total + unites, 0) * UNITE_S;
    if (duree > 10) throw new RangeError("L'indicatif dépasse 10 secondes");

    const audio = new (window.AudioContext || window.webkitAudioContext)();
    let source = null;
    let actif = true;

    const arreter = () => {
      if (!actif) return;
      actif = false;
      if (source) {
        source.stop();
        source.disconnect();
        source = null;
      }
      const fermeture = audio.close();
      if (fermeture && typeof fermeture.catch === "function") {
        fermeture.catch((erreur) => console.error("Impossible de fermer le contexte audio.", erreur));
      }
    };

    const demarrer = () => {
      if (!actif) return false;
      if (audio.state !== "running") throw new Error("Contexte audio bloqué");
      const taux = audio.sampleRate;
      const repetitions = dme ? 4 : 1;
      const tampon = audio.createBuffer(1, taux * 10 * repetitions, taux);
      const echantillons = tampon.getChannelData(0);
      for (let repetition = 0; repetition < repetitions; repetition++) {
        const frequence = dme && repetition === 3 ? 1350 : FREQUENCE_HZ;
        let unitesEcoulees = 0;
        sequence.forEach(([unites, son]) => {
          if (son) {
            const debut = Math.round(unitesEcoulees * UNITE_S * taux);
            const fin = Math.round((unitesEcoulees + unites) * UNITE_S * taux);
            for (let i = debut; i < fin; i++) {
              const enveloppe = Math.min(1, (i - debut) / (0.005 * taux), (fin - i) / (0.005 * taux));
              echantillons[repetition * 10 * taux + i] =
                0.25 * enveloppe * Math.sin(2 * Math.PI * frequence * (i - debut) / taux);
            }
          }
          unitesEcoulees += unites;
        });
      }
      source = audio.createBufferSource();
      source.buffer = tampon;
      source.loop = true;
      source.connect(audio.destination);
      source.start();
      return true;
    };

    // L'appel à resume reste synchrone avec le geste utilisateur.
    let reprise;
    try {
      reprise = audio.state === "running" ? Promise.resolve() : audio.resume();
    } catch (erreur) {
      reprise = Promise.reject(erreur);
    }
    arreter.pret = Promise.resolve(reprise).then(demarrer).catch((erreur) => {
      if (!actif) return false;
      arreter();
      throw erreur;
    });
    return arreter;
  }

  function creerLecteurMarkers() {
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    const motifs = {
      OM: { frequence: 400, duree: 1, impulsions: [[0, 0.2], [0.5, 0.2]] },
      MM: { frequence: 1300, duree: 0.6, impulsions: [[0, 0.3], [0.4, 0.1]] },
      IM: { frequence: 3000, duree: 1, impulsions: Array.from({ length: 6 }, (_, i) => [i / 6, 0.08]) },
    };
    let actif = true, selection = null, source = null;
    const arreterSource = () => {
      if (!source) return;
      source.stop();
      source.disconnect();
      source = null;
    };
    const demarrer = () => {
      arreterSource();
      if (!actif || !selection || audio.state !== "running") return;
      const motif = motifs[selection], taux = audio.sampleRate;
      const tampon = audio.createBuffer(1, Math.round(taux * motif.duree), taux);
      const donnees = tampon.getChannelData(0);
      for (const [debut, duree] of motif.impulsions) {
        const premier = Math.round(debut * taux), fin = Math.round((debut + duree) * taux);
        for (let i = premier; i < fin; i++) {
          const enveloppe = Math.min(1, (i - premier) / (0.005 * taux), (fin - i) / (0.005 * taux));
          donnees[i] = 0.25 * enveloppe * Math.sin(2 * Math.PI * motif.frequence * (i - premier) / taux);
        }
      }
      source = audio.createBufferSource();
      source.buffer = tampon;
      source.loop = true;
      source.connect(audio.destination);
      source.start();
    };
    const lecteur = {
      selectionner(type) {
        if (type !== null && !Object.hasOwn(motifs, type)) throw new TypeError("Type de marker invalide");
        if (selection === type) return;
        selection = type;
        demarrer();
      },
      arreter() {
        if (!actif) return;
        actif = false;
        arreterSource();
        const fermeture = audio.close();
        if (fermeture && typeof fermeture.catch === "function") {
          fermeture.catch((erreur) => console.error("Impossible de fermer le contexte audio.", erreur));
        }
      },
    };
    let reprise;
    try {
      reprise = audio.state === "running" ? Promise.resolve() : audio.resume();
    } catch (erreur) {
      reprise = Promise.reject(erreur);
    }
    lecteur.pret = Promise.resolve(reprise).then(() => {
      if (!actif) return false;
      if (audio.state !== "running") throw new Error("Contexte audio bloqué");
      demarrer();
      return true;
    }).catch((erreur) => {
      if (!actif) return false;
      lecteur.arreter();
      throw erreur;
    });
    return lecteur;
  }

  root.Morse = { jouerEnBoucle, segments, jouerIdentifications, creerLecteurMarkers };
})(window);
