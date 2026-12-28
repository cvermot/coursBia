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

  function fixedHoles(index) {
    const shift = (index % 5 - 2) * .012;
    const variation = ((index * 3) % 11 - 5) * .018;
    const height = ((index * 5) % 9 - 4) * .025;
    const diagonal = index % 2 === 0;
    return [
      { x: -.32 + shift, y: .05 - shift, r: .12 + .1 * index / (index + 5) },
      { x: .54 + variation, y: (diagonal ? .52 : -.52) + height, r: .12 + (index % 3) * .015 },
      { x: -.58 + variation, y: (diagonal ? -.52 : .52) - height, r: .11 + (index % 4) * .01 },
    ];
  }

  function defaultHoles(index, random = Math.random) {
    const jitter = (amount) => (random() * 2 - 1) * amount;
    const diagonal = index % 2 === 0;
    const slots = [
      [.47, diagonal ? .38 : -.38],
      [-.47, diagonal ? -.38 : .38],
      [.72, diagonal ? .70 : -.70],
      [-.72, diagonal ? -.70 : .70],
    ];
    const holes = [{
      x: -.32 + jitter(.025),
      y: .05 + jitter(.025),
      r: .11 + (index % 5) * .012 + random() * .01,
    }];
    slots.slice(0, 2).forEach(([x, y]) => {
      holes.push({ x: x + jitter(.025), y: y + jitter(.025), r: .075 + random() * .035 });
    });
    slots.slice(2).forEach(([x, y]) => {
      if (random() < .5) holes.push({ x: x + jitter(.025), y: y + jitter(.025), r: .075 + random() * .035 });
    });
    return holes;
  }

  function hasFixedHoles(holes, index) {
    return Number.isInteger(index) && index >= 0 && JSON.stringify(holes) === JSON.stringify(fixedHoles(index));
  }

  function hasLegacyHoles(holes) {
    if (!Array.isArray(holes)) return false;
    if (holes.length === 3) {
      const [a, b, c] = holes;
      return a.x === -.32 && a.y === .05 && a.r === .18 &&
        [.42, .5].includes(b.x) && [-.32, -.2, -.08].some((y) => Math.abs(b.y - y) < 1e-10) &&
        b.r === .16 && c.x === -.48 && [.42, .32].some((y) => Math.abs(c.y - y) < 1e-10) && c.r === .15;
    }
    if (holes.length === 2) {
      const [a, b] = holes;
      return [-.35, 0, .35].some((x) => Math.abs(a.x - x) < 1e-10) && a.y === -.05 && a.r === .18 &&
        b.x === .42 && b.y === .35 && b.r === .16;
    }
    return false;
  }

  function initialPlates(language = "fr", random = Math.random) {
    const names = language === "en"
      ? ["Staffing organization", "Frequency workload", "Runway monitoring", "Landing clearance", "Crew vigilance"]
      : ["Organisation des effectifs", "Charge de fréquence", "Surveillance de piste", "Clairance d'atterrissage", "Vigilance des équipages"];
    return names.map((name, i) => ({
      id: `plate-${i + 1}-${Date.now()}`,
      name,
      active: true,
      mode: "passante",
      offsetX: 0,
      holeSeed: i,
      holes: defaultHoles(i, random),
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
    defaultHoles,
    hasLegacyHoles,
    hasFixedHoles,
    initialPlates,
    pathsFor,
    uniformPaletteIndex,
  };
})(typeof window !== "undefined" ? window : globalThis);
