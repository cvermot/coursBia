(function (root) {
  const fr = {
    title: "Simulateur radionavigation", scenario: "Scénario", help: "Aide et sources", usage: "Utilisation",
    helpPlane: "Glissez l'avion sur la carte ; utilisez sa poignée bleue, la molette ou le champ de cap pour l'orienter. Réglez la vitesse puis lancez le vol automatique. Les boutons sur la carte règlent le zoom ; les barres de défilement déplacent la vue.",
    helpVor: "Réglez la fréquence de la balise ; glissez verticalement le bouton OBS en bas à gauche du VOR, utilisez la molette sur l'instrument ou saisissez la route. Le DME indique la distance oblique. QDR est la radiale depuis la balise ; QDM est la direction opposée vers la balise. Nota : les VORTAC éventuellement présents sur les cartes sont présentés comme des VOR.",
    helpAdf: "ADF : l'aiguille indique le gisement de la balise NDB par rapport au nez de l'avion. La rose est fixe, réglable manuellement, ou synchronisée avec le cap en mode RMI. L'angle de gisement peut être tracé sur la carte dans le sens horaire depuis le nez. Choisissez une fréquence dans la liste ou « Autre fréquence » pour la saisir.",
    helpMap: "Le fond de carte peut être masqué sans cacher les balises, l'avion ni les tracés. Les récepteurs permettent d'afficher la radiale ou la distance au sol et la direction de la NDB ; le tracé d'un DME seul est en pointillés.",
    helpModel: "Modèle simplifié : le nord de la carte est pris pour le nord magnétique. Les distances DME tiennent compte de l'altitude des balises. La portée VOR/DME est approximée à partir de la hauteur de l'avion au-dessus de la balise, sans masque de relief. Les NDB sont reçus sur toute la carte, sans effets météorologiques. Ces indications ne sont pas utilisables pour la navigation réelle.",
    helpOrder: "Pour réordonner les instruments, glissez leur poignée ⋮⋮ sur l'autre ensemble, ou cliquez dessus.",
    courses: "Cours", courseLinks: '<a href="../cours/">Supports du cours BIA</a> · <a href="../cours/permalink/chap-nav-vor.html">VOR</a> · <a href="../cours/permalink/chap-nav-ndb.html">NDB</a>',
    sources: "Sources graphiques", sourceLinks: '<ul><li>Carte France : extrait IGN OACI 1/500 000 édition 2026, <a href="https://cartes.gouv.fr/explorer-les-cartes/?l=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN-OACI$GEOPORTAIL:OGC:WMTS(1;1;1;0)">Cartes.gouv.fr</a>, tous droits réservés.</li><li>Carte USA : extrait de Sectional Aeronautical Raster Charts, édition Dec 24 2026 <a href="https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/vfr/">FAA</a>, domaine public.</li><li>Carte Espagne : extrait de VFR500 charts LE1 North, édition 2025 <a href="https://aip.enaire.es/aip/CartasInsigniaImpresas-en.html">Enaire</a>, tous droits reservés.</li><li>Silhouette : extrait du <a href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak">Pilot\'s Handbook of Aeronautical Knowledge</a> (FAA, chapitre 16).</li><li>Instruments : SVG adaptés de <a href="https://github.com/marek-cel/QFlightinstruments">QFlightinstruments</a> de Marek Cel, licence MIT.</li></ul>Le présent simulateur est une création de Clément VERMOT-DESROCHES, réalisé en collaboration avec une IA. Il peut contenir des erreurs. Vous pouvez remonter tout bug ou faire des suggestions sur la <a href="https://github.com/cvermot/coursBia">page GitHub du projet</a>.',
    mapZoom: "Zoom de la carte", zoomOut: "Dézoomer", zoomIn: "Zoomer", fullView: "Vue entière", hideMap: "Masquer la carte", showMap: "Afficher la carte", map: "Carte de navigation",
    plane: "Avion", heading: "Cap", turnLeft: "Tourner à gauche", turnRight: "Tourner à droite", speed: "Vitesse sol", altitude: "Altitude", hi: "Conservateur de cap", altimeter: "Altimètre",
    moveVor: "Déplacer l'ensemble VOR-DME", moveAdf: "Déplacer l'ensemble ADF", moveFlight: "Déplacer le conservateur de cap et l'altimètre", moveHint: "Glisser ou cliquer pour changer l'ordre", turnPlane: "Tourner l'avion", obsHint: "Glisser vers le haut ou le bas pour régler l'OBS", roseHint: "Glisser verticalement pour régler la rose",
    bordeaux: "Zone de Bordeaux (VOR)", "tarbes-toulouse": "Zone de Tarbes-Toulouse (VOR & NDB)", avord: "Zone d'Avord (NDB)", washington: "Zone de Washington (VOR & NDB)",
    frequency: "Fréquence", otherFrequency: "Autre fréquence…", frequencyAria: "Fréquence {unit}", otherFrequencyAria: "Autre fréquence en {unit}",
    mode: "Mode", standard: "Standard", mobile: "Rose mobile", rmi: "RMI", rose: "Rose", modeHint: "Standard : rose fixe, lecture du gisement. Rose mobile : rose réglable manuellement. RMI : rose synchronisée avec le conservateur de cap.",
    morse: "Écouter l'indicatif (morse)", adfTrace: "Afficher la direction de la balise", angleTrace: "Afficher l'angle de gisement", vorTrace: "Afficher la radiale ou la distance au sol",
    qdHint: "QDR : route magnétique de la balise vers l'avion (radiale). QDM : route magnétique de l'avion vers la balise (QDR ± 180°).", dme: "DME (distance oblique)",
    groundDistance: "Distance au sol : {nm} NM = {km} km", noVor: "Aucune balise sur cette fréquence : flag.", outOfRange: "Balise hors de portée : flag.", dmeOnly: "DME seul : aucune indication VOR.", cone: "Flag : cône de silence ou perpendiculaire.",
    radial: "Radiale actuelle : {deg}° — {direction} la balise.", to: "vers (TO)", from: "depuis (FROM)", noAdf: "Aucune balise sur cette fréquence.", overhead: "Gisement indéterminé à la verticale de la balise.", bearing: "Gisement : {deg}°.",
    fly: "▶ Avancer", pause: "⏸ Pause", paused: "En pause. Vol sans vent, en temps réel.", boundary: "Limite de la carte atteinte : vol en pause.", invalidSpeed: "Saisir une vitesse sol valide supérieure ou égale à 1 kt.", flying: "Vol sans vent, en temps réel. Le déplacement manuel met le vol en pause.", tabHidden: "Onglet masqué : vol en pause.",
    order: "Ordre : {items}.", then: ", puis ", groupVor: "VOR-DME", groupAdf: "ADF", groupFlight: "conservateur de cap et altimètre",
  };
  const en = {
    title: "Radio navigation simulator", scenario: "Scenario", help: "Help and sources", usage: "Instructions",
    helpPlane: "Drag the aircraft on the map; use its blue handle, the mouse wheel or the heading field to turn it. Set the ground speed and start automatic flight. Map buttons control zoom; scrollbars move the view.",
    helpVor: "Select a beacon frequency. Drag the OBS knob at the lower left of the VOR vertically, use the mouse wheel over the instrument or enter a course. DME shows slant range. QDR is the radial from the beacon; QDM is the reciprocal direction to the beacon.",
    helpAdf: "ADF: the needle shows the NDB bearing relative to the aircraft's nose. The card is fixed, manually adjustable, or synchronized with heading in RMI mode. The relative bearing can be drawn clockwise from the nose on the map. Select a frequency from the list or choose Other frequency.",
    helpMap: "The map background can be hidden without hiding beacons, the aircraft or lines. The receivers can display the radial or ground distance and the direction to the NDB; a DME-only line is dashed.",
    helpModel: "Simplified model: map north is treated as magnetic north. DME distances account for beacon altitude. VOR/DME range is approximated from aircraft height above the beacon, without terrain masking. The Tarbes–Toulouse map scale is approximate. NDBs are received throughout the map without weather effects. Do not use these indications for real navigation.",
    helpOrder: "To reorder instruments, drag their ⋮⋮ handle onto another group, or click it.",
    courses: "Course (french only)", courseLinks: '<a href="../index.html">BIA course materials (French)</a> · <a href="https://github.com/cvermot/coursBia/releases/latest/download/seance8_CartographieNavigation_handout.pdf">Charts and navigation (French)</a>',
    sources: "Graphic sources", sourceLinks: 'Map: IGN ICAO 1:500,000 chart extract, <a href="https://www.geoportail.gouv.fr/carte?l0=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN-OACI::GEOPORTAIL:OGC:WMTS(1)&amp;permalink=yes">SIA / Géoportail</a>, all rights reserved. Aircraft: from the <a href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak">Pilot\'s Handbook of Aeronautical Knowledge</a> (FAA, chapter 16). Instruments: SVGs adapted from <a href="https://github.com/marek-cel/QFlightinstruments">QFlightinstruments</a> by Marek Cel, MIT licence.',
    mapZoom: "Map zoom", zoomOut: "Zoom out", zoomIn: "Zoom in", fullView: "Full view", hideMap: "Hide map", showMap: "Show map", map: "Navigation map",
    plane: "Aircraft", heading: "Heading", turnLeft: "Turn left", turnRight: "Turn right", speed: "Ground speed", altitude: "Altitude", hi: "Heading indicator", altimeter: "Altimeter",
    moveVor: "Move VOR-DME group", moveAdf: "Move ADF group", moveFlight: "Move heading indicator and altimeter", moveHint: "Drag or click to change order", turnPlane: "Turn aircraft", obsHint: "Drag up or down to adjust OBS", roseHint: "Drag vertically to adjust the card",
    bordeaux: "Bordeaux area (VOR)", "tarbes-toulouse": "Tarbes-Toulouse area (VOR & NDB)", avord: "Avord area (NDB)", washington: "Washington area (VOR & NDB)",
    frequency: "Frequency", otherFrequency: "Other frequency…", frequencyAria: "Frequency {unit}", otherFrequencyAria: "Other frequency in {unit}",
    mode: "Mode", standard: "Standard", mobile: "Movable card", rmi: "RMI", rose: "Card", modeHint: "Standard: fixed card, reads relative bearing. Movable card: manually adjustable. RMI: card synchronized with the heading indicator.",
    morse: "Play identification (Morse)", adfTrace: "Show direction to beacon", angleTrace: "Show relative bearing angle", vorTrace: "Show radial or ground distance",
    qdHint: "QDR: magnetic bearing from the beacon to the aircraft (radial). QDM: magnetic bearing from the aircraft to the beacon (QDR ± 180°).", dme: "DME (slant range)",
    groundDistance: "Ground distance: {nm} NM = {km} km", noVor: "No beacon on this frequency: flag.", outOfRange: "Beacon out of range: flag.", dmeOnly: "DME only: no VOR indication.", cone: "Flag: cone of silence or perpendicular sector.",
    radial: "Current radial: {deg}° — {direction} the beacon.", to: "to (TO)", from: "from (FROM)", noAdf: "No beacon on this frequency.", overhead: "Relative bearing undefined directly over the beacon.", bearing: "Relative bearing: {deg}°.",
    fly: "▶ Fly", pause: "⏸ Pause", paused: "Paused. Real-time flight without wind.", boundary: "Map boundary reached: flight paused.", invalidSpeed: "Enter a valid ground speed of at least 1 kt.", flying: "Real-time flight without wind. Moving the aircraft manually pauses flight.", tabHidden: "Tab hidden: flight paused.",
    order: "Order: {items}.", then: ", then ", groupVor: "VOR-DME", groupAdf: "ADF", groupFlight: "heading indicator and altimeter",
  };
  let langue = "fr";
  function t(key, params = {}) {
    const text = (langue === "en" ? en : fr)[key];
    if (text === undefined) throw new Error(`Missing translation: ${langue}.${key}`);
    return text.replace(/\{(\w+)\}/g, (_, name) => params[name]);
  }
  function appliquer(parent = document) {
    parent.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    parent.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    for (const attr of ["title", "aria-label"]) {
      parent.querySelectorAll(`[data-i18n-${attr}]`).forEach((el) => el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`))));
    }
  }
  root.I18n = { t, appliquer, definir: (value) => { langue = value === "en" ? "en" : "fr"; }, langue: () => langue };
})(window);
