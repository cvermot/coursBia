(function () {
  const Model = window.ForcesVol;
  const I18n = window.ForcesI18n;
  const SCENARIOS = window.FORCES_SCENARIOS;
  const $ = (id) => document.getElementById(id);
  const CENTER = { x: 350, y: 210 };
  const SCALE = 78;
  const numberFormat = () => new Intl.NumberFormat(I18n.langue() === "fr" ? "fr-FR" : "en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const format = (v) => numberFormat().format(v);
  const formatLift = (v) => v !== 1 && format(v) === format(1)
    ? v.toLocaleString(I18n.langue() === "fr" ? "fr-FR" : "en-GB", { minimumFractionDigits: 4, maximumFractionDigits: 4 })
    : format(v);
  let scenario = SCENARIOS[0];
  let angle = scenario.angle;

  function displayScenarioOptions() {
    const select = $("scenario");
    const selected = scenario.id;
    select.replaceChildren(...SCENARIOS.map((item) => new Option(item.nom[I18n.langue()], item.id)));
    select.value = selected;
  }

  function setArrow(id, x, y, label, dx = 10, dy = -8, origin = CENTER) {
    const group = $(id);
    const line = group.querySelector("line");
    const head = group.querySelector("path");
    const text = group.querySelector("text");
    const x2 = origin.x + x * SCALE;
    const y2 = origin.y + y * SCALE;
    const length = Math.hypot(x, y) * SCALE;
    const headLength = Math.min(10, length);
    const ux = length ? x * SCALE / length : 0;
    const uy = length ? y * SCALE / length : 0;
    const baseX = x2 - ux * headLength;
    const baseY = y2 - uy * headLength;
    const halfWidth = headLength * 0.45;
    line.setAttribute("x1", origin.x);
    line.setAttribute("y1", origin.y);
    line.setAttribute("x2", baseX);
    line.setAttribute("y2", baseY);
    head.setAttribute("d", `M ${x2} ${y2} L ${baseX - uy * halfWidth} ${baseY + ux * halfWidth} L ${baseX + uy * halfWidth} ${baseY - ux * halfWidth} Z`);
    text.setAttribute("x", x2 + dx);
    text.setAttribute("y", y2 + dy);
    text.textContent = label;
    text.setAttribute("text-anchor", dx < 0 ? "end" : "start");
  }

  // W = W⊥ + W∥ : W∥ joint la pointe de W⊥ à celle de W.
  function dessinerDecomposition(portance, poids) {
    const point = (x, y) => ({ x: CENTER.x + x * SCALE, y: CENTER.y + y * SCALE });
    const normal = point(-portance.x, -portance.y);
    const total = point(poids.x, poids.y);
    const longitudinal = { x: poids.x + portance.x, y: poids.y + portance.y };
    const plane = scenario.mode === "plane";
    $("decomposition").toggleAttribute("hidden", angle === 0);
    $("vecteur-poids-longitudinal").toggleAttribute("hidden", angle === 0);
    $("triangle-poids").setAttribute("d", `M ${CENTER.x} ${CENTER.y} L ${normal.x} ${normal.y} L ${total.x} ${total.y} Z`);

    if (plane) {
      // Sans traction, W∥ peut partir du centre, à l'opposé de la traînée.
      const tip = point(longitudinal.x, longitudinal.y);
      $("projections").setAttribute("d", `M ${normal.x} ${normal.y} L ${total.x} ${total.y} L ${tip.x} ${tip.y}`);
      setArrow("vecteur-poids-longitudinal", longitudinal.x, longitudinal.y, "W∥", -12, 16);
    } else {
      // Depuis le centre, W∥ se superposerait à T ou D.
      $("projections").setAttribute("d", "");
      setArrow("vecteur-poids-longitudinal", longitudinal.x, longitudinal.y, "W∥", 0, 0, normal);
      const text = $("vecteur-poids-longitudinal").querySelector("text");
      text.setAttribute("x", (normal.x + total.x) / 2);
      text.setAttribute("y", total.y + 40);
      text.setAttribute("text-anchor", "middle");
    }
  }

  function afficherLigne(id, visible) {
    $(id).hidden = !visible;
  }

  function mettreValeur(id, value, formatter = format) {
    $(id).textContent = `${formatter(value)} W`;
  }

  function dessinerTrajectoire(result) {
    const gamma = (result.angleSigne * Math.PI) / 180;
    const tangent = { x: -Math.cos(gamma), y: -Math.sin(gamma) };
    const normale = { x: Math.sin(gamma), y: -Math.cos(gamma) };
    const poids = { x: 0, y: 1 };
    const portance = { x: normale.x * result.portance, y: normale.y * result.portance };
    $("avion").src = "img/vueLateraleAvion.svg";
    $("avion").setAttribute("data-vue", "laterale");
    $("avion").style.transform = `translate(-30%, -52%) rotate(${result.angleSigne}deg)`;
    $("trajectoire").style.display = "";
    $("trajectoire").setAttribute("transform", `rotate(${result.angleSigne} ${CENTER.x} ${CENTER.y})`);
    $("vecteur-centripete").toggleAttribute("hidden", true);
    $("vecteur-poids-apparent").toggleAttribute("hidden", true);
    $("legende-poids-apparent").hidden = true;
    $("note-poids-apparent").hidden = true;
    $("composantes").toggleAttribute("hidden", true);
    $("vecteur-poids-normal").toggleAttribute("hidden", angle === 0);
    $("legende-poids-normal").hidden = false;
    $("legende-poids-longitudinal").hidden = angle === 0;
    $("vecteur-poussee").toggleAttribute("hidden", result.poussee <= 0);
    $("vecteur-trainee").toggleAttribute("hidden", result.trainee <= 0);
    $("legende-poussee").hidden = result.poussee <= 0;
    $("legende-trainee").hidden = result.trainee <= 0;
    $("legende-centripete").hidden = true;
    $("legende-verticale").hidden = true;
    setArrow("vecteur-portance", portance.x, portance.y, "L", portance.x < 0 ? -12 : 12, -8);
    setArrow("vecteur-poids-normal", -portance.x, -portance.y, "W⊥", portance.x > 0 ? -12 : 12, 20);
    setArrow("vecteur-poids", poids.x, poids.y, "W", portance.x < 0 ? -12 : 12, 22);
    setArrow("vecteur-poussee", tangent.x * result.poussee, tangent.y * result.poussee, "T", -12, -8);
    setArrow("vecteur-trainee", -tangent.x * result.trainee, -tangent.y * result.trainee, "D", 12, 18);
    dessinerDecomposition(portance, poids);

    afficherLigne("ligne-poussee", true);
    afficherLigne("ligne-trainee", result.trainee > 0);
    afficherLigne("ligne-poids-normal", true);
    afficherLigne("ligne-poids-longitudinal", angle !== 0);
    $("ligne-poids-longitudinal").querySelector("dt").textContent = I18n.t(
      angle > 0 ? "alongWeightClimb" : "alongWeightDescent",
    );
    afficherLigne("ligne-verticale", false);
    afficherLigne("ligne-centripete", false);
    afficherLigne("ligne-poids-apparent", false);
    afficherLigne("ligne-facteur", false);
    afficherLigne("ligne-finesse", scenario.mode === "plane");
    mettreValeur("valeur-portance", result.portance, formatLift);
    mettreValeur("valeur-poids", result.poids);
    mettreValeur("valeur-poussee", result.poussee);
    mettreValeur("valeur-trainee", result.trainee);
    mettreValeur("valeur-poids-normal", result.poidsNormal);
    mettreValeur("valeur-poids-longitudinal", result.poidsLongitudinal);
    if (scenario.mode === "plane") $("valeur-finesse").textContent = format(result.finesse);

    const lift = formatLift(result.portance);
    $("point-cle").textContent = result.portance < 1 - 1e-9
      ? I18n.t("liftBelowWeight").replace("{lift}", lift)
      : I18n.t("liftEqualsWeight");
    $("resultat").textContent = scenario.mode === "plane" ? I18n.t("glideResult")
      : angle > 0 ? I18n.t("climbResult").replace("{lift}", `${lift} W`)
      : angle < 0 ? I18n.t("descentResult") : I18n.t("levelResult");
  }

  function dessinerVirage(result) {
    // Vue de face : la droite du pilote est à gauche sur l'écran.
    const xLift = -result.centripete;
    const yLift = -result.verticale;
    $("avion").src = "img/vueFaceAvion.svg";
    $("avion").setAttribute("data-vue", "face");
    $("avion").style.transform = `translate(-50%, -50%) rotate(${-angle}deg)`;
    $("trajectoire").style.display = "none";
    $("vecteur-poussee").toggleAttribute("hidden", true);
    $("vecteur-trainee").toggleAttribute("hidden", true);
    $("vecteur-poids-normal").toggleAttribute("hidden", true);
    $("vecteur-poids-longitudinal").toggleAttribute("hidden", true);
    $("decomposition").toggleAttribute("hidden", true);
    $("legende-poids-normal").hidden = true;
    $("legende-poids-longitudinal").hidden = true;
    $("legende-poussee").hidden = true;
    $("legende-trainee").hidden = true;
    $("legende-centripete").hidden = false;
    $("legende-poids-apparent").hidden = false;
    $("note-poids-apparent").hidden = false;
    $("vecteur-poids-apparent").toggleAttribute("hidden", angle === 0);
    $("legende-verticale").hidden = angle === 0;
    $("vecteur-centripete").toggleAttribute("hidden", angle === 0);
    $("composantes").toggleAttribute("hidden", angle === 0);
    $("composante-verticale").setAttribute("x2", CENTER.x);
    $("composante-verticale").setAttribute("y2", CENTER.y - result.verticale * SCALE);
    $("composante-centripete").setAttribute("x1", CENTER.x);
    $("composante-centripete").setAttribute("y1", CENTER.y - result.verticale * SCALE);
    $("composante-centripete").setAttribute("x2", CENTER.x + xLift * SCALE);
    $("composante-centripete").setAttribute("y2", CENTER.y - result.verticale * SCALE);
    setArrow("vecteur-portance", xLift, yLift, "L", xLift < 0 ? -12 : 12, -8);
    setArrow("vecteur-poids", 0, 1, "W", angle > 0 ? -12 : 12, 22);
    setArrow("vecteur-poids-apparent", -xLift, -yLift, "Wₐ", xLift > 0 ? -12 : 12, 22);
    setArrow("vecteur-centripete", xLift, 0, "Fc", xLift < 0 ? -12 : 12, 20);

    afficherLigne("ligne-poussee", false);
    afficherLigne("ligne-trainee", false);
    afficherLigne("ligne-poids-normal", false);
    afficherLigne("ligne-poids-longitudinal", false);
    afficherLigne("ligne-verticale", true);
    afficherLigne("ligne-centripete", true);
    afficherLigne("ligne-poids-apparent", true);
    afficherLigne("ligne-facteur", true);
    afficherLigne("ligne-finesse", false);
    mettreValeur("valeur-portance", result.portance, formatLift);
    mettreValeur("valeur-poids", result.poids);
    mettreValeur("valeur-verticale", result.verticale);
    mettreValeur("valeur-centripete", Math.abs(result.centripete));
    mettreValeur("valeur-poids-apparent", result.portance, formatLift);
    $("valeur-facteur").textContent = `${format(result.facteurCharge)} g`;
    $("point-cle").textContent = angle === 0 ? I18n.t("liftEqualsWeight") : I18n.t("turnResult")
      .replace("{lift}", formatLift(result.portance))
      .replace("{centripetal}", format(Math.abs(result.centripete)));
    $("resultat").textContent = I18n.t(angle > 0 ? "turnRight" : angle < 0 ? "turnLeft" : "wingsLevel")
      + " — " + I18n.t("turnStatus").replace("{factor}", format(result.facteurCharge));
  }

  function render() {
    $("description").textContent = scenario.description[I18n.langue()];
    const maximum = scenario.mode === "virage" ? Model.MAX_BANK_ANGLE : Model.MAX_PATH_ANGLE;
    $("angle").min = -maximum;
    $("angle").max = scenario.mode === "plane" ? -1 : maximum;
    $("angle").value = angle;
    $("angle-value").textContent = `${angle}°`;
    const direction = scenario.mode === "virage"
      ? angle > 0 ? "turnRight" : angle < 0 ? "turnLeft" : "wingsLevel"
      : angle > 0 ? "climb" : angle < 0 ? "descent" : "level";
    $("angle").setAttribute("aria-valuetext", `${I18n.t(direction)}, ${angle}°`);
    $("angle-gauche").textContent = I18n.t(scenario.mode === "virage" ? "turnLeft" : scenario.mode === "plane" ? "steepGlide" : "descent");
    $("angle-droite").textContent = I18n.t(scenario.mode === "virage" ? "turnRight" : scenario.mode === "plane" ? "shallowGlide" : "climb");
    $("angle-label").textContent = I18n.t(scenario.mode === "virage" ? "bankAngle" : "pathAngle");
    if (scenario.mode === "virage") {
      dessinerVirage(Model.forcesVirage(angle));
    } else {
      dessinerTrajectoire(scenario.mode === "plane" ? Model.forcesPlane(angle) : Model.forcesTrajectoire(angle));
    }
    history.replaceState(null, "", `#${scenario.id}`);
  }

  function traduirePage() {
    I18n.definir($("langue").value);
    document.documentElement.lang = I18n.langue();
    I18n.appliquer();
    displayScenarioOptions();
    render();
  }

  $("scenario").addEventListener("change", (event) => {
    scenario = SCENARIOS.find((item) => item.id === event.target.value) || SCENARIOS[0];
    angle = scenario.angle;
    render();
  });
  $("angle").addEventListener("input", (event) => {
    angle = Number(event.target.value);
    render();
  });
  $("langue").addEventListener("change", traduirePage);

  $("langue").value = /^fr(?:-|$)/i.test(navigator.language) ? "fr" : "en";
  I18n.definir($("langue").value);
  const ancienAngle = { "#montee": 12, "#descente": -12 }[location.hash];
  const initial = SCENARIOS.find((item) => `#${item.id}` === location.hash) || SCENARIOS[0];
  scenario = initial;
  angle = ancienAngle ?? initial.angle;
  displayScenarioOptions();
  $("scenario").value = scenario.id;
  traduirePage();
})();
