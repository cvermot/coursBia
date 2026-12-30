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

  function defaultHoles(index, random = Math.random, reference = [], partialLengths = [], commonHole = null) {
    const jitter = (amount) => (random() * 2 - 1) * amount;
    const holes = [commonHole || {
      x: -.32 + jitter(.065),
      y: .05 + jitter(.065),
      r: .11 + random() * .10,
    }];
    const reserved = [{ x: -.32, y: .05, r: .31 }, ...reference];
    reference.slice(0, 2).forEach((anchor, i) => {
      if (index === 0 || index >= (partialLengths[i] || 0)) return;
      const r = Math.min(anchor.r, .10 + random() * .12);
      const dx = Math.min(.002, (1 - Math.abs(anchor.x) - r) / 2);
      const dy = Math.min(.002, (1 - Math.abs(anchor.y) - r) / 2);
      holes.push({ x: anchor.x + jitter(dx), y: anchor.y + jitter(dy), r });
    });
    const count = Math.max(holes.length - 1, 2 + Math.floor(random() * 3));
    for (let i = holes.length - 1; i < count; i++) {
      let candidate;
      for (let attempt = 0; attempt < 1000; attempt++) {
        const r = .10 + random() * .12;
        candidate = { x: (random() * 2 - 1) * (1 - r), y: (random() * 2 - 1) * (1 - r), r };
        if ([...holes, ...reserved].every((h) => Math.hypot(candidate.x - h.x, candidate.y - h.y) > candidate.r + h.r + .01)) break;
        candidate = null;
      }
      if (!candidate) throw new Error("Impossible de placer les trous sans chevauchement.");
      holes.push(candidate);
    }
    return holes;
  }

  // Chaque définition est un nom, ou un objet { name, active, bloquante }.
  function initialPlates(definitions, random = Math.random) {
    const plates = [];
    const partialLengths = choosePartialLengths(definitions.length, random);
    definitions.forEach((definition, i) => {
      const { name, active = true, bloquante = false } = typeof definition === "string" ? { name: definition } : definition;
      plates.push({
        id: `plate-${i + 1}-${Date.now()}`,
        name,
        active,
        mode: bloquante ? "bloquante" : "passante",
        holeSeed: i,
        holes: defaultHoles(i, random, plates[0]?.holes.slice(1), partialLengths),
      });
    });
    return plates;
  }

  function choosePartialLengths(count, random) {
    if (count < 2) return [];
    const minimum = Math.min(3, count - 1);
    const choices = count - minimum;
    const first = Math.floor(random() * choices);
    const second = choices === 1 ? first : (first + 1 + Math.floor(random() * (choices - 1))) % choices;
    return [minimum + first, minimum + second];
  }

  function redistributePartialHoles(plates, random = Math.random) {
    if (plates.length < 2) return;
    const partialLengths = choosePartialLengths(plates.length, random);
    const reference = plates[0].holes.slice(1);
    const holes = plates.map((plate, index) => index === 0
      ? plate.holes
      : defaultHoles(index, random, reference, partialLengths, plate.holes[0]));
    plates.forEach((plate, index) => { plate.holes = holes[index]; });
  }

  function openHoles(plate) {
    return plate.mode === "bloquante" ? plate.holes.slice(1) : plate.holes;
  }

  function pathsFor(plates) {
    const active = plates.map((plate, index) => ({ plate, index })).filter(({ plate }) => plate.active);
    if (!active.length) return { paths: [], blocked: true };
    const circles = active.flatMap(({ plate }) => openHoles(plate).map((h) => ({
      x: h.x, y: h.y, r: h.r,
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
    const paths = openHoles(first).map((hole) => {
      let best = null;
      for (const point of candidates) {
        if (!contains(hole, point)) continue;
        let crossed = 0, clearance = Infinity;
        for (const { plate } of active) {
          const margins = openHoles(plate).map((h) =>
            h.r - Math.hypot(point.x - h.x, point.y - h.y));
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
    initialPlates,
    redistributePartialHoles,
    openHoles,
    pathsFor,
    uniformPaletteIndex,
  };
})(typeof window !== "undefined" ? window : globalThis);
