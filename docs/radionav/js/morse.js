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

  root.Morse = { jouerEnBoucle, segments };
})(window);
