(function (root) {
  const defaultPlateNames = {
    fr: ["Organisation", "Formation", "Procédures", "Maintenance", "Dernier recours"],
    en: ["Organization", "Training", "Procedures", "Maintenance", "Last resort"],
  };

  const palette = [];
  const stops = [
    [0, [48, 94, 168]],
    [0.16, [36, 173, 200]],
    [0.34, [74, 190, 122]],
    [0.52, [238, 198, 62]],
    [0.70, [237, 126, 45]],
    [0.86, [210, 62, 62]],
    [1, [133, 62, 154]],
  ];
  for (let i = 0; i < 100; i++) {
    const p = i / 99;
    let left = stops[0], right = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (p >= stops[s][0] && p <= stops[s + 1][0]) { left = stops[s]; right = stops[s + 1]; break; }
    }
    const m = (p - left[0]) / (right[0] - left[0] || 1);
    const rgb = left[1].map((v, k) => Math.round(v + (right[1][k] - v) * m));
    palette.push(`rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
  }

  function defaultHoles(index) {
    return [
      { x: -.32, y: .05, r: .18 },
      { x: .42 + (index % 2) * .08, y: -.32 + (index % 3) * .12, r: .16 },
      { x: -.48, y: .42 - (index % 2) * .10, r: .15 },
    ];
  }

  function initialPlates(language = "fr") {
    const names = language === "en"
      ? ["Staffing organization", "Frequency workload", "Runway monitoring", "Landing clearance", "Crew vigilance"]
      : ["Organisation des effectifs", "Charge de fréquence", "Surveillance de piste", "Clairance d'atterrissage", "Vigilance des équipages"];
    return names.map((name, i) => ({
      id: `plate-${i + 1}-${Date.now()}`,
      name,
      active: true,
      mode: i === 4 ? "passante" : "passante",
      custom: i === 1 || i === 3,
      paletteIndex: i === 1 ? 0 : i === 3 ? 99 : 0,
      offsetX: 0,
      holes: defaultHoles(i),
    }));
  }

  function pathsFor(plates) {
    const active = plates.filter((p) => p.active);
    if (!active.length) return { paths: [], blocked: true };
    const passantes = active.filter((p) => p.mode === "passante");
    if (active.some((p) => p.mode === "bloquante")) return { paths: [], blocked: true };
    if (!passantes.length) return { paths: [], blocked: true };

    const candidates = passantes[0].holes.map((h) => ({ x: h.x, y: h.y, r: h.r }));
    const paths = candidates.map((h) => [h]).filter(() => true);
    for (let i = 1; i < passantes.length; i++) {
      for (let j = 0; j < paths.length; j++) {
        if (!paths[j]) continue;
        const last = paths[j][paths[j].length - 1];
        const nearest = passantes[i].holes
          .map((h) => ({ h, d: Math.hypot(h.x - last.x, h.y - last.y) }))
          .sort((a, b) => a.d - b.d)[0];
        if (!nearest || nearest.d > (last.r + nearest.h.r) * .72) {
          paths[j] = null;
        } else {
          paths[j].push({ x: nearest.h.x, y: nearest.h.y, r: nearest.h.r });
        }
      }
    }
    const valid = paths.filter(Boolean);
    return { paths: valid, blocked: valid.length === 0 };
  }

  function uniformPaletteIndex(index, total) {
    if (total <= 1) return 49;
    return Math.round(index * 99 / (total - 1));
  }

  root.PlaquesModel = {
    palette,
    initialPlates,
    pathsFor,
    uniformPaletteIndex,
  };
})(typeof window !== "undefined" ? window : globalThis);
