(function (root) {
  const SCENARIOS = [
    {
      id: "trajectoire",
      mode: "trajectoire",
      angle: 0,
      silhouette: "laterale",
      nom: { fr: "Montée et descente rectilignes uniformes", en: "Steady straight climb and descent" },
      description: {
        fr: "À vitesse constante, la portance est perpendiculaire à la trajectoire et équilibre la composante normale du poids. Déplacez le curseur pour passer de la descente à la montée.",
        en: "At constant speed, lift is perpendicular to the flight path and balances the normal component of weight. Move the slider from descent to climb.",
      },
    },
    {
      id: "plane",
      mode: "plane",
      angle: -6,
      silhouette: "laterale",
      nom: { fr: "Descente en vol plané", en: "Steady glide" },
      description: {
        fr: "Sans poussée et à vitesse constante, le poids fournit la composante qui équilibre la traînée. Faites varier la pente pour observer la finesse.",
        en: "Without thrust and at constant speed, weight provides the component that balances drag. Change the descent angle to observe the glide ratio.",
      },
    },
    {
      id: "virage",
      mode: "virage",
      angle: 0,
      silhouette: "face",
      nom: { fr: "Virage en palier", en: "Level turn" },
      description: {
        fr: "En virage coordonné en palier, la portance s’incline. Sa composante verticale équilibre le poids et sa composante horizontale fournit la force centripète.",
        en: "In a coordinated level turn, lift tilts. Its vertical component balances weight and its horizontal component provides centripetal force.",
      },
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = SCENARIOS;
  else root.FORCES_SCENARIOS = SCENARIOS;
})(typeof window !== "undefined" ? window : globalThis);
