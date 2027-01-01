(function (root) {
  // Planches : les grandeurs non étudiées (vent, dm, deviation à false) sont mises à zéro et masquées.
  const planches = [
    {
      id: "cv-cm", vent: false, dm: true, deviation: false, instruments: true,
      nom: { fr: "1 · Cap vrai et cap magnétique", en: "1 · True and magnetic heading" },
      description: {
        fr: "Sans vent ni déviation : le nord magnétique est décalé du nord vrai de la déclinaison Dm. Cm = Cv − Dm.",
        en: "No wind, no deviation: magnetic north is offset from true north by the variation. MH = TH − Var.",
      },
    },
    {
      id: "cv-cm-cc", vent: false, dm: true, deviation: true, instruments: true,
      nom: { fr: "2 · Cap vrai, magnétique et compas", en: "2 · True, magnetic and compass heading" },
      description: {
        fr: "Les masses métalliques et l'électricité de l'avion dévient le compas. Cm = Cv − Dm puis Cc = Cm − d.",
        en: "Metal and electrical currents on board disturb the compass. MH = TH − Var, then CH = MH − Dev.",
      },
    },
    {
      id: "rv-cv", vent: true, dm: false, deviation: false, instruments: true,
      nom: { fr: "3 · Route vraie et cap vrai (vent)", en: "3 · True track and true heading (wind)" },
      description: {
        fr: "Le vent fait dériver l'avion : il faut mettre le nez « dans le vent » pour suivre la route. X = Rv − Cv.",
        en: "Wind makes the aircraft drift: point the nose into the wind to hold the track. Drift = TT − TH.",
      },
    },
    {
      id: "complet", vent: true, dm: true, deviation: true, instruments: true,
      nom: { fr: "4 · Vue complète", en: "4 · Full view" },
      description: {
        fr: "Toute la chaîne : Rv → (dérive) → Cv → (déclinaison) → Cm → (déviation) → Cc.",
        en: "The whole chain: TT → (drift) → TH → (variation) → MH → (deviation) → CH.",
      },
    },
  ];
  // Défilement des années (bouton « Temps ») : finesse et vitesse.
  planches.defilement = {
    pasParAn: 5, // images calculées par année
    anneesParSeconde: 5,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = planches;
  else root.CAPROUTE_PLANCHES = planches;
})(typeof window !== "undefined" ? window : globalThis);
