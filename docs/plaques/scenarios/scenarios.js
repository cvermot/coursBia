(function (root) {
  // Réglages par défaut de chaque scénario, repris au chargement et à la réinitialisation :
  //   couleurs : "cheese" (gruyère) ou "gradient" (dégradé)
  //   fleches  : "tous" (une par trou), "pire" (pire cas) ou "aucune"
  //   plaques  : active (true/false) et bloquante (true/false)
  const scenarios = [
    {
      id: "bea",
      nom: { fr: "Incident BEA OE-INE", en: "BEA OE-INE incident" },
      description: {
        fr: "Exemple BEA — incident grave du 31 décembre 2022 à Bordeaux-Mérignac : approche interrompue devant un DR400 aligné sur le seuil.",
        en: "BEA example — serious incident on 31 December 2022 at Bordeaux-Mérignac: approach aborted ahead of a DR400 lined up at the runway threshold.",
      },
      couleurs: "cheese",
      fleches: "tous",
      plaques: [
        { fr: "Organisation des effectifs", en: "Staffing organization", active: true, bloquante: false },
        { fr: "Charge de fréquence", en: "Frequency workload", active: true, bloquante: false },
        { fr: "Surveillance de piste", en: "Runway monitoring", active: true, bloquante: false },
        { fr: "Clairance d'atterrissage", en: "Landing clearance", active: true, bloquante: false },
        { fr: "Vigilance des équipages", en: "Crew vigilance", active: true, bloquante: false },
      ],
    },
    {
      id: "vierge",
      nom: { fr: "Scénario vierge", en: "Blank scenario" },
      description: { fr: "Créez votre propre scénario en ajoutant des plaques.", en: "Create your own scenario by adding plates." },
      couleurs: "cheese",
      fleches: "tous",
      plaques: [],
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = scenarios;
  else root.PLAQUES_SCENARIOS = scenarios;
})(typeof window !== "undefined" ? window : globalThis);
