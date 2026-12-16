// Scénario = une carte + ses balises. Pour un nouveau scénario (ex. 2 VOR pour illustrer
// les recoupements), copier ce fichier, adapter les champs et l'enregistrer dans VOR_SCENARIOS
// puis le référencer dans index.html : le récepteur unique s'accorde sur les fréquences des balises.
(window.VOR_SCENARIOS = window.VOR_SCENARIOS || []).push({
  id: "bordeaux",
  nom: "Zone de Bordeaux (VOR)",
  nomEn: "Bordeaux area (VOR)",
  carte: { image: "img/carteNavigationZoneBordeaux.png", largeurPx: 2044, hauteurPx: 1227, largeurKm: 168 },
  // Pas de déclinaison magnétique : le haut de la carte est pris comme le nord magnétique.
  balises: [
    {
      id: "BMC",
      type: "VOR-DME",
      nom: "Bordeaux-Mérignac",
      x: 961, y: 756, // pixels sur l'image
      frequence: 113.75, // MHz
      indicatif: "BMC",
      altitudeM: 161 * 0.3048 // altitude du DME en ft AMSL, convertie en mètres
    }
  ],
  depart: { x: 1250, y: 520, capDeg: 270, altitudeFt: 3000 },
  altitudeMaxFt: 30000,
  frequenceParDefaut: 113.75 // sinon la fréquence de la première balise
});
