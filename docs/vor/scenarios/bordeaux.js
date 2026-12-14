// Scénario = une carte + ses balises. Pour un nouveau scénario (ex. 2 VOR pour illustrer
// les recoupements), copier ce fichier, adapter les champs et l'enregistrer dans VOR_SCENARIOS
// puis le référencer dans index.html : l'interface crée un récepteur VOR/DME par balise.
(window.VOR_SCENARIOS = window.VOR_SCENARIOS || []).push({
  id: "bordeaux",
  nom: "Zone de Bordeaux (1 VOR)",
  carte: { image: "img/carteNavigationZoneBordeaux.png", largeurPx: 2044, hauteurPx: 1227, largeurKm: 168 },
  // Pas de déclinaison magnétique : le haut de la carte est pris comme le nord magnétique.
  balises: [
    {
      id: "BMC",
      nom: "Bordeaux-Mérignac",
      x: 961, y: 756, // pixels sur l'image
      frequence: 113.75, // MHz
      indicatif: "BMC",
      altitudeM: 50 // altitude de la balise (pour le DME oblique)
    }
  ],
  depart: { x: 1250, y: 520, capDeg: 270, altitudeFt: 3000 },
  frequenceParDefaut: [113.75] // une entrée par récepteur ; sinon la fréquence de la balise correspondante
});
