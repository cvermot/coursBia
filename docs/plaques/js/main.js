(function () {
  const I18n = window.PlaquesI18n;
  const Model = window.PlaquesModel;
  const scenarios = window.PLAQUES_SCENARIOS;
  const $ = (id) => document.getElementById(id);
  let scenario = scenarios[0];
  let plates = [];
  let colorMode, arrowMode;
  const initialCamera = () => ({ yaw: -0.85, pitch: 0.32, zoom: 1 });
  let camera = initialCamera();
  let dragStart = null;

  try {
    localStorage.removeItem("bia-plaques-reason-v1");
    localStorage.removeItem("bia-plaques-reason-colors");
  } catch (error) {
    console.warn("Impossible de supprimer les anciennes données du simulateur.", error);
  }
  function plateColor(index) {
    return colorMode === "cheese" ? "#f5d992" : Model.palette[Model.uniformPaletteIndex(index, plates.length)];
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function refresh() {
    renderList();
    updateStatus();
    draw();
  }
  function translate() {
    const previousLanguage = I18n.langue();
    I18n.definir($("langue").value);
    document.documentElement.lang = I18n.langue();
    I18n.appliquer();
    plates.forEach((plate) => {
      const original = scenario.plaques.find((p) => p[previousLanguage] === plate.name);
      if (original) plate.name = original[I18n.langue()];
    });
    const selected = scenario.id;
    $("scenario").replaceChildren(...scenarios.map((s) => new Option(s.nom[I18n.langue()], s.id)));
    $("scenario").value = selected;
    $("description").textContent = scenario.description[I18n.langue()];
    refresh();
  }
  function loadScenario() {
    plates = Model.initialPlates(scenario.plaques.map((p) => ({ ...p, name: p[I18n.langue()] })));
    colorMode = scenario.couleurs || "cheese";
    arrowMode = scenario.fleches || "tous";
    $("couleurs").value = colorMode;
    document.querySelector(`input[name="fleches"][value="${arrowMode}"]`).checked = true;
    $("description").textContent = scenario.description[I18n.langue()];
    refresh();
  }
  function renderList() {
    const list = $("liste-plaques");
    list.innerHTML = "";
    $("liste-vide").hidden = plates.length > 0;
    plates.forEach((plate, index) => {
      const row = document.createElement("tr");
      row.className = `ligne-plaque${plate.active ? "" : " inactive"}`;
      row.innerHTML = `
        <td class="ordre-plaques"><button type="button" class="poignee" draggable="true" title="${I18n.t("moveHint")}" aria-label="${I18n.t("moveHint")}">⋮⋮</button>
          <button type="button" class="monter" title="${I18n.t("moveUp")}" aria-label="${I18n.t("moveUp")}" ${index === 0 ? "disabled" : ""}>↑</button>
          <button type="button" class="descendre" title="${I18n.t("moveDown")}" aria-label="${I18n.t("moveDown")}" ${index === plates.length - 1 ? "disabled" : ""}>↓</button></td>
        <td><input type="checkbox" class="activer" ${plate.active ? "checked" : ""} aria-label="${I18n.t("active")}"></td>
        <td><input class="nom-plaque" type="text" value="${escapeHtml(plate.name)}" aria-label="${I18n.t("plateName")}"></td>
        <td><input type="checkbox" class="bloquer" ${plate.mode === "bloquante" ? "checked" : ""} aria-label="${I18n.t("blocking")}"></td>
        <td><span class="pastille-plaque" aria-label="${I18n.t("color")}" style="--couleur:${plateColor(index)}"></span></td>
        <td><button class="supprimer" type="button" title="${I18n.t("delete")}" aria-label="${I18n.t("delete")}">×</button></td>`;
      list.appendChild(row);
      function move(delta) {
        const [item] = plates.splice(index, 1);
        plates.splice(index + delta, 0, item);
        refresh();
        $("liste-plaques").rows[index + delta].querySelector(delta < 0 ? ".monter" : ".descendre").focus();
      }
      row.querySelector(".poignee").addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("application/x-plaques-index", String(index));
        e.dataTransfer.effectAllowed = "move";
      });
      row.addEventListener("dragover", (e) => {
        if (!e.dataTransfer.types.includes("application/x-plaques-index")) return;
        e.preventDefault(); row.classList.add("cible-deplacement");
      });
      row.addEventListener("dragleave", () => row.classList.remove("cible-deplacement"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("cible-deplacement");
        const from = Number(e.dataTransfer.getData("application/x-plaques-index"));
        if (!Number.isInteger(from) || from < 0 || from >= plates.length || from === index) return;
        const [item] = plates.splice(from, 1);
        plates.splice(index, 0, item);
        refresh();
      });
      row.querySelector(".monter").addEventListener("click", () => move(-1));
      row.querySelector(".descendre").addEventListener("click", () => move(1));
      row.querySelector(".activer").addEventListener("change", (e) => {
        plate.active = e.target.checked; refresh();
      });
      row.querySelector(".bloquer").addEventListener("change", (e) => {
        plate.mode = e.target.checked ? "bloquante" : "passante"; refresh();
      });
      row.querySelector(".nom-plaque").addEventListener("input", (e) => {
        plate.name = e.target.value; draw();
      });
      row.querySelector(".supprimer").addEventListener("click", () => {
        plates.splice(index, 1); refresh();
      });
    });
  }
  function updateStatus() {
    const result = Model.pathsFor(plates);
    $("statut-chemin").textContent = I18n.t(result.blocked ? "interrupted" : "continuousHole");
  }
  function depthFor(index) {
    const span = 570;
    return plates.length <= 1 ? 0 : -span / 2 + index * span / (plates.length - 1);
  }
  function project(point, w, h) {
    const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
    const cp = Math.cos(camera.pitch), sp = Math.sin(camera.pitch);
    const horizontal = point.x * cy - point.y * sy;
    const depth = point.x * sy + point.y * cy;
    const vertical = point.z * cp - depth * sp;
    const scale = Math.min(w / 1050, h / 750) * camera.zoom;
    return { x: w / 2 + horizontal * scale, y: h / 2 - vertical * scale, depth: depth * cp + point.z * sp };
  }
  function platePolygon(plate, index, w, h, depthOffset = 0) {
    const y = depthFor(index) + depthOffset;
    return [[-175, -210], [175, -210], [175, 210], [-175, 210]]
      .map(([x, z]) => project({ x, y, z }, w, h));
  }
  function polygonPath(ctx, points) {
    ctx.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
  }
  function holePoints(hole, y, w, h) {
    return Array.from({ length: 48 }, (_, i) => {
      const angle = i * 2 * Math.PI / 48;
      return project({
        x: (hole.x + hole.r * Math.cos(angle)) * 175,
        y,
        z: (hole.y + hole.r * Math.sin(angle)) * 210,
      }, w, h);
    });
  }
  function drawPlateName(ctx, plate, face, holes, y, w, h) {
    if (!plate.name.trim() || Math.abs(Math.cos(camera.yaw)) < .08) return;
    const origin = face[3], horizontal = face[2], vertical = face[0];
    ctx.save();
    ctx.beginPath();
    polygonPath(ctx, face);
    holes.forEach((hole) => polygonPath(ctx, holePoints(hole, y, w, h)));
    ctx.clip("evenodd");
    ctx.transform(
      (horizontal.x - origin.x) / 350, (horizontal.y - origin.y) / 350,
      (vertical.x - origin.x) / 420, (vertical.y - origin.y) / 420,
      origin.x, origin.y,
    );
    const labelX = Array.from({ length: 10 }, (_, i) => 20 + i * 10).reduce((best, x) => {
      const score = (position) => holes.reduce((sum, hole) =>
        sum + Math.max(0, hole.r * 175 + 12 - Math.abs(position - (hole.x + 1) * 175)), 0);
      return score(x) < score(best) ? x : best;
    }, 20);
    ctx.translate(labelX, 210);
    if (Math.cos(camera.yaw) < 0) ctx.scale(-1, 1);
    ctx.rotate(-Math.PI / 2);
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#fff";
    ctx.fillStyle = "#1b2735";
    ctx.strokeText(plate.name, 0, 0, 380);
    ctx.fillText(plate.name, 0, 0, 380);
    ctx.restore();
  }
  function drawPlate(ctx, plate, index, w, h) {
    const nearOffset = Math.cos(camera.yaw) >= 0 ? 0 : -12;
    const farOffset = nearOffset === 0 ? -12 : 0;
    const face = platePolygon(plate, index, w, h, nearOffset);
    const back = platePolygon(plate, index, w, h, farOffset);
    ctx.save();
    ctx.globalAlpha = plate.active ? 1 : .22;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#26303a";
    const holes = Model.openHoles(plate);
    if (Math.abs(Math.cos(camera.yaw)) < .001) {
      const gaps = holes.map((hole) => [
        Math.max(-210, (hole.y - hole.r) * 210), Math.min(210, (hole.y + hole.r) * 210),
      ]).sort((a, b) => a[0] - b[0]);
      let bottom = -210;
      const y = depthFor(index), x = 0;
      ctx.fillStyle = plateColor(index);
      for (const [low, high] of [...gaps, [210, 210]]) {
        if (low > bottom) {
          ctx.beginPath();
          polygonPath(ctx, [
            project({ x, y: y - 12, z: bottom }, w, h),
            project({ x, y, z: bottom }, w, h),
            project({ x, y, z: low }, w, h),
            project({ x, y: y - 12, z: low }, w, h),
          ]);
          ctx.fill(); ctx.stroke();
        }
        bottom = Math.max(bottom, high);
      }
      ctx.restore();
      return;
    }
    function surface(polygon, offset, shade) {
      ctx.beginPath();
      polygonPath(ctx, polygon);
      holes.forEach((hole) => polygonPath(ctx, holePoints(hole, depthFor(index) + offset, w, h)));
      ctx.fillStyle = plateColor(index);
      ctx.fill("evenodd");
      if (shade) {
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fill("evenodd");
      }
      ctx.stroke();
    }
    surface(back, farOffset, .15);
    const viewX = Math.sin(camera.yaw) * Math.cos(camera.pitch);
    const viewZ = Math.sin(camera.pitch);
    holes.forEach((hole) => {
      const near = holePoints(hole, depthFor(index) + nearOffset, w, h);
      const far = holePoints(hole, depthFor(index) + farOffset, w, h);
      for (let i = 0; i < near.length; i++) {
        const angle = (i + .5) * 2 * Math.PI / near.length;
        if (Math.cos(angle) * viewX + Math.sin(angle) * viewZ >= 0) continue;
        const j = (i + 1) % near.length;
        ctx.beginPath(); polygonPath(ctx, [near[i], near[j], far[j], far[i]]);
        ctx.fillStyle = plateColor(index); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,.24)"; ctx.fill();
      }
    });
    const sideVisibility = [-viewZ, viewX, viewZ, -viewX];
    for (let i = 0; i < 4; i++) {
      if (sideVisibility[i] <= 0) continue;
      const j = (i + 1) % 4;
      ctx.beginPath(); polygonPath(ctx, [face[i], face[j], back[j], back[i]]);
      ctx.fillStyle = plateColor(index); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.fill(); ctx.stroke();
    }
    surface(face, nearOffset, 0);
    drawPlateName(ctx, plate, face, holes, depthFor(index) + nearOffset, w, h);
    ctx.restore();
  }
  function drawArrow(ctx, path, startY, endY, head, w, h) {
    const a = project({ x: path.x * 175, y: startY, z: path.y * 210 }, w, h);
    const b = project({ x: path.x * 175, y: endY, z: path.y * 210 }, w, h);
    ctx.save();
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#cf2929";
    ctx.fillStyle = "#cf2929";
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const headLength = head && length > 1 ? Math.min(18, length) : 0;
    const ux = headLength ? (b.x - a.x) / length : 0, uy = headLength ? (b.y - a.y) / length : 0;
    const base = { x: b.x - ux * headLength, y: b.y - uy * headLength };
    // Le trait s'arrête à la base de la pointe, sinon son extrémité la dépasse.
    if (headLength) ctx.lineCap = "butt";
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(base.x, base.y); ctx.stroke();
    if (headLength) {
      const half = headLength * .45;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(base.x - uy * half, base.y + ux * half);
      ctx.lineTo(base.x + uy * half, base.y - ux * half);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function draw() {
    const canvas = $("scene"), rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d"), w = rect.width, h = rect.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);

    const result = Model.pathsFor(plates);
    const sortedPaths = [...result.paths].sort((a, b) => b.crossed - a.crossed || b.clearance - a.clearance);
    const paths = arrowMode === "aucune" ? [] : arrowMode === "pire" ? sortedPaths.slice(0, 1) : result.paths;
    const active = plates.map((p, index) => ({ p, index })).filter(({ p }) => p.active);
    const depthDirection = Math.cos(camera.yaw) * Math.cos(camera.pitch);
    const items = plates.map((plate, index) => ({
      depth: depthFor(index) * depthDirection,
      draw: () => drawPlate(ctx, plate, index, w, h),
    }));
    paths.forEach((path) => {
      const firstY = depthFor(active[0].index);
      const lastY = path.complete ? depthFor(active[active.length - 1].index) + 100 : depthFor(path.stopIndex) - 5;
      const stops = [firstY - 100, ...plates.map((_, i) => depthFor(i)).filter((y) => y > firstY - 100 && y < lastY), lastY];
      for (let i = 0; i < stops.length - 1; i++) {
        const start = stops[i], end = stops[i + 1];
        items.push({
          depth: (start + end) / 2 * depthDirection,
          draw: () => drawArrow(ctx, path, start, end, path.complete && i === stops.length - 2, w, h),
        });
      }
    });
    items.sort((a, b) => a.depth - b.depth).forEach((item) => item.draw());
  }
  const canvas = $("scene");
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    dragStart = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
    camera.yaw += dx * .008;
    camera.pitch = Math.max(-1.3, Math.min(1.3, camera.pitch + dy * .008));
    dragStart = { x: e.clientX, y: e.clientY };
    draw();
  });
  canvas.addEventListener("pointerup", () => { dragStart = null; });
  canvas.addEventListener("pointercancel", () => { dragStart = null; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    camera.zoom = Math.max(.55, Math.min(2.2, camera.zoom * (e.deltaY > 0 ? .92 : 1.08)));
    draw();
  }, { passive: false });
  $("langue").addEventListener("change", translate);
  $("scenario").addEventListener("change", (e) => {
    scenario = scenarios.find((s) => s.id === e.target.value);
    loadScenario();
  });
  $("couleurs").addEventListener("change", (e) => {
    colorMode = e.target.value; refresh();
  });
  $("ajouter").addEventListener("click", () => {
    const i = plates.length;
    let holeSeed = 0;
    while (plates.some((plate) => plate.holeSeed === holeSeed)) holeSeed++;
    const newPlate = {
      id: `plate-${Date.now()}-${i}`,
      name: I18n.langue() === "fr" ? `Nouvelle plaque ${i + 1}` : `New plate ${i + 1}`,
      active: true, mode: "passante",
      holeSeed, holes: Model.defaultHoles(holeSeed, Math.random, plates[0]?.holes.slice(1)),
    };
    const updated = [...plates, newPlate];
    Model.redistributePartialHoles(updated);
    plates = updated;
    refresh();
  });
  $("reinitialiser").addEventListener("click", () => {
    loadScenario();
  });
  $("vue-face").addEventListener("click", () => { camera = initialCamera(); draw(); });
  $("vue-cote").addEventListener("click", () => { camera = { yaw: -Math.PI / 2, pitch: 0, zoom: 1 }; draw(); });
  $("vue-bout").addEventListener("click", () => { camera = { yaw: 0, pitch: 0, zoom: 1 }; draw(); });
  document.querySelectorAll('input[name="fleches"]').forEach((radio) => {
    radio.addEventListener("change", () => { arrowMode = radio.value; draw(); });
  });
  new ResizeObserver(draw).observe(canvas.parentElement);
  loadScenario();
  translate();
})();
