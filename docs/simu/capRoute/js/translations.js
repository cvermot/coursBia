(function (root) {
  const textes = {
    fr: {
      pageTitle: "Caps et routes — Cours BIA", title: "Caps et routes", plate: "Planche",
      help: "Aide et sources", usage: "Utilisation", courses: "Cours", modelLimits: "Limites du modèle", sources: "Sources",
      helpUse: "Choisissez une planche puis réglez la route, les vitesses, le vent, la déclinaison et la déviation. Le cap est calculé pour tenir la route demandée. Faites glisser l'avion sur la carte, puis lancez le vol ou le défilement des années. Le bouton ⛶ de la carte l'affiche en plein écran, avec les commandes de vol et de temps et un onglet Instruments.",
      enterFullscreen: "Carte en plein écran", exitFullscreen: "Quitter le plein écran",
      helpHi: "Le conservateur de cap est un gyroscope : ici sans précession. Il est calé sur le cap magnétique au départ ; en vol, la déclinaison change mais lui ne la « voit » pas. Glissez verticalement le bouton en bas à gauche, utilisez la molette ou les flèches du clavier pour le régler. Recaler le réaligne sur le cap magnétique (en pratique : compas corrigé de la déviation). Sur la planche 3, déclinaison et déviation sont nulles : le compas et le conservateur calé indiquent le cap vrai. La carte de déviation indique la correction à ajouter au cap magnétique pour obtenir le cap compas : −d.",
      helpMap: "Lignes d'égale déclinaison (isogones) : rouge = Est (positive), bleu = Ouest (négative), vert = 0° (ligne agonique). La carte montre toujours le modèle à la date choisie, même si la déclinaison du calcul est fixée à la main.",
      helpCourses: "Voir la navigation dans les <a href=\"https://brevet.initiation.aero/cours/\">cours du BIA</a>.",
      helpModel: "Vent uniforme (aucune rotation avec l'altitude ou la position), pas de précession du gyroscope, pas d'erreurs du compas en virage ou en accélération, route à cap vrai constant (loxodromie), altitude 0, temps fixe pendant le vol. Harmoniques limitées au degré 12. Près des pôles magnétiques les isogones ne sont pas tracées.",
      helpSources: "Déclinaison : <a href=\"https://www.ncei.noaa.gov/products/world-magnetic-model\">WMM (NOAA/NCEI, BGS)</a> depuis 2025 et <a href=\"https://www.ncei.noaa.gov/products/international-geomagnetic-reference-field\">IGRF-14 (IAGA)</a> de 1900 à 2025, calculés par <a href=\"https://github.com/cmweiss/geomagJS\">geomagJS</a> (LGPL-3). Carte : <a href=\"https://leafletjs.com\">Leaflet</a>, protomaps-leaflet, © <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>.",
      params: "Réglages", speed: "Vitesse propre", track: "Route vraie Rv", windSpeed: "Vitesse du vent", windDir: "Vent venant du",
      variation: "Déclinaison Dm", model: "Modèle (WMM/IGRF)", fixed: "Valeur fixe", deviation: "Déviation d", table: "Tableau de correction",
      eastPositive: "Est +, Ouest −", chain: "Chaîne des caps", gs: "Vitesse sol", drift: "Dérive X",
      trueTrack: "Route vraie Rv", trueHeading: "Cap vrai Cv", magHeading: "Cap magnétique Cm", compassHeading: "Cap compas Cc",
      variationShort: "Déclinaison Dm", deviationShort: "Déviation d",
      instruments: "Instruments", hi: "Conservateur de cap", compass: "Compas magnétique", reset: "Recaler",
      hiOkmagnetic: "Calé sur le cap magnétique", hiGapmagnetic: "Écart avec le cap magnétique : {e}",
      hiOktrue: "Calé sur le cap vrai", hiGaptrue: "Écart avec le cap vrai : {e}",
      hiKnob: "Régler le conservateur : glisser verticalement ou utiliser les flèches",
      cardTitle: "Carte de déviation", cardFor: "Cm", cardCorrection: "−d", editTable: "Modifier le tableau (déviation d en degrés)",
      impossible: "Route impossible à tenir : vent trop fort pour la vitesse propre.",
      map: "Carte", year: "Année", playTime: "▶ Temps", playFlight: "▶ Vol", pause: "⏸ Pause", restart: "Revenir au départ",
      acceleration: "Accélération", world: "Vue monde", france: "Vue France", follow: "Centrer sur l'avion", showLines: "Isogones",
      interval: "Isogones tous les {i}°", east: "Est (+)", west: "Ouest (−)", zero: "0°",
      here: "À la position de l'avion ({m}) : Dm = {d}, soit {v} par an", flightTime: "Temps de vol : {t} · {n} NM",
      trueNorth: "Nord vrai", magNorth: "Nord magnétique", compassNorth: "Nord compas", heading: "Cap (vitesse propre)",
      ground: "Route (vitesse sol)", wind: "Vent", aircraft: "Avion (glisser pour le déplacer)", loadError: "Chargement impossible : {e}. La page doit être servie par HTTP.",
    },
    en: {
      pageTitle: "Headings and tracks — BIA course", title: "Headings and tracks", plate: "Board",
      help: "Help and sources", usage: "How to use", courses: "Course", modelLimits: "Model limits", sources: "Sources",
      helpUse: "Pick a board, then set track, speeds, wind, variation and deviation. The heading is computed to hold the requested track. Drag the aircraft on the map, then play the flight or the years. The ⛶ map button shows it full screen, with flight and time controls and an Instruments tab.",
      enterFullscreen: "Full screen map", exitFullscreen: "Exit full screen",
      helpHi: "The heading indicator is a gyroscope, here without precession. It starts aligned with the magnetic heading; in flight, variation changes but the gyro does not see it. Drag the lower-left knob vertically, use the mouse wheel or arrow keys to adjust it. Realign resets it to magnetic heading (in practice: compass corrected for deviation). On board 3, variation and deviation are zero, so the compass and the aligned heading indicator show true heading. The deviation card shows the correction to add to magnetic heading to obtain compass heading: −d.",
      helpMap: "Lines of equal variation (isogonals): red = East (positive), blue = West (negative), green = 0° (agonic line). The map always shows the model at the chosen date, even when variation is set manually.",
      helpCourses: "See navigation in the <a href=\"https://brevet.initiation.aero/cours/\">BIA course</a> (in French).",
      helpModel: "Uniform wind (no change with altitude or position), no gyro precession, no compass turning/acceleration errors, constant true course (rhumb line), altitude 0, fixed date during flight. Harmonics limited to degree 12. No isogonals near the magnetic poles.",
      helpSources: "Variation: <a href=\"https://www.ncei.noaa.gov/products/world-magnetic-model\">WMM (NOAA/NCEI, BGS)</a> from 2025 and <a href=\"https://www.ncei.noaa.gov/products/international-geomagnetic-reference-field\">IGRF-14 (IAGA)</a> from 1900 to 2025, computed by <a href=\"https://github.com/cmweiss/geomagJS\">geomagJS</a> (LGPL-3). Map: <a href=\"https://leafletjs.com\">Leaflet</a>, protomaps-leaflet, © <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>.",
      params: "Settings", speed: "True airspeed", track: "True track TT", windSpeed: "Wind speed", windDir: "Wind from",
      variation: "Variation", model: "Model (WMM/IGRF)", fixed: "Fixed value", deviation: "Deviation", table: "Correction card",
      eastPositive: "East +, West −", chain: "Heading chain", gs: "Ground speed", drift: "Drift",
      trueTrack: "True track TT", trueHeading: "True heading TH", magHeading: "Magnetic heading MH", compassHeading: "Compass heading CH",
      variationShort: "Variation", deviationShort: "Deviation",
      instruments: "Instruments", hi: "Heading indicator", compass: "Magnetic compass", reset: "Realign",
      hiOkmagnetic: "Aligned with magnetic heading", hiGapmagnetic: "Offset from magnetic heading: {e}",
      hiOktrue: "Aligned with true heading", hiGaptrue: "Offset from true heading: {e}",
      hiKnob: "Adjust heading indicator: drag vertically or use arrow keys",
      cardTitle: "Deviation card", cardFor: "MH", cardCorrection: "−d", editTable: "Edit the card (deviation d in degrees)",
      impossible: "Track cannot be held: wind too strong for this airspeed.",
      map: "Map", year: "Year", playTime: "▶ Time", playFlight: "▶ Flight", pause: "⏸ Pause", restart: "Back to start",
      acceleration: "Time factor", world: "World view", france: "France view", follow: "Center on aircraft", showLines: "Isogonals",
      interval: "Isogonals every {i}°", east: "East (+)", west: "West (−)", zero: "0°",
      here: "At the aircraft ({m}): variation = {d}, changing {v} per year", flightTime: "Flight time: {t} · {n} NM",
      trueNorth: "True north", magNorth: "Magnetic north", compassNorth: "Compass north", heading: "Heading (airspeed)",
      ground: "Track (ground speed)", wind: "Wind", aircraft: "Aircraft (drag to move)", loadError: "Loading failed: {e}. The page must be served over HTTP.",
    },
  };
  let langue = "fr";
  const t = (cle, valeurs = {}) => (textes[langue][cle] ?? cle).replace(/\{(\w+)\}/g, (_, k) => valeurs[k]);
  root.CapRouteI18n = {
    t,
    langue: () => langue,
    definir(l) { langue = textes[l] ? l : "fr"; },
    appliquer() {
      document.title = t("pageTitle");
      document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
      document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    },
  };
})(window);
