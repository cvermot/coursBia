(function (root) {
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
      mode: "passante",
      offsetX: 0,
      holes: defaultHoles(i),
    }));
  }

  function pathsFor(plates) {
    const active = plates.map((plate, index) => ({ plate, index })).filter(({ plate }) => plate.active);
    if (!active.length) return { paths: [], blocked: true };
    const circles = active.flatMap(({ plate }) => plate.holes.map((h) => ({
      x: h.x + (plate.offsetX || 0) / 175, y: h.y, r: h.r,
    })));
    const candidates = circles.map(({ x, y }) => ({ x, y }));
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        const a = circles[i], b = circles[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        candidates.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        if (d < 1e-10 || d > a.r + b.r || d < Math.abs(a.r - b.r)) continue;
        const along = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
        const height = Math.sqrt(Math.max(0, a.r * a.r - along * along));
        const x = a.x + along * dx / d, y = a.y + along * dy / d;
        for (const sign of [-1, 1]) {
          const intersection = { x: x + sign * height * dy / d, y: y - sign * height * dx / d };
          for (let k = 0; k < 16; k++) {
            const angle = k * Math.PI / 8;
            candidates.push({ x: intersection.x + 1e-5 * Math.cos(angle), y: intersection.y + 1e-5 * Math.sin(angle) });
          }
        }
      }
    }
    const contains = (c, p) => Math.hypot(p.x - c.x, p.y - c.y) < c.r - 1e-7;
    const first = active[0].plate;
    const paths = first.holes.map((hole) => {
      const start = { x: hole.x + (first.offsetX || 0) / 175, y: hole.y, r: hole.r };
      let best = null;
      for (const point of candidates) {
        if (!contains(start, point)) continue;
        let crossed = 0, clearance = Infinity;
        for (const { plate } of active) {
          if (plate.mode === "bloquante") break;
          const margins = plate.holes.map((h) =>
            h.r - Math.hypot(point.x - h.x - (plate.offsetX || 0) / 175, point.y - h.y));
          const margin = Math.max(...margins);
          if (margin <= 1e-7) break;
          clearance = Math.min(clearance, margin);
          crossed++;
        }
        if (!best || crossed > best.crossed || (crossed === best.crossed && clearance > best.clearance)) {
          best = { x: point.x, y: point.y, crossed, clearance };
        }
      }
      if (!best) return null;
      best.complete = best.crossed === active.length;
      best.stopIndex = best.complete ? null : active[best.crossed].index;
      return best;
    }).filter(Boolean);
    return { paths, blocked: !paths.some((path) => path.complete) };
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
