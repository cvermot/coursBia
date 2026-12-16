(window.VOR_SCENARIOS = window.VOR_SCENARIOS || []).push({
  id: "avord",
  nom: "Zone d'Avord (NDB)",
  nomEn: "Avord area (NDB)",
  // Largeur approximative déduite des méridiens 0° et 1°E de la carte.
  carte: { image: "img/carteNavigationZoneAvord.png", largeurPx: 2095, hauteurPx: 1054, largeurKm: 123 },
  balises: [
    { type: "NDB", id: "AVD", x: 947, y: 422, frequence: 288.5, indicatif: "AVD" },
    { type: "NDB", id: "NV", x: 1447, y: 731, frequence: 394, indicatif: "NV" },
  ],
  depart: { x: 500, y: 680, capDeg: 45, altitudeFt: 3000 },
  altitudeMaxFt: 30000,
  frequenceParDefaut: 117.7,
  // mode : "standard", "mobile" ou "rmi" ; verrouille interdit le changement dans l'interface.
  adf: { mode: "standard", verrouille: false, frequenceParDefaut: 394 },
});
