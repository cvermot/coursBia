(window.VOR_SCENARIOS = window.VOR_SCENARIOS || []).push({
  id: "bilbao-pampelune",
  nom: "Zone de Bilbao-Pampelune (VOR & NDB)",
  nomEn: "Bilbao-Pamplona area (VOR & NDB)",
  // Largeur approximative déduite des méridiens 0° et 1°E de la carte.
  carte: { image: "img/carteNavigationBilbaoPampelune.png", largeurPx: 3765, hauteurPx: 1936, largeurKm: 250 },
  balises: [
    // Altitudes AMSL en ft, converties en mètres.
    { type: "VOR-DME", id: "SNR", nom: "Santander", x: 749, y: 219, frequence: 115.3, indicatif: "SNR", altitudeM: 164 * 0.3048 },
    { type: "NDB", id: "SA", x: 813, y: 244, frequence: 416, indicatif: "SA" },
    { type: "VOR-DME", id: "BLV", nom: "Bilbao", x: 1937, y: 454, frequence: 117.65, indicatif: "BLV", altitudeM: 141 * 0.3048 },
    { type: "NDB", id: "B", x: 1802, y: 341, frequence: 395, indicatif: "B" },
    { type: "VOR-DME", id: "SSN", nom: "San Sebastian", x: 3268, y: 419, frequence: 117.90, indicatif: "SSN", altitudeM: 804 * 0.3048 },
    { type: "NDB-DME", id: "HIG", x: 3306, y: 293, frequence: 328, indicatif: "HIG" },
    { type: "VOR-DME", id: "PPN", nom: "Pamplona", x: 3449, y: 1375, frequence: 112.30, indicatif: "PPN", altitudeM: 1890 * 0.3048 },
    { type: "VOR-DME", id: "PAP", nom: "San Sebastian", x: 3501, y: 1449, frequence: 113.55, indicatif: "PAP", altitudeM: 1890 * 0.3048 },
    { type: "NDB", id: "PP", x: 3424, y: 1154, frequence: 354, indicatif: "PP" },
    { type: "VOR-DME", id: "LPA", nom: "Logroño", x: 2688, y: 1845, frequence: 115.45, indicatif: "LPA", altitudeM: 1548 * 0.3048 },
    { type: "NDB", id: "EAG", x: 2706, y: 1861, frequence: 399, indicatif: "EAG" },
    { type: "VOR-DME", id: "VDF", nom: "Vitoria", x: 2191, y: 1152, frequence: 112.90, indicatif: "VDF", altitudeM: 1696 * 0.3048 },
    { type: "VOR-DME", id: "VRA", nom: "Vitoria", x: 2022, y: 1405, frequence: 116.60, indicatif: "VRA", altitudeM: 1870 * 0.3048 },
    { type: "NDB", id: "VTA", x: 2244, y: 1075, frequence: 345, indicatif: "VTA" },
    { type: "VOR-DME", id: "DGO", nom: "Domingo", x: 2009, y: 1869, frequence: 112.6, indicatif: "DGO", altitudeM: 2126 * 0.3048 },
    { type: "VOR-DME", id: "BTZ", nom: "Biarritz", x: 3650, y: 150, frequence: 114.15, indicatif: "BTZ", altitudeM: 233 * 0.3048 },
  ],
  depart: { x: 1400, y: 1000, capDeg: 335, altitudeFt: 3000 },
  altitudeMaxFt: 30000,
  frequenceParDefaut: 117.65,
  obsParDefaut: 225,
  // mode : "standard", "mobile" ou "rmi" ; verrouille interdit le changement dans l'interface.
  adf: { mode: "standard", verrouille: false, frequenceParDefaut: 416 },
});
