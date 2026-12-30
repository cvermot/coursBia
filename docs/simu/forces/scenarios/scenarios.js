(function (root) {
  const SCENARIOS = [
    {
      id: "montee",
      mode: "montee",
      angle: 12,
      silhouette: "laterale",
      nom: { fr: "Montée rectiligne uniforme", en: "Steady straight climb" },
      description: {
        fr: "L’avion monte à vitesse constante. La portance est perpendiculaire à la trajectoire : elle équilibre la composante normale du poids, et reste donc inférieure au poids total.",
        en: "The aircraft climbs at constant speed. Lift is perpendicular to the flight path: it balances the normal component of weight, so it is less than total weight.",
      },
    },
    {
      id: "descente",
      mode: "descente",
      angle: 12,
      silhouette: "laterale",
      nom: { fr: "Descente rectiligne uniforme", en: "Steady straight descent" },
      description: {
        fr: "En descente à vitesse constante, la poussée et la composante du poids dans le sens de la trajectoire équilibrent la traînée. La portance équilibre la composante normale du poids.",
        en: "In a steady descent at constant speed, thrust and the weight component along the flight path balance drag. Lift balances the normal component of weight.",
      },
    },
    {
      id: "virage",
      mode: "virage",
      angle: 60,
      silhouette: "face",
      nom: { fr: "Virage en palier à 60°", en: "Level turn at 60° bank" },
      description: {
        fr: "En virage coordonné en palier, la portance s’incline. Sa composante verticale équilibre le poids et sa composante horizontale fournit la force centripète.",
        en: "In a coordinated level turn, lift tilts. Its vertical component balances weight and its horizontal component provides centripetal force.",
      },
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = SCENARIOS;
  else root.FORCES_SCENARIOS = SCENARIOS;
})(typeof window !== "undefined" ? window : globalThis);
