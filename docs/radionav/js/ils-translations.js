(function (root) {
  const fr = {
    pageTitle: "Simulateur d'approche ILS — Cours BIA",
    title: "Simulateur d'approche ILS", approach: "Approche", help: "Aide et sources", usage: "Utilisation",
    helpPlane: "Déplacez l'avion sur la carte ou sur le profil. Le vol sans vent utilise une vitesse sol égale à la vitesse indiquée. La pente est positive en descente ; le variomètre affiche une vitesse verticale négative en descente.",
    helpModel: "Le modèle est simplifié et ne doit pas être utilisé pour la navigation réelle. Le relief et les masques radio ne sont pas simulés.",
    helpGuidance: "Le guidage automatique est pédagogique : il ajuste progressivement cap et taux de descente. L'exagération amplifie uniquement l'affichage des écarts, sans modifier la position réelle ni les instruments.",
    helpLanding: "Au contact de la piste, l'avion ralentit automatiquement jusqu'à l'arrêt ; un contact hors piste interrompt la simulation. Les markers éventuellement configurés allument leurs voyants ; leur son est facultatif.",
    courses: "Cours",
    courseLinks: '<a href="../cours/">Supports du cours BIA</a>',
    sources: "Sources graphiques",
    sourceLinks: `<ul>
      <li>Carte France : extrait IGN OACI 1/500 000, édition 2026, <a href="https://cartes.gouv.fr/explorer-les-cartes/?l=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN-OACI$GEOPORTAIL:OGC:WMTS(1;1;1;0)">Cartes.gouv.fr</a>, tous droits réservés.</li>
      <li>Approches françaises : extraits IAC du <a href="https://www.sia.aviation-civile.gouv.fr/">SIA</a>, cycle AIRAC du 26 novembre 2026 ; information aéronautique militaire : <a href="https://www.dircam.dsae.defense.gouv.fr/">DIRCAM</a>.</li>
      <li>Carte et approche américaines : documents <a href="https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/">FAA</a>, carte ILS 19R de 2024, domaine public.</li>
      <li>Silhouette vue de dessus : extrait du <a href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak">Pilot's Handbook of Aeronautical Knowledge</a> (FAA, chapitre 16).</li>
      <li>Instruments : SVG adaptés de <a href="https://github.com/marek-cel/QFlightinstruments">QFlightInstruments</a> de Marek Cel, licence MIT.</li>
      </ul>Ce simulateur a été créé par Clément VERMOT-DESROCHES en collaboration avec une IA. Il peut contenir des erreurs. Signalez les erreurs ou faites des suggestions sur la <a href="https://github.com/cvermot/coursBia">page GitHub du projet</a>.`,
    fullscreen: "Pour agrandir la simulation, appuyez sur F11 pour passer en plein écran.",
    calibrationMissing: "Simulation indisponible : le calage des cartes et des profils reste à établir.",
    profile: "Profil de l'approche", moveProfile: "Déplacer l'avion sur le profil",
    zoomOut: "Dézoomer", zoomIn: "Zoomer", fullView: "Vue entière", map: "Carte de l'approche", moveMap: "Déplacer l'avion sur la carte",
    reset: "Réinitialiser", factor: "Facteur de simulation", guidance: "Guidage automatique vers l'axe et le plan",
    exaggerate: "Exagérer les écarts des silhouettes ×3", markerLights: "Voyants des markers",
    vsi: "Variomètre", asi: "Anémomètre", hi: "Conservateur de cap", altimeter: "Altimètre",
    flightControls: "Commandes de vol", airspeed: "Vitesse indiquée", descentRate: "Taux de descente",
    linkHint: "Lier vitesse et taux pour conserver la pente", heading: "Cap", altitude: "Altitude", descentAngle: "Pente de descente",
    beaconAudio: "Écoute des balises", ilsIdent: "Indicatif ILS", vorIdent: "Indicatif VOR",
    obsHint: "Glisser vers le haut ou le bas pour régler l’OBS",
    fly: "▶ Avancer", pause: "⏸ Pause", paused: "En pause", flying: "Vol sans vent",
    mapBoundary: "Fin de simulation : limite atteinte", stopped: "Avion arrêté sur la piste",
    rollout: "Roulage : décélération automatique", offRunway: "Fin de simulation : atterrissage hors piste",
    runwayExit: "Fin de simulation : sortie de piste", tabHidden: "Onglet masqué : vol en pause",
    markerReceived: "{type} reçu", markerOff: "{type} éteint", noMarkers: "Aucun marker pour cette approche.",
    showMap: "Afficher la carte VFR", hideMap: "Masquer la carte VFR",
    linkImpossible: "À pente constante, ce taux ne permet pas une vitesse comprise entre 1 et 235 kt.",
    audioUnavailable: "Lecture audio impossible : vérifiez les autorisations du navigateur.",
    audioError: "Lecture audio impossible : {message}",
    groundApproach: "Approche du seuil à hauteur du sol",
    invalidInput: "Corriger la valeur saisie", invalidRate: "Corriger le taux de descente", invalidFactor: "Corriger le facteur de simulation",
  };
  const en = {
    pageTitle: "ILS approach simulator — BIA course",
    title: "ILS approach simulator", approach: "Approach", help: "Help and sources", usage: "Instructions",
    helpPlane: "Move the aircraft on the map or profile. In windless flight, ground speed equals indicated airspeed. The descent angle is positive in descent; the vertical speed indicator shows a negative vertical speed in descent.",
    helpModel: "This simplified model must not be used for real navigation. Terrain and radio shielding are not simulated.",
    helpGuidance: "Automatic guidance is educational: it gradually adjusts heading and descent rate. Exaggeration only amplifies the displayed deviations, without changing the actual position or instruments.",
    helpLanding: "On runway contact, the aircraft automatically slows to a stop; contact outside the runway ends the simulation. Any configured markers illuminate their lights; sound is optional.",
    courses: "Course materials (French only)",
    courseLinks: '<a href="../cours/">BIA course materials (French)</a>',
    sources: "Graphic sources",
    sourceLinks: `<ul>
      <li>France map: extract from the 2026 IGN 1:500,000 ICAO chart, <a href="https://cartes.gouv.fr/explorer-les-cartes/?l=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN-OACI$GEOPORTAIL:OGC:WMTS(1;1;1;0)">Cartes.gouv.fr</a>, all rights reserved.</li>
      <li>French approaches: IAC extracts from <a href="https://www.sia.aviation-civile.gouv.fr/">SIA</a>, AIRAC cycle of 26 November 2026; military aeronautical information: <a href="https://www.dircam.dsae.defense.gouv.fr/">DIRCAM</a>.</li>
      <li>US map and approach: <a href="https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/">FAA</a> documents, 2024 ILS 19R chart, public domain.</li>
      <li>Top-view silhouette: from the <a href="https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak">Pilot's Handbook of Aeronautical Knowledge</a> (FAA, chapter 16).</li>
      <li>Instruments: SVGs adapted from <a href="https://github.com/marek-cel/QFlightinstruments">QFlightInstruments</a> by Marek Cel, MIT licence.</li>
      </ul>This simulator was created by Clément VERMOT-DESROCHES in collaboration with an AI. It may contain errors. Report errors or make suggestions on the <a href="https://github.com/cvermot/coursBia">project GitHub page</a>.`,
    fullscreen: "To enlarge the simulation, press F11 to enter full screen.",
    calibrationMissing: "Simulation unavailable: map and profile calibration remains to be established.",
    profile: "Approach profile", moveProfile: "Move the aircraft on the profile",
    zoomOut: "Zoom out", zoomIn: "Zoom in", fullView: "Full view", map: "Approach map", moveMap: "Move the aircraft on the map",
    reset: "Reset", factor: "Simulation factor", guidance: "Automatic guidance to the localizer and glide path",
    exaggerate: "Exaggerate aircraft deviations ×3", markerLights: "Marker lights",
    vsi: "Vertical speed indicator", asi: "Airspeed indicator", hi: "Heading indicator", altimeter: "Altimeter",
    flightControls: "Flight controls", airspeed: "Indicated airspeed", descentRate: "Descent rate",
    linkHint: "Link airspeed and rate to maintain the descent angle", heading: "Heading", altitude: "Altitude", descentAngle: "Descent angle",
    beaconAudio: "Beacon audio", ilsIdent: "ILS identification", vorIdent: "VOR identification",
    obsHint: "Drag up or down to adjust the OBS",
    fly: "▶ Fly", pause: "⏸ Pause", paused: "Paused", flying: "Flight without wind",
    mapBoundary: "Simulation ended: map boundary reached", stopped: "Aircraft stopped on the runway",
    rollout: "Rollout: automatic deceleration", offRunway: "Simulation ended: landing off the runway",
    runwayExit: "Simulation ended: runway excursion", tabHidden: "Tab hidden: flight paused",
    markerReceived: "{type} received", markerOff: "{type} off", noMarkers: "No markers for this approach.",
    showMap: "Show VFR map", hideMap: "Hide VFR map",
    linkImpossible: "At a constant descent angle, this rate cannot produce a speed between 1 and 235 kt.",
    audioUnavailable: "Audio playback unavailable: check browser permissions.",
    audioError: "Audio playback unavailable: {message}",
    groundApproach: "Approaching the threshold at ground level",
    invalidInput: "Correct the entered value", invalidRate: "Correct the descent rate", invalidFactor: "Correct the simulation factor",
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
    for (const attr of ["title", "aria-label", "alt"]) {
      parent.querySelectorAll(`[data-i18n-${attr}]`).forEach((el) => el.setAttribute(attr, t(el.getAttribute(`data-i18n-${attr}`))));
    }
  }
  root.IlsI18n = { t, appliquer, definir: (value) => { langue = value === "en" ? "en" : "fr"; }, langue: () => langue };
})(window);
