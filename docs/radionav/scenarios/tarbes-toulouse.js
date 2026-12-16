(window.VOR_SCENARIOS = window.VOR_SCENARIOS || []).push({
  id: "tarbes-toulouse",
  nom: "Zone de Tarbes-Toulouse (VOR & NDB)",
  nomEn: "Tarbes-Toulouse area (VOR & NDB)",
  // Largeur approximative déduite des méridiens 0° et 1°E de la carte.
  carte: { image: "img/carteNavigationZoneTarbesToulouse.png", largeurPx: 1975, hauteurPx: 1132, largeurKm: 149 },
  balises: [
    // Altitudes AMSL en ft, converties en mètres.
    { type: "VOR", id: "LMB", nom: "Lembeye", x: 276, y: 633, frequence: 111.8, indicatif: "LMB", altitudeM: 964 * 0.3048 },
    { type: "VOR-DME", id: "TBO", nom: "Tarbes", x: 450, y: 830, frequence: 113.9, indicatif: "TBO", altitudeM: 1020 * 0.3048 },
    { type: "DME", id: "AGN", nom: "Agen", x: 1124, y: 13, frequence: 114.8, indicatif: "AGN", altitudeM: 868 * 0.3048 },
    { type: "VOR-DME", id: "TOU", nom: "Toulouse", x: 1688, y: 319, frequence: 117.7, indicatif: "TOU", altitudeM: 555 * 0.3048 },
    { type: "NDB", id: "TL", x: 348, y: 894, frequence: 321, indicatif: "TL" },
    { type: "NDB", id: "TLF", x: 1583, y: 443, frequence: 332, indicatif: "TLF" },
    { type: "NDB", id: "TW", x: 1386, y: 540, frequence: 406, indicatif: "TW" },
    { type: "NDB", id: "PO", x: 117, y: 855, frequence: 397, indicatif: "PO" },
    { type: "NDB", id: "LMT", x: 936, y: 265, frequence: 420, indicatif: "LMT" },
  ],
  depart: { x: 1400, y: 400, capDeg: 270, altitudeFt: 3000 },
  altitudeMaxFt: 30000,
  frequenceParDefaut: 117.7,
  // mode : "standard", "mobile" ou "rmi" ; verrouille interdit le changement dans l'interface.
  adf: { mode: "standard", verrouille: false, frequenceParDefaut: 397 },
});
