(function (root) {
  const fr = {
    pageTitle: "Simulateur d'écoulement autour d'un profil — Cours BIA",
    title: "Écoulement autour d'un profil d'aile",
    scenario: "Scénario",
    help: "Aide et sources",
    usage: "Utilisation",
    helpUse: "Faites varier l'incidence α : les particules montrent l'air qui contourne le profil. Plus α augmente, plus la portance augmente… jusqu'au décrochage, où la couche limite se décolle de l'extrados et la portance chute pendant que la traînée explose.",
    helpPolar: "Le point coloré sur la polaire (Cz en fonction de Cx) et sur la courbe Cz(α) suit l'incidence. Vous pouvez cliquer sur la courbe Cz(α) pour choisir l'incidence de la première soufflerie.",
    helpForces: "Portance = ½ · ρ · V² · S · Cz et traînée = ½ · ρ · V² · S · Cx, avec ρ = 1,225 kg/m³ (air au niveau de la mer). Cochez « Figer la portance » : si vous changez l'incidence, la vitesse s'adapte pour garder la même portance, et inversement.",
    helpLink: "Dans les scénarios à plusieurs souffleries, les réglages liés (case « Lier les réglages ») sont identiques partout : seule la forme du profil ou la surface change, ce qui permet de comparer.",
    notions: "Ce que l'on observe",
    helpLaminar: "Écoulement laminaire (vert) : l'air glisse en couches régulières le long de la paroi, dans une couche limite très mince.",
    helpTurbulent: "Écoulement turbulent (orange) : après la transition, la couche limite devient plus épaisse et agitée, mais reste collée au profil. Elle résiste mieux au décollement.",
    helpSeparated: "Décollement (violet) : à forte incidence, la couche limite quitte l'extrados. Derrière le point de décollement, l'air tourbillonne et peut même revenir en arrière. Ce point remonte vers le bord d'attaque quand l'incidence augmente.",
    helpColors: "Hors couche limite, la couleur des particules indique la vitesse : bleu = lente, rouge = rapide. L'air accélère sur l'extrados (dépression) et ralentit sur l'intrados.",
    helpModel: "Modèle simplifié, à but pédagogique : écoulement potentiel (méthode des panneaux) pour les trajectoires, couche limite et décollement schématisés, courbes Cz et Cx modélisées. Ce ne sont pas des mesures ni un calcul de mécanique des fluides réel.",
    sources: "Sources",
    courses: "Cours",
    courseLinks:
      '<a href="https://brevet.initiation.aero/cours/permalink/chap-aero-portance.html">Portance</a> · <a href="https://brevet.initiation.aero/cours/permalink/chap-aero-trainee.html">Traînée</a> · <a href="https://brevet.initiation.aero/cours/permalink/chap-aero-polaire.html">Polaire d\'une aile</a> · <a href="../index.html">Supports du cours BIA</a>',
    sourceLinks:
      "<ul>" +
      "<li><strong>Programme et cours BIA</strong> : notions de portance, traînée, incidence, décrochage et polaire (chapitre « Bases d'aérodynamique »), liens ci-dessus.</li>" +
      '<li><strong>Profils NACA à 4 chiffres</strong> : équations de forme de Jacobs, Ward et Pinkerton, <em>The characteristics of 78 related airfoil sections from tests in the variable-density wind tunnel</em>, NACA Report 460, 1933 ; <a href="https://en.wikipedia.org/wiki/NACA_airfoil">présentation (Wikipédia)</a>.</li>' +
      "<li><strong>Ordres de grandeur de Cz, Cx et d'incidence de décrochage</strong> : Abbott et von Doenhoff, <em>Theory of Wing Sections</em>, Dover, 1959.</li>" +
      "<li><strong>Écoulement potentiel et condition de Kutta (méthode des panneaux)</strong> : Katz et Plotkin, <em>Low-Speed Aerodynamics</em>, Cambridge University Press, 2e éd., 2001.</li>" +
      "<li><strong>Perte de portance avec la position du point de décollement</strong> (modèle de Kirchhoff, Cz = 2π·sin α·((1+√f)/2)²) : Leishman et Beddoes, « A semi-empirical model for dynamic stall », <em>Journal of the American Helicopter Society</em>, 34(3), 1989.</li>" +
      "<li><strong>Couche limite, transition laminaire-turbulent, décollement</strong> : Schlichting et Gersten, <em>Boundary-Layer Theory</em>, Springer, 9e éd., 2017.</li>" +
      '<li><strong>Équation de portance</strong> : <a href="https://www.grc.nasa.gov/www/k-12/airplane/lifteq.html">NASA Glenn, Beginner\'s Guide to Aeronautics</a>.</li>' +
      "<li><strong>Atmosphère standard</strong> : masse volumique de l'air ρ = 1,225 kg/m³ au niveau de la mer (ISA, ISO 2533).</li>" +
      '<li><strong>Polaire</strong> : activités GeoGebra de l\'académie de Montpellier, <a href="https://pedagogie.ac-montpellier.fr/activite-geogebra-comprendre-la-polaire-dun-avion">comprendre la polaire d\'un avion</a>.</li>' +
      "<li><strong>Interface</strong> : reprise de la structure du simulateur de radionavigation de ce site.</li>" +
      "</ul>",
    airfoil: "Profil",
    incidence: "Incidence α",
    speed: "Vitesse V",
    area: "Surface S",
    freeze: "Figer la portance",
    frozenAt: "Portance figée à",
    frozenSpeedLimit: "Vitesse limite atteinte : la portance figée ne peut plus être maintenue.",
    frozenStall: "Décrochage : à cette vitesse, impossible d'obtenir la portance figée.",
    frozenLow: "Incidence trop faible pour maintenir la portance figée.",
    lift: "Portance",
    drag: "Traînée",
    dragScaled: "Traînée (×5)",
    glide: "Finesse Cz/Cx",
    separation: "Décollement",
    none: "aucun",
    chord: "de la corde",
    stall: "Décrochage",
    stalled: "Décrochage : la portance s'effondre, la traînée augmente.",
    nearStall: "Proche du décrochage.",
    flowOk: "Écoulement collé.",
    mass: "soit l'équivalent du poids de",
    polar: "Polaire",
    czAlpha: "Cz en fonction de l'incidence",
    controls: "Affichage",
    pause: "⏸ Pause",
    play: "▶ Reprendre",
    zoom: "Zoom",
    trails: "Traînées de particules",
    fullscreen: "Pour agrandir la simulation, appuyez sur F11 pour passer en plein écran.",
    zones: "Zones de la couche limite",
    pressions: "Pressions sur l'extrados",
    link: "Lier les réglages entre souffleries",
    legend: "Légende",
    legendFree: "Air libre (bleu lent → rouge rapide)",
    legendLaminar: "Couche limite laminaire",
    legendTurbulent: "Couche limite turbulente",
    legendSeparated: "Décollement / sillage",
    windFlow: "Écoulement →",
    laminarLabel: "laminaire",
    turbulentLabel: "turbulent",
    separatedLabel: "décollement",
    liftArrow: "Portance",
    attacked: "α =",
    profileColor: "Couleur de la soufflerie et de la polaire",
  };

  const en = {
    pageTitle: "Airflow around an airfoil simulator — BIA course",
    title: "Airflow around an airfoil",
    scenario: "Scenario",
    help: "Help and sources",
    usage: "How to use",
    helpUse: "Change the angle of attack α: particles show the air flowing around the airfoil. As α increases, lift increases… until the stall, when the boundary layer separates from the upper surface, lift collapses and drag soars.",
    helpPolar: "The coloured dot on the polar (Cl versus Cd) and on the Cl(α) curve follows the angle of attack. You can click the Cl(α) curve to set the first tunnel's angle of attack.",
    helpForces: "Lift = ½ · ρ · V² · S · Cl and drag = ½ · ρ · V² · S · Cd, with ρ = 1.225 kg/m³ (sea-level air). Tick “Freeze lift”: when you change the angle of attack, speed adapts to keep the same lift, and conversely.",
    helpLink: "In multi-tunnel scenarios, linked settings (“Link settings” box) are identical everywhere: only the airfoil shape or the area changes, which makes comparison possible.",
    notions: "What you can observe",
    helpLaminar: "Laminar flow (green): air slides in regular layers along the wall, inside a very thin boundary layer.",
    helpTurbulent: "Turbulent flow (orange): after transition the boundary layer is thicker and agitated but remains attached. It resists separation better.",
    helpSeparated: "Separation (purple): at high angle of attack the boundary layer leaves the upper surface. Behind the separation point, air swirls and may even flow backwards. The point moves toward the leading edge as the angle increases.",
    helpColors: "Outside the boundary layer, particle colour shows speed: blue = slow, red = fast. Air accelerates over the upper surface (suction) and slows down under the lower surface.",
    helpModel: "Simplified teaching model: potential flow (panel method) for trajectories, schematic boundary layer and separation, modelled Cl and Cd curves. These are neither measurements nor a real CFD computation.",
    sources: "Sources",
    courses: "Course",
    courseLinks:
      '<a href="https://brevet.initiation.aero/cours/permalink/chap-aero-portance.html">Lift</a> · <a href="https://brevet.initiation.aero/cours/permalink/chap-aero-trainee.html">Drag</a> · <a href="https://brevet.initiation.aero/cours/permalink/chap-aero-polaire.html">Wing polar</a> · <a href="../index.html">BIA course materials</a>',
    sourceLinks:
      "<ul>" +
      "<li><strong>BIA syllabus and course</strong>: lift, drag, angle of attack, stall and polar (chapter “Basics of aerodynamics”), links above.</li>" +
      '<li><strong>NACA 4-digit airfoils</strong>: shape equations by Jacobs, Ward and Pinkerton, <em>The characteristics of 78 related airfoil sections from tests in the variable-density wind tunnel</em>, NACA Report 460, 1933; <a href="https://en.wikipedia.org/wiki/NACA_airfoil">overview (Wikipedia)</a>.</li>' +
      "<li><strong>Orders of magnitude of Cl, Cd and stall angle</strong>: Abbott and von Doenhoff, <em>Theory of Wing Sections</em>, Dover, 1959.</li>" +
      "<li><strong>Potential flow and Kutta condition (panel method)</strong>: Katz and Plotkin, <em>Low-Speed Aerodynamics</em>, Cambridge University Press, 2nd ed., 2001.</li>" +
      "<li><strong>Lift loss versus separation point</strong> (Kirchhoff model, Cl = 2π·sin α·((1+√f)/2)²): Leishman and Beddoes, “A semi-empirical model for dynamic stall”, <em>Journal of the American Helicopter Society</em>, 34(3), 1989.</li>" +
      "<li><strong>Boundary layer, laminar-turbulent transition, separation</strong>: Schlichting and Gersten, <em>Boundary-Layer Theory</em>, Springer, 9th ed., 2017.</li>" +
      '<li><strong>Lift equation</strong>: <a href="https://www.grc.nasa.gov/www/k-12/airplane/lifteq.html">NASA Glenn, Beginner\'s Guide to Aeronautics</a>.</li>' +
      "<li><strong>Standard atmosphere</strong>: air density ρ = 1.225 kg/m³ at sea level (ISA, ISO 2533).</li>" +
      '<li><strong>Polar</strong>: GeoGebra activities by the Montpellier academy, <a href="https://pedagogie.ac-montpellier.fr/activite-geogebra-comprendre-la-polaire-dun-avion">understanding an aircraft polar</a> (French).</li>' +
      "<li><strong>Interface</strong>: structure reused from this site's radio-navigation simulator.</li>" +
      "</ul>",
    airfoil: "Airfoil",
    incidence: "Angle of attack α",
    speed: "Speed V",
    area: "Area S",
    freeze: "Freeze lift",
    frozenAt: "Lift frozen at",
    frozenSpeedLimit: "Speed limit reached: the frozen lift can no longer be maintained.",
    frozenStall: "Stall: at this speed the frozen lift cannot be obtained.",
    frozenLow: "Angle of attack too low to maintain the frozen lift.",
    lift: "Lift",
    drag: "Drag",
    dragScaled: "Drag (×5)",
    glide: "Glide ratio Cl/Cd",
    separation: "Separation",
    none: "none",
    chord: "of chord",
    stall: "Stall",
    stalled: "Stall: lift collapses, drag increases.",
    nearStall: "Close to stall.",
    flowOk: "Attached flow.",
    mass: "equivalent to the weight of",
    polar: "Polar",
    czAlpha: "Cl versus angle of attack",
    controls: "Display",
    pause: "⏸ Pause",
    play: "▶ Resume",
    zoom: "Zoom",
    trails: "Particle trails",
    fullscreen: "To enlarge the simulation, press F11 to enter full screen.",
    zones: "Boundary layer zones",
    pressions: "Upper-surface pressure",
    link: "Link settings between tunnels",
    legend: "Legend",
    legendFree: "Free air (slow blue → fast red)",
    legendLaminar: "Laminar boundary layer",
    legendTurbulent: "Turbulent boundary layer",
    legendSeparated: "Separation / wake",
    windFlow: "Flow →",
    laminarLabel: "laminar",
    turbulentLabel: "turbulent",
    separatedLabel: "separation",
    liftArrow: "Lift",
    attacked: "α =",
    profileColor: "Tunnel and polar colour",
  };

  const dictionnaires = { fr, en };
  let courante = "fr";
  const I18n = {
    definir(l) { courante = dictionnaires[l] ? l : "fr"; },
    langue: () => courante,
    t(cle) { return dictionnaires[courante][cle] ?? dictionnaires.fr[cle] ?? cle; },
    appliquer(racine = document) {
      racine.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = I18n.t(el.dataset.i18n); });
      racine.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = I18n.t(el.dataset.i18nHtml); });
      racine.querySelectorAll("[data-i18n-aria-label]").forEach((el) => { el.setAttribute("aria-label", I18n.t(el.dataset.i18nAriaLabel)); });
      document.title = I18n.t("pageTitle");
    },
    dictionnaires,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = I18n;
  else root.EcoI18n = I18n;
})(typeof window !== "undefined" ? window : globalThis);
