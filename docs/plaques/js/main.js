(function () {
  const I18n = window.PlaquesI18n;
  const Model = window.PlaquesModel;
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = "bia-plaques-reason-v1";
  let plates = load() || Model.initialPlates(I18n.langue());
  let modeFleches = "tous";
  let camera = { yaw: 0.18, pitch: -0.12, zoom: 1 };
  let draggedPlate = null;
  let dragStart = null;
  let platePolygons = [];

  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(value) && value.length ? value : null;
    } catch (_) {
      return null;
    }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plates));
  }

  function uniformCustomColors() {
    const custom = plates.filter((p) => p.custom);
    custom.forEach((p, i) => { p.paletteIndex = Model.uniformPaletteIndex(i, custom.length); });
  }

  function plateColor(p) {
    if (!p.custom) return "#dcbf76";
    return Model.palette[p.paletteIndex] || Model.palette[0];
  }

  function traduirePage() {
    I18n.definir($("langue").value);
    document.documentElement.lang = I18n.langue();
    I18n.appliquer();
    const source = load();
    if (source) {
      plates.forEach((p) => {
        if (!p.name) p.name = I18n.t("plateName");
      });
    }
    renderList();
    updateStatus();
    draw();
  }

  function renderList() {
    const list = $("liste-plaques");
    list.innerHTML = "";
    if (!plates.length) {
      list.innerHTML = `<p class="liste-vide">${I18n.t("noPlate")}</p>`;
      return;
    }
    plates.forEach((p, index) => {
      const el = document.createElement("section");
      el.className = `ligne-plaque${p.active ? "" : " inactive"}`;
      el.style.setProperty("--couleur", plateColor(p));
      el.dataset.id = p.id;
      el.draggable = true;
      el.innerHTML = `
        <div class="entete-plaque">
          <button class="poignee" type="button" draggable="true" title="${I18n.t("moveHint")}">⋮⋮</button>
          <input type="checkbox" class="activer" ${p.active ? "checked" : ""} aria-label="${I18n.t("active")}">
          <input class="nom-plaque" type="text" value="${escapeHtml(p.name)}" aria-label="${I18n.t("plateName")}">
          <button class="supprimer" type="button" title="${I18n.t("delete")}">×</button>
        </div>
        <div class="reglages-plaque">
          <div class="mode-plaque">
            <label><input type="radio" name="mode-${p.id}" value="passante" ${p.mode === "passante" ? "checked" : ""}> ${I18n.t("pass")}</label>
            <label><input type="radio" name="mode-${p.id}" value="bloquante" ${p.mode === "bloquante" ? "checked" : ""}> ${I18n.t("blocking")}</label>
          </div>
          <select class="type-couleur" aria-label="${I18n.t("palette")}">
            <option value="default" ${p.custom ? "" : "selected"}>${I18n.t("defaultColor")}</option>
            <option value="custom" ${p.custom ? "selected" : ""}>${I18n.t("customColor")}</option>
          </select>
          ${p.custom ? `<label class="couleur-personnalisee"><span>${I18n.t("palette")}</span>
            <select class="palette-select" aria-label="${I18n.t("palette")}"></select></label>` : ""}
          <div class="description-mode">${p.mode === "bloquante" ? I18n.t("blocking") : I18n.t("pass")}</div>
        </div>`;
      list.appendChild(el);

      if (p.custom) {
        const select = el.querySelector(".palette-select");
        Model.palette.forEach((color, i) => {
          const o = new Option(`${String(i + 1).padStart(3, "0")} — ${i * 100 / 99 | 0}%`, i);
          o.style.background = color;
          select.add(o);
        });
        select.value = p.paletteIndex;
      }

      el.querySelector(".activer").addEventListener("change", (e) => {
        p.active = e.target.checked;
        save(); renderList(); updateStatus(); draw();
      });
      el.querySelector(".nom-plaque").addEventListener("input", (e) => {
        p.name = e.target.value;
        save(); draw();
      });
      el.querySelector(".supprimer").addEventListener("click", () => {
        plates.splice(index, 1);
        uniformCustomColors(); save(); renderList(); updateStatus(); draw();
      });
      el.querySelectorAll('input[name="mode-' + p.id + '"]').forEach((radio) => {
        radio.addEventListener("change", () => {
          p.mode = radio.value;
          save(); renderList(); updateStatus(); draw();
        });
      });
      el.querySelector(".type-couleur").addEventListener("change", (e) => {
        p.custom = e.target.value === "custom";
        uniformCustomColors(); save(); renderList(); draw();
      });
      const paletteSelect = el.querySelector(".palette-select");
      if (paletteSelect) paletteSelect.addEventListener("change", (e) => {
        p.paletteIndex = Number(e.target.value);
        save(); renderList(); draw();
      });

      el.addEventListener("dragstart", (e) => {
        draggedPlate = p.id;
        el.classList.add("cible-deplacement");
        e.dataTransfer.effectAllowed = "move";
      });
      el.addEventListener("dragend", () => {
        el.classList.remove("cible-deplacement");
        draggedPlate = null;
      });
      el.addEventListener("dragover", (e) => {
        e.preventDefault();
        el.classList.add("cible-deplacement");
      });
      el.addEventListener("dragleave", () => el.classList.remove("cible-deplacement"));
      el.addEventListener("drop", (e) => {
        e.preventDefault();
        el.classList.remove("cible-deplacement");
        if (!draggedPlate || draggedPlate === p.id) return;
        const from = plates.findIndex((q) => q.id === draggedPlate);
        const to = plates.findIndex((q) => q.id === p.id);
        if (from >= 0 && to >= 0) {
          const [moved] = plates.splice(from, 1);
          plates.splice(to, 0, moved);
          uniformCustomColors(); save(); renderList(); updateStatus(); draw();
        }
      });
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }

  function updateStatus() {
    const result = Model.pathsFor(plates);
    $("statut-chemin").textContent = result.blocked ? I18n.t("interrupted") : I18n.t("continuousHole");
  }

  function depthFor(index) {
    const span = 520;
    return plates.length <= 1 ? 0 : -span / 2 + index * span / (plates.length - 1);
  }

  function setupCanvas() {
    const canvas = $("scene");
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: rect.width, h: rect.height };
  }

  function project(point, w, h) {
    const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
    const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    let x1 = point.x * cy - point.y * sy;
    let y1 = point.x * sy + point.y * cy;
    let z1 = point.z * cp - y1 * sp;
    const perspective = 1 / (1 + y1 / 900);
    const scale = Math.min(w, h) / 680 * camera.zoom;
    return { x: w / 2 + x1 * scale * perspective, y: h / 2 - z1 * scale * perspective, p: perspective };
  }

  function platePolygon(p, index, w, h) {
    const y = depthFor(index);
    const x = p.offsetX || 0;
    const hw = 175, hz = 210;
    const corners = [
      project({ x: x - hw, y, z: -hz }, w, h),
      project({ x: x + hw, y, z: -hz }, w, h),
      project({ x: x + hw, y, z: hz }, w, h),
      project({ x: x - hw, y, z: hz }, w, h),
    ];
    return corners;
  }

  function draw() {
    const canvas = $("scene");
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { ctx, w, h } = setupCanvas();
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#eef3f8";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#d7e0ea";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 20); ctx.lineTo(w / 2, h - 20);
    ctx.moveTo(20, h / 2); ctx.lineTo(w - 20, h / 2);
    ctx.stroke();

    platePolygons = [];
    plates.forEach((p, i) => {
      const y = depthFor(i);
      const poly = platePolygon(p, i, w, h);
      platePolygons.push({ plate: p, poly });
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k].x, poly[k].y);
      ctx.closePath();
      ctx.fillStyle = p.active ? plateColor(p) : "rgba(190,198,206,.28)";
      ctx.globalAlpha = p.active ? (p.mode === "bloquante" ? .96 : .78) : .35;
      ctx.fill();
      ctx.strokeStyle = p.active ? "#5d6875" : "#9aa5b1";
      ctx.setLineDash(p.active ? [] : [8, 6]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.clip();

      if (p.active && p.mode === "passante") {
        p.holes.forEach((hole) => {
          const world = { x: (p.offsetX || 0) + hole.x * 175, y, z: hole.y * 210 };
          const center = project(world, w, h);
          const edge = project({ x: world.x + hole.r * 175, y, z: world.z }, w, h);
          ctx.beginPath();
          ctx.arc(center.x, center.y, Math.abs(edge.x - center.x), 0, Math.PI * 2);
          ctx.fillStyle = "#eef3f8";
          ctx.globalAlpha = 1;
          ctx.fill();
          ctx.strokeStyle = "#7d8792";
          ctx.lineWidth = 1;
          ctx.stroke();
        });
      }
      ctx.restore();
    });

    drawArrows(ctx, w, h);
  }

  function drawArrows(ctx, w, h) {
    const result = Model.pathsFor(plates);
    if (!result.paths.length) return;
    const active = plates.filter((p) => p.active);
    const paths = modeFleches === "pire" ? [result.paths[0]] : result.paths;
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#c62828";
    ctx.fillStyle = "#c62828";
    paths.forEach((path) => {
      const points = path.map((hole, i) => {
        const p = active.find((q) => q.mode === "passante");
        const plateIndex = plates.indexOf(passPlateAt(path, i, active));
        const plate = plates[plateIndex];
        const y = depthFor(plateIndex);
        return project({ x: (plate.offsetX || 0) + hole.x * 175, y, z: hole.y * 210 }, w, h);
      });
      if (points.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      const end = points[points.length - 1], prev = points[points.length - 2];
      const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(end.x - 12 * Math.cos(angle - .45), end.y - 12 * Math.sin(angle - .45));
      ctx.lineTo(end.x - 12 * Math.cos(angle + .45), end.y - 12 * Math.sin(angle + .45));
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  function passPlateAt(path, pathIndex, active) {
    let count = -1;
    for (const p of active) {
      if (p.mode === "passante") count++;
      if (count === pathIndex) return p;
    }
  }

  function pointInPolygon(point, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const pi = poly[i], pj = poly[j];
      if ((pi.y > point.y) !== (pj.y > point.y) &&
          point.x < (pj.x - pi.x) * (point.y - pi.y) / ((pj.y - pi.y) || 1e-9) + pi.x) inside = !inside;
    }
    return inside;
  }

  function canvasPoint(e) {
    const rect = $("scene").getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function bindScene() {
    const canvas = $("scene");
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      const pt = canvasPoint(e);
      const hit = [...platePolygons].reverse().find((item) => pointInPolygon(pt, item.poly));
      draggedPlate = hit?.plate || null;
      dragStart = { x: e.clientX, y: e.clientY, offsetX: hit?.plate?.offsetX || 0 };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragStart) return;
      if (draggedPlate) {
        const rect = canvas.getBoundingClientRect();
        const scale = Math.min(rect.width, rect.height) / 680 * camera.zoom;
        draggedPlate.offsetX = dragStart.offsetX + (e.clientX - dragStart.x) / (scale || 1);
        save(); draw();
      } else {
        camera.yaw += (e.movementX || 0) * .008;
        camera.pitch = Math.max(-1.2, Math.min(1.2, camera.pitch + (e.movementY || 0) * .008));
        draw();
      }
    });
    canvas.addEventListener("pointerup", () => { dragStart = null; draggedPlate = null; });
    canvas.addEventListener("pointercancel", () => { dragStart = null; draggedPlate = null; });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      camera.zoom = Math.max(.55, Math.min(2.2, camera.zoom * (e.deltaY > 0 ? .92 : 1.08)));
      draw();
    }, { passive: false });
  }

  function bindControls() {
    $("langue").addEventListener("change", traduirePage);
    $("ajouter").addEventListener("click", () => {
      const i = plates.length;
      plates.push({
        id: `plate-${Date.now()}`,
        name: I18n.langue() === "fr" ? `Nouvelle plaque ${i + 1}` : `New plate ${i + 1}`,
        active: true,
        mode: "passante",
        custom: false,
        paletteIndex: 0,
        offsetX: 0,
        holes: [{ x: -.35 + (i % 3) * .35, y: -.05, r: .18 }, { x: .42, y: .35, r: .16 }],
      });
      uniformCustomColors(); save(); renderList(); updateStatus(); draw();
    });
    $("reinitialiser").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      plates = Model.initialPlates(I18n.langue());
      save(); renderList(); updateStatus(); draw();
    });
    $("vue-face").addEventListener("click", () => { camera = { yaw: .18, pitch: -.12, zoom: 1 }; draw(); });
    $("vue-cote").addEventListener("click", () => { camera = { yaw: Math.PI / 2, pitch: -.05, zoom: 1.05 }; draw(); });
    $("vue-bout").addEventListener("click", () => { camera = { yaw: 0, pitch: 0, zoom: 1.15 }; draw(); });
    document.querySelectorAll('input[name="fleches"]').forEach((radio) => {
      radio.addEventListener("change", () => { modeFleches = radio.value; draw(); });
    });
    window.addEventListener("resize", draw);
  }

  bindControls();
  bindScene();
  $("langue").value = "fr";
  I18n.definir("fr");
  I18n.appliquer();
  renderList();
  updateStatus();
  requestAnimationFrame(draw);
})();
