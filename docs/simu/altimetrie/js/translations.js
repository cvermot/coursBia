(function (root) {
  const textes = {
    fr: {
      pageTitle: "Altimétrie : QFE, QNH, 1013 — Cours BIA", title: "Altimétrie", plate: "Planche",
      help: "Aide et sources", usage: "Utilisation", notions: "À retenir", courses: "Cours", modelLimits: "Limites du modèle", sources: "Sources",
      helpUse: "Le bouton en bas à gauche de chaque altimètre règle le calage affiché dans la fenêtre : glisser verticalement, molette, ou flèches du clavier (Page haut/bas : 10 hPa).",
      helpPlates: "① Coupe verticale : trois avions à la même altitude réelle, trois calages. ② Carte : la pression au niveau de la mer (QNH) change d'un lieu à l'autre et au fil du temps ; déplacez le point de mesure. ③ Vol : déplacez l'avion, tirez la pointe du vecteur pour orienter et allonger la route, puis lancez le vol. Le pilote tient l'altitude indiquée.",
      helpNotions: "Calé au <b>QFE</b>, l'altimètre indique la hauteur au-dessus de l'aérodrome (0 au sol). Calé au <b>QNH</b>, il indique l'altitude au-dessus de la mer (l'altitude de l'aérodrome au sol). Calé à <b>1013,25 hPa</b>, il indique l'altitude-pression (niveaux de vol). 1 hPa ≈ 28 ft (8,5 m) près du sol. En allant d'une haute vers une basse pression sans recaler, l'avion descend réellement alors que l'altimètre ne bouge pas.",
      helpCourses: "Voir l'altimètre dans les <a href=\"https://brevet.initiation.aero/cours/\">cours du BIA</a>.",
      helpModel: "1 hPa = 28 ft à toute altitude et effet de la température ignoré. La dépression est fictive. La règle affichée (1013 au-dessus de 3000 ft ASFC) est simplifiée : en réalité, suivre l'AIP (altitude de transition, 5000 ft par défaut, niveaux VFR à partir du FL35). Le relief est échantillonné le long de la route : un sommet étroit peut être écrêté sur les longues routes. Ne pas utiliser pour la navigation réelle.",
      helpSources: "Relief : MNT au format COG lu avec <a href=\"https://geotiffjs.github.io\">geotiff.js</a>. Carte : <a href=\"https://leafletjs.com\">Leaflet</a>, protomaps-leaflet, © <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>.",
      fullscreen: "Pour agrandir la simulation, appuyez sur F11 pour passer en plein écran.",
      enterFullscreen: "Carte en plein écran", exitFullscreen: "Quitter le plein écran", instruments: "Altimètre",
      qnhDay: "QNH du jour (à l'aérodrome)", planesAlt: "Altitude réelle des 3 avions", resetAll: "Recaler les 3 altimètres",
      qfeName: "Calage QFE", qnhName: "Calage QNH", stdName: "Calage standard",
      qfeReads: "hauteur au-dessus de l'aérodrome", qnhReads: "altitude au-dessus de la mer", stdReads: "altitude-pression (niveau de vol)",
      setting: "Calage", indicated: "indique", expected: "attendu {v} hPa", outOfDate: "calage à revoir",
      aerodrome: "Aérodrome de Clermont-Ferrand, {e} ft", sea: "Mer", seaLevel: "Niveau de la mer (altitude 0)", surface: "Surface {p} hPa", knob: "Calage de l'altimètre (hPa)",
      time: "Temps", playTime: "▶ Temps", playFlight: "▶ Vol", pause: "⏸ Pause", restart: "Revenir au départ", france: "Vue France", follow: "Centrer",
      timeValue: "{s}{h} h", timeHint: "0 h : centre de la dépression sur le centre de la France",
      acceleration: "Accélération", heading: "Route", length: "Longueur", speed: "Vitesse sol", altitudeAmsl: "Altitude (mer)",
      setQnh: "Caler au QNH local", setStd: "Caler 1013", setNow: "Caler sur le QNH actuel du point",
      point: "Point de mesure (glisser)", aircraft: "Avion (glisser pour le déplacer)", vectorEnd: "Bout de la route (tirer pour orienter et allonger)",
      low: "D", localQnh: "QNH local", elevation: "Altitude du sol", reading: "Altimètre posé au sol", drift: "Erreur de l'altimètre",
      barogram: "Évolution du QNH au point de mesure (cliquer pour changer l'heure)", isobars: "Isobares tous les 5 hPa ; pointillés orange : 1013,25 hPa",
      profile: "Coupe le long de la route", distance: "Distance (NM)", info: "Informations", ground: "Relief sous l'avion",
      heightGround: "Hauteur / sol (ASFC)", heightSea: "Altitude / mer (AMSL)", indicatedAlt: "Altitude indiquée (tenue)", flightLevel: "Niveau de vol", flown: "Distance parcourue",
      lineSetting: "Surface du calage ({p} hPa)", lineStd: "Surface 1013,25 hPa", linePath: "Trajectoire suivie", line3000: "Sol + 3000 ft", lineIso: "Autres surfaces isobares", terrain: "Relief (MNT)",
      loading: "Chargement du relief…", demError: "Relief indisponible : {e}", outside: "Relief inconnu hors de l'emprise du MNT",
      collision: "⚠ Collision avec le relief !", passerStandard: "Au-dessus de 3000 ft ASFC : caler 1013 hPa.", calerQnh: "Sous 3000 ft ASFC : caler le QNH local.", arrived: "Fin de la route.",
      altimeterGround: "Altimètre au sol", altimeterPlane: "Altimètre de l'avion",
    },
    en: {
      pageTitle: "Altimetry: QFE, QNH, 1013 — BIA course", title: "Altimetry", plate: "Board",
      help: "Help and sources", usage: "How to use", notions: "Key points", courses: "Course", modelLimits: "Model limits", sources: "Sources",
      helpUse: "The lower-left knob of each altimeter sets the pressure shown in the window: drag vertically, use the mouse wheel or the arrow keys (Page up/down: 10 hPa).",
      helpPlates: "① Vertical section: three aircraft at the same true altitude, three settings. ② Map: sea level pressure (QNH) varies from place to place and with time; move the measuring point. ③ Flight: move the aircraft, pull the tip of the vector to set the track, then start the flight. The pilot holds the indicated altitude.",
      helpNotions: "Set to <b>QFE</b>, the altimeter shows height above the aerodrome (0 on the ground). Set to <b>QNH</b>, it shows altitude above mean sea level (aerodrome elevation on the ground). Set to <b>1013.25 hPa</b>, it shows pressure altitude (flight levels). 1 hPa ≈ 28 ft (8.5 m) near the ground. Flying from high to low pressure without resetting, the aircraft really descends while the altimeter does not move.",
      helpCourses: "See the altimeter in the <a href=\"https://brevet.initiation.aero/cours/\">BIA course</a> (in French).",
      helpModel: "1 hPa = 28 ft at all altitudes and temperature effects are ignored. The low is fictitious. The rule shown (1013 above 3000 ft AGL) is simplified: in real life follow the AIP (transition altitude, 5000 ft by default, VFR levels from FL35). Terrain is sampled along the track: a narrow summit may be clipped on long tracks. Not for real navigation.",
      helpSources: "Terrain: COG elevation model read with <a href=\"https://geotiffjs.github.io\">geotiff.js</a>. Map: <a href=\"https://leafletjs.com\">Leaflet</a>, protomaps-leaflet, © <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>.",
      fullscreen: "Press F11 to view the simulation full screen.",
      enterFullscreen: "Full screen map", exitFullscreen: "Exit full screen", instruments: "Altimeter",
      qnhDay: "Today's QNH (at the aerodrome)", planesAlt: "True altitude of the 3 aircraft", resetAll: "Reset the 3 altimeters",
      qfeName: "QFE setting", qnhName: "QNH setting", stdName: "Standard setting",
      qfeReads: "height above the aerodrome", qnhReads: "altitude above sea level", stdReads: "pressure altitude (flight level)",
      setting: "Setting", indicated: "reads", expected: "expected {v} hPa", outOfDate: "setting to be checked",
      aerodrome: "Clermont-Ferrand aerodrome, {e} ft", sea: "Sea", seaLevel: "Mean sea level (altitude 0)", surface: "{p} hPa surface", knob: "Altimeter setting (hPa)",
      time: "Time", playTime: "▶ Time", playFlight: "▶ Flight", pause: "⏸ Pause", restart: "Back to start", france: "France view", follow: "Center",
      timeValue: "{s}{h} h", timeHint: "0 h: centre of the low over central France",
      acceleration: "Time factor", heading: "Track", length: "Length", speed: "Ground speed", altitudeAmsl: "Altitude (sea)",
      setQnh: "Set local QNH", setStd: "Set 1013", setNow: "Set to the current QNH at the point",
      point: "Measuring point (drag)", aircraft: "Aircraft (drag to move)", vectorEnd: "End of track (pull to turn and extend)",
      low: "L", localQnh: "Local QNH", elevation: "Ground elevation", reading: "Altimeter on the ground", drift: "Altimeter error",
      barogram: "QNH at the measuring point (click to change the time)", isobars: "Isobars every 5 hPa; orange dashes: 1013.25 hPa",
      profile: "Section along the track", distance: "Distance (NM)", info: "Information", ground: "Terrain below the aircraft",
      heightGround: "Height above ground (AGL)", heightSea: "Altitude above sea (AMSL)", indicatedAlt: "Indicated altitude (held)", flightLevel: "Flight level", flown: "Distance flown",
      lineSetting: "Setting surface ({p} hPa)", lineStd: "1013.25 hPa surface", linePath: "Flight path", line3000: "Ground + 3000 ft", lineIso: "Other pressure surfaces", terrain: "Terrain (DEM)",
      loading: "Loading terrain…", demError: "Terrain unavailable: {e}", outside: "Terrain unknown outside the DEM area",
      collision: "⚠ Terrain collision!", passerStandard: "Above 3000 ft AGL: set 1013 hPa.", calerQnh: "Below 3000 ft AGL: set the local QNH.", arrived: "End of track.",
      altimeterGround: "Altimeter on the ground", altimeterPlane: "Aircraft altimeter",
    },
  };
  let langue = "fr";
  const t = (cle, valeurs = {}) => (textes[langue][cle] ?? cle).replace(/\{(\w+)\}/g, (_, k) => valeurs[k]);
  root.AltI18n = {
    t,
    textes,
    langue: () => langue,
    definir(l) { langue = textes[l] ? l : "fr"; },
    appliquer() {
      document.documentElement.lang = langue;
      document.title = t("pageTitle");
      document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
      document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    },
  };
})(window);
