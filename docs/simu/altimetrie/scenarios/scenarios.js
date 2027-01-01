(function (root) {
  root.ALTIMETRIE_PLANCHES = [
    {
      id: "calages", vue: "coupe",
      nom: { fr: "1 · Les calages : QFE, QNH, 1013", en: "1 · Settings: QFE, QNH, 1013" },
      description: {
        fr: "Trois avions volent à la même altitude réelle, mais leurs altimètres, calés différemment, n'indiquent pas la même chose : chacun mesure depuis sa propre surface de pression. Changez le QNH du jour, l'altitude ou tournez les boutons.",
        en: "Three aircraft fly at the same true altitude but their altimeters, set differently, disagree: each one measures from its own pressure surface. Change today's QNH, the altitude, or turn the knobs.",
      },
      elevationFt: 1090, qnh: 995, altitudeFt: 4000,
    },
    {
      id: "carte", vue: "carte",
      nom: { fr: "2 · Le QNH varie dans l'espace et le temps", en: "2 · QNH varies in space and time" },
      description: {
        fr: "Une tempête traverse la France. Lancez le temps, ou déplacez le point de mesure : l'altimètre posé au sol, qui n'a pas été recalé, indique une altitude fausse.",
        en: "A storm crosses France. Play the time or move the measuring point: the altimeter on the ground, which has not been reset, shows a wrong altitude.",
      },
      point: { lat: 45.786, lon: 3.169 }, t: -18,
    },
    {
      id: "vol", vue: "carte",
      nom: { fr: "3 · En vol : « haute vers basse, attention ! »", en: "3 · In flight: high to low, look out below" },
      description: {
        fr: "De Lyon vers Bordeaux, vers la dépression, le pilote tient 4500 ft avec le QNH du départ : il croit passer au-dessus des monts d'Auvergne, mais l'avion suit la surface isobare qui descend. Lancez le vol, puis recommencez en recalant en route.",
        en: "From Lyon to Bordeaux, towards the low, the pilot holds 4500 ft with the departure QNH: he expects to clear the Auvergne hills, but the aircraft follows a sinking pressure surface. Start the flight, then try again, resetting on the way.",
      },
      depart: { lat: 45.73, lon: 4.95 }, cap: 257, longueurNm: 230, vitesseKt: 120, acceleration: 300, altitudeFt: 4500, t: -12,
    },
  ];
})(typeof window !== "undefined" ? window : globalThis);
