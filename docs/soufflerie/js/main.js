(function () {
  const { Aero, EcoI18n, ECOULEMENT_SCENARIOS: SCENARIOS, EcoulementFlow } = window;
  const $ = (id) => document.getElementById(id);
  const t = (k) => EcoI18n.t(k);
  const COULEURS = ["#1f77b4", "#d62728", "#2ca02c"];
  const LIMITES = {
    alpha: { min: Aero.ALPHA_MIN, max: Aero.ALPHA_MAX, pas: 0.1 },
    vitesse: { min: 40, max: 300, pas: 1 },
    surface: { min: 1, max: 40, pas: 0.5 },
  };
  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const fmt = (v, n = 0) => v.toLocaleString(EcoI18n.langue() === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: n, minimumFractionDigits: n });

  const langue = $("langue");
  const selectScenario = $("scenario");
  let scenario;
  let tunnels = [];
  let liens = new Set();
  let enPause = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  let dernier = null;

  function libelles() {
    return Object.fromEntries(["windFlow", "attacked", "laminarLabel", "turbulentLabel", "separatedLabel", "liftArrow", "dragScaled"].map((k) => [k, t(k)]));
  }

  function traduirePage() {
    EcoI18n.definir(langue.value);
    document.documentElement.lang = EcoI18n.langue();
    EcoI18n.appliquer();
    const courant = selectScenario.value;
    selectScenario.innerHTML = "";
    SCENARIOS.forEach((s) => selectScenario.add(new Option(s.nom[EcoI18n.langue()], s.id)));
    if (courant) selectScenario.value = courant;
    $("pause").textContent = enPause ? t("play") : t("pause");
    if (scenario) {
      $("description").textContent = scenario.description[EcoI18n.langue()];
      tunnels.forEach((tn) => {
        tn.soufflerie.libelles = libelles();
        tn.el.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
        tn.el.querySelector(".cadre-souffl").setAttribute("aria-label", `${t("airfoil")} ${tn.profil.nom}`);
      });
      actualiserTout();
    }
  }

  function construireSelectProfil(select) {
    Object.values(Aero.PROFILS).forEach((p) => select.add(new Option(p.nom, p.id)));
  }

  function champ(nom, cle, unite, pas, extra = "") {
    const { min, max } = LIMITES[cle];
    return `<label class="reglage"><span data-t="${nom}"></span>
      <input type="range" data-cle="${cle}" min="${min}" max="${max}" step="${pas}">
      <input type="number" data-cle="${cle}" min="${min}" max="${max}" step="${pas}"> ${unite}${extra}</label>`;
  }

  function creerTunnel(index, aile) {
    const couleur = COULEURS[index];
    const el = document.createElement("section");
    el.className = "boite soufflerie";
    el.style.setProperty("--couleur", couleur);
    el.innerHTML = `
      <div class="cadre-souffl" role="img"><canvas></canvas>
      <div class="entete-souffl">
        <span class="pastille"></span>
        <label><span data-t="airfoil"></span> <select class="sel-profil"></select></label>
        <span class="etat-ecoulement" aria-live="polite"></span>
      </div>
      </div>
      <div class="commandes">
      <div class="reglages">
        ${champ("incidence", "alpha", "°", 0.1)}
        ${champ("speed", "vitesse", "km/h", 1, ' <span class="ms petit"></span>')}
        ${champ("area", "surface", "m²", 0.5)}
        <label class="fige"><input type="checkbox" class="chk-fige"> <span data-t="freeze"></span></label>
      </div>
      <div class="resultats">
        <div><span class="petit" data-t="lift"></span> <strong class="r-portance"></strong><div class="petit r-masse"></div></div>
        <div><span class="petit" data-t="drag"></span> <strong class="r-trainee"></strong></div>
        <div><span class="petit">Cz</span> <strong class="r-cz"></strong> · <span class="petit">Cx</span> <strong class="r-cx"></strong></div>
        <div><span class="petit" data-t="glide"></span> <strong class="r-finesse"></strong></div>
        <div><span class="petit" data-t="separation"></span> <strong class="r-sep"></strong></div>
        <span class="avert petit" role="status"></span>
      </div>
      </div>`;
    const select = el.querySelector(".sel-profil");
    construireSelectProfil(select);
    select.value = aile.profil;
    const canvas = el.querySelector("canvas");
    const hauteur = { 1: 520, 2: 340 }[tunnelsPrevus()] || 270;
    const tn = {
      index,
      couleur,
      el,
      profil: Aero.PROFILS[aile.profil],
      alpha: aile.alpha,
      vitesse: aile.vitesse,
      surface: aile.surface,
      fige: false,
      forceFigee: 0,
      avert: null,
      soufflerie: new EcoulementFlow.Soufflerie(canvas, hauteur === 270 ? 450 : 650, hauteur),
    };
    new ResizeObserver(() => {
      const r = canvas.parentElement.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && window.matchMedia("(min-width: 1100px) and (min-height: 700px)").matches) {
        tn.soufflerie.redimensionner((EcoulementFlow.LARGEUR * r.height) / r.width);
      }
    }).observe(canvas.parentElement);
    tn.soufflerie.couleur = couleur + "cc";
    tn.soufflerie.libelles = libelles();
    tn.soufflerie.definirProfil(tn.profil);
    tn.soufflerie.definirIncidence(tn.alpha);
    select.addEventListener("change", () => {
      tn.profil = Aero.PROFILS[select.value];
      tn.soufflerie.definirProfil(tn.profil);
      tn.soufflerie.contourCache = null;
      appliquerFige(tn, "alpha");
      actualiserTout();
    });
    el.querySelectorAll("input[data-cle]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) changer(tn, inp.dataset.cle, v);
      });
      if (inp.type === "number") inp.addEventListener("change", actualiserTout);
    });
    el.querySelector(".chk-fige").addEventListener("change", (e) => {
      tn.fige = e.target.checked;
      tn.avert = null;
      if (tn.fige) tn.forceFigee = Aero.forces(tn.profil, tn.alpha, tn.vitesse, tn.surface).portance;
      actualiserTout();
    });
    return tn;
  }

  const tunnelsPrevus = () => scenario?.ailes.length ?? 1;

  // Portance figée : la vitesse suit l'incidence et la surface, l'incidence suit la vitesse.
  function appliquerFige(tn, nom) {
    if (!tn.fige) return;
    tn.avert = null;
    const F = tn.forceFigee;
    if (nom === "vitesse") {
      const r = Aero.incidencePourPortance(tn.profil, tn.vitesse, tn.surface, F);
      tn.alpha = r.alpha;
      if (!r.atteint) tn.avert = F / (Aero.pressionDynamique(tn.vitesse) * tn.surface) >= Aero.incidenceDecrochage(tn.profil).czMax ? "frozenStall" : "frozenLow";
    } else {
      const v = Aero.vitessePourPortance(tn.profil, tn.alpha, tn.surface, F);
      const bornee = borne(v, LIMITES.vitesse.min, LIMITES.vitesse.max);
      tn.vitesse = bornee;
      if (!(Math.abs(v - bornee) < 0.5)) tn.avert = "frozenSpeedLimit";
    }
  }

  function changer(source, nom, valeur) {
    const { min, max } = LIMITES[nom];
    valeur = borne(valeur, min, max);
    const cibles = liens.has(nom) ? tunnels : [source];
    cibles.forEach((tn) => { tn[nom] = valeur; });
    cibles.forEach((tn) => appliquerFige(tn, nom));
    actualiserTout(source, nom);
  }

  function actualiserTunnel(tn, saisie) {
    const forces = Aero.forces(tn.profil, tn.alpha, tn.vitesse, tn.surface);
    const el = tn.el;
    el.querySelectorAll("input[data-cle]").forEach((inp) => {
      if (inp === saisie) return;
      const v = tn[inp.dataset.cle];
      inp.value = inp.type === "range" ? v : Math.round(v * 10) / 10;
    });
    el.querySelector(".ms").textContent = `(${fmt(Aero.vitesseMs(tn.vitesse), 1)} m/s)`;
    el.querySelector(".chk-fige").checked = tn.fige;
    el.querySelector(".avert").textContent = tn.fige ? (tn.avert ? t(tn.avert) : `${t("frozenAt")} ${fmt(tn.forceFigee)} N`) : "";
    el.querySelector(".avert").classList.toggle("alerte", Boolean(tn.avert));
    el.querySelector(".r-portance").textContent = `${fmt(forces.portance)} N`;
    el.querySelector(".r-masse").textContent = `${t("mass")} ${fmt(forces.portance / Aero.G)} kg`;
    el.querySelector(".r-trainee").textContent = `${fmt(forces.trainee)} N`;
    el.querySelector(".r-cz").textContent = fmt(forces.cz, 2);
    el.querySelector(".r-cx").textContent = fmt(forces.cx, 3);
    el.querySelector(".r-finesse").textContent = forces.cx > 0 ? fmt(forces.cz / forces.cx, 1) : "—";
    el.querySelector(".r-sep").textContent = forces.f > 0.97 ? t("none") : `${fmt(forces.f * 100)} % ${t("chord")}`;
    const stall = Aero.incidenceDecrochage(tn.profil);
    const etat = el.querySelector(".etat-ecoulement");
    const decroche = forces.f < 0.8 || (tn.alpha - tn.profil.alpha0 > 0 && tn.alpha > stall.alpha + 0.5);
    etat.textContent = decroche ? t("stalled") : tn.alpha > stall.alpha - 2 ? t("nearStall") : t("flowOk");
    etat.className = "etat-ecoulement " + (decroche ? "decroche" : tn.alpha > stall.alpha - 2 ? "limite" : "ok");
    tn.forces = forces;
    tn.soufflerie.definirIncidence(tn.alpha);
  }

  function actualiserTout(source, nom) {
    const saisie = document.activeElement?.matches?.("input[data-cle]") ? document.activeElement : null;
    tunnels.forEach((tn) => actualiserTunnel(tn, saisie));
    dessinerGraphiques();
  }

  // ---------- graphiques ----------
  function preparerGraphique(canvas, { xmin, xmax, ymin, ymax, xlabel, ylabel, pasX, pasY }) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const m = { g: 52, d: 14, h: 14, b: 40 };
    const X = (x) => m.g + ((x - xmin) / (xmax - xmin)) * (W - m.g - m.d);
    const Y = (y) => H - m.b - ((y - ymin) / (ymax - ymin)) * (H - m.h - m.b);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.font = "13px system-ui, sans-serif";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#445";
    ctx.textAlign = "center";
    for (let x = Math.ceil(xmin / pasX) * pasX; x <= xmax + 1e-9; x += pasX) {
      ctx.strokeStyle = "#e3e8ef";
      ctx.beginPath();
      ctx.moveTo(X(x), Y(ymin));
      ctx.lineTo(X(x), Y(ymax));
      ctx.stroke();
      ctx.fillText(fmt(x, pasX < 1 ? 2 : 0), X(x), H - m.b + 16);
    }
    ctx.textAlign = "right";
    for (let y = Math.ceil(ymin / pasY) * pasY; y <= ymax + 1e-9; y += pasY) {
      ctx.strokeStyle = y === 0 ? "#8797aa" : "#e3e8ef";
      ctx.beginPath();
      ctx.moveTo(X(xmin), Y(y));
      ctx.lineTo(X(xmax), Y(y));
      ctx.stroke();
      ctx.fillText(fmt(y, 1), m.g - 6, Y(y) + 4);
    }
    ctx.strokeStyle = "#445";
    ctx.beginPath();
    ctx.moveTo(X(xmin), Y(ymax));
    ctx.lineTo(X(xmin), Y(ymin));
    ctx.lineTo(X(xmax), Y(ymin));
    ctx.stroke();
    ctx.fillStyle = "#223";
    ctx.textAlign = "center";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillText(xlabel, (X(xmin) + X(xmax)) / 2, H - 6);
    ctx.save();
    ctx.translate(13, (Y(ymin) + Y(ymax)) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(ylabel, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(X(xmin), Y(ymax), X(xmax) - X(xmin), Y(ymin) - Y(ymax));
    ctx.clip();
    return { ctx, X, Y, fin: () => ctx.restore() };
  }

  function tracerCourbe(g, tn, fx, fy) {
    const { ctx } = g;
    const pts = Aero.courbe(tn.profil, 0.25);
    ctx.strokeStyle = tn.couleur;
    ctx.lineWidth = 2.5;
    for (let i = 1; i < pts.length; i++) {
      const decroche = pts[i].f < 0.97;
      ctx.setLineDash(decroche ? [5, 4] : []);
      ctx.beginPath();
      ctx.moveTo(g.X(fx(pts[i - 1])), g.Y(fy(pts[i - 1])));
      ctx.lineTo(g.X(fx(pts[i])), g.Y(fy(pts[i])));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function dessinerGraphiques() {
    const polaire = $("graph-polaire");
    const g = preparerGraphique(polaire, { xmin: 0, xmax: 0.35, ymin: -0.6, ymax: 1.8, xlabel: "Cx", ylabel: "Cz", pasX: 0.05, pasY: 0.2 });
    tunnels.forEach((tn) => {
      const { ctx } = g;
      tracerCourbe(g, tn, (p) => p.cx, (p) => p.cz);
      ctx.fillStyle = tn.couleur;
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "left";
      for (let a = -5; a <= 25; a += 5) {
        const c = Aero.coefficients(tn.profil, a);
        ctx.beginPath();
        ctx.arc(g.X(c.cx), g.Y(c.cz), 2.5, 0, 7);
        ctx.fill();
        if (tn.index === 0 || tunnels.length === 1) ctx.fillText(`${a}°`, g.X(c.cx) + 5, g.Y(c.cz) - 3);
      }
      const c = Aero.coefficients(tn.profil, tn.alpha);
      ctx.strokeStyle = tn.couleur;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(g.X(0), g.Y(0));
      ctx.lineTo(g.X(c.cx), g.Y(c.cz));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(g.X(c.cx), g.Y(c.cz), 7, 0, 7);
      ctx.fillStyle = tn.couleur;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    });
    g.fin();

    const cz = $("graph-cz");
    const h = preparerGraphique(cz, { xmin: Aero.ALPHA_MIN, xmax: Aero.ALPHA_MAX, ymin: -0.6, ymax: 1.8, xlabel: "α (°)", ylabel: "Cz", pasX: 5, pasY: 0.4 });
    tunnels.forEach((tn) => {
      tracerCourbe(h, tn, (p) => p.alpha, (p) => p.cz);
      const c = Aero.coefficients(tn.profil, tn.alpha);
      h.ctx.strokeStyle = tn.couleur;
      h.ctx.globalAlpha = 0.4;
      h.ctx.lineWidth = 1.5;
      h.ctx.beginPath();
      h.ctx.moveTo(h.X(tn.alpha), h.Y(-0.6));
      h.ctx.lineTo(h.X(tn.alpha), h.Y(c.cz));
      h.ctx.stroke();
      h.ctx.globalAlpha = 1;
      h.ctx.beginPath();
      h.ctx.arc(h.X(tn.alpha), h.Y(c.cz), 7, 0, 7);
      h.ctx.fillStyle = tn.couleur;
      h.ctx.fill();
      h.ctx.lineWidth = 2;
      h.ctx.strokeStyle = "#fff";
      h.ctx.stroke();
    });
    h.fin();
  }

  $("graph-cz").addEventListener("pointerdown", (e) => {
    const lire = (ev) => {
      const r = $("graph-cz").getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * $("graph-cz").width;
      const alpha = Aero.ALPHA_MIN + ((px - 52) / ($("graph-cz").width - 52 - 14)) * (Aero.ALPHA_MAX - Aero.ALPHA_MIN);
      changer(tunnels[0], "alpha", Math.round(alpha * 10) / 10);
    };
    $("graph-cz").setPointerCapture(e.pointerId);
    lire(e);
    const move = (ev) => lire(ev);
    $("graph-cz").addEventListener("pointermove", move);
    $("graph-cz").addEventListener("pointerup", () => $("graph-cz").removeEventListener("pointermove", move), { once: true });
  });

  // ---------- scénario ----------
  function chargerScenario(id) {
    scenario = SCENARIOS.find((s) => s.id === id) || SCENARIOS[0];
    const conteneur = $("souffleries");
    conteneur.innerHTML = "";
    tunnels = scenario.ailes.map((aile, i) => creerTunnel(i, aile));
    tunnels.forEach((tn) => conteneur.append(tn.el));
    liens = new Set(scenario.liens);
    $("ligne-liens").hidden = tunnels.length < 2 || scenario.liens.length === 0;
    $("chk-liens").checked = liens.size > 0;
    $("description").textContent = scenario.description[EcoI18n.langue()];
    EcoI18n.appliquer(conteneur);
    tunnels.forEach((tn) => {
      tn.el.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
      tn.el.querySelector(".pastille").title = t("profileColor");
    });
    $("zoom").value = scenario.zoom ?? 1;
    appliquerZoom();
    appliquerOptions();
    actualiserTout();
    history.replaceState(null, "", `#${scenario.id}`);
  }

  function appliquerOptions() {
    tunnels.forEach((tn) => {
      tn.soufflerie.options.traces = $("chk-traces").checked;
      tn.soufflerie.options.zones = $("chk-zones").checked;
      tn.soufflerie.options.pressions = $("chk-pressions").checked;
    });
  }

  function appliquerZoom() {
    const z = Number($("zoom").value);
    $("zoom-val").textContent = `${z.toFixed(1).replace(".", EcoI18n.langue() === "fr" ? "," : ".")}×`;
    tunnels.forEach((tn) => { tn.soufflerie.zoom = z; tn.soufflerie.ctxTraces.clearRect(0, 0, 4000, 4000); });
  }
  $("zoom").addEventListener("input", appliquerZoom);
  $("chk-traces").addEventListener("change", appliquerOptions);
  $("chk-zones").addEventListener("change", appliquerOptions);
  $("chk-pressions").addEventListener("change", appliquerOptions);
  $("chk-liens").addEventListener("change", (e) => {
    liens = e.target.checked ? new Set(scenario.liens) : new Set();
    if (e.target.checked) {
      ["alpha", "vitesse", "surface"].filter((n) => liens.has(n)).forEach((n) => changer(tunnels[0], n, tunnels[0][n]));
    }
  });
  $("pause").addEventListener("click", () => {
    enPause = !enPause;
    $("pause").textContent = enPause ? t("play") : t("pause");
  });
  selectScenario.addEventListener("change", () => chargerScenario(selectScenario.value));
  langue.addEventListener("change", traduirePage);

  function boucle(instant) {
    const dt = dernier === null ? 1 / 60 : Math.min(0.05, (instant - dernier) / 1000);
    dernier = instant;
    if (!document.hidden) {
      tunnels.forEach((tn) => {
        const s = tn.soufflerie;
        s.vitesseVisuelle = borne(tn.vitesse / 150, 0.35, 2);
        if (!enPause) s.pas(dt);
        s.dessiner(tn.forces);
      });
    }
    requestAnimationFrame(boucle);
  }

  langue.value = /^fr(?:-|$)/i.test(navigator.language) ? "fr" : "en";
  EcoI18n.definir(langue.value);
  SCENARIOS.forEach((s) => selectScenario.add(new Option(s.nom[langue.value], s.id)));
  const initial = SCENARIOS.find((s) => `#${s.id}` === location.hash);
  selectScenario.value = (initial || SCENARIOS[0]).id;
  chargerScenario(selectScenario.value);
  traduirePage();
  requestAnimationFrame(boucle);
  window.ecoulement = { get tunnels() { return tunnels; }, changer, chargerScenario };
})();
