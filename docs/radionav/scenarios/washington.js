(window.VOR_SCENARIOS = window.VOR_SCENARIOS || []).push({
  id: "washington",
  nom: "Zone de Washington (VOR & NDB)",
  nomEn: "Washington area (VOR & NDB)",
  carte: { image: "img/carteNavigationZoneWashington.png", largeurPx: 2211, hauteurPx: 1291, largeurKm: 198 },
  balises: [
    // Altitudes AMSL en ft, converties en mètres.
    { type: "VOR-DME", id: "LND", nom: "Linden", x: 381, y: 461, frequence: 114.3, indicatif: "LND", altitudeM: 2440 * 0.3048 },
    { type: "VOR-DME", id: "CSN", nom: "Casanova", x: 704, y: 743, frequence: 116.3, indicatif: "CSN", altitudeM: 445 * 0.3048 },
    { type: "VOR-DME", id: "AML", nom: "Armel", x: 1006, y: 372, frequence: 113.5, indicatif: "AML", altitudeM: 297 * 0.3048 },
    { type: "DME", id: "HEF", nom: "Manassas", x: 1051, y: 651, frequence: 115.65, indicatif: "HEF", altitudeM: 192 * 0.3048 },
    { type: "VOR-DME", id: "DCA", nom: "Washington", x: 1526, y: 495, frequence: 111.0, indicatif: "DCA", altitudeM: 9 * 0.3048 },
    { type: "VOR-DME", id: "ADW", nom: "Andrews", x: 1691, y: 554, frequence: 113.1, indicatif: "ADW", altitudeM: 263 * 0.3048 },
    { type: "VOR-DME", id: "BAL", nom: "Baltimore", x: 1889, y: 90, frequence: 115.1, indicatif: "BAL", altitudeM: 140 * 0.3048 },
    { type: "VOR-DME", id: "BRV", nom: "Brooke", x: 1205, y: 1131, frequence: 114.5, indicatif: "BRV", altitudeM: 145 * 0.3048 },
    { type: "NDB", id: "EZF", x: 1105, y: 1225, frequence: 237, indicatif: "EZF" },
    { type: "NDB", id: "MSQ", x: 658, y: 978, frequence: 351, indicatif: "MSQ" },
    { type: "NDB", id: "LUA", x: 108, y: 654, frequence: 245, indicatif: "LUA" },
    { type: "NDB", id: "GTN", x: 1441, y: 395, frequence: 323, indicatif: "GNT" },
  ],
  depart: { x: 1400, y: 400, capDeg: 270, altitudeFt: 3000 },
  altitudeMaxFt: 30000,
  frequenceParDefaut: 115.1,
  // mode : "standard", "mobile" ou "rmi" ; verrouille interdit le changement dans l'interface.
  adf: { mode: "standard", verrouille: false, frequenceParDefaut: 245 },
});
