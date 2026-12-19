// Perspective pédagogique : coordonnées en NM, altitude en pieds.
(function (root) {
  const PIEDS_PAR_NM = 6076.12;
  const METRES_PAR_NM = 1852;
  const PLAN_PROCHE = 0.02;

  function camera(point, avion) {
    const angle = (avion.capDeg - avion.capApprocheDeg) * Math.PI / 180;
    const lateral = point.lateralNm - avion.lateralNm;
    const distance = point.distanceNm - avion.distanceNm;
    return {
      x: lateral * Math.cos(angle) + distance * Math.sin(angle),
      y: (point.altitudeFt - avion.altitudeFt) / PIEDS_PAR_NM,
      z: lateral * Math.sin(angle) - distance * Math.cos(angle),
    };
  }

  function decouper(points) {
    const resultat = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const dansA = a.z >= PLAN_PROCHE, dansB = b.z >= PLAN_PROCHE;
      if (dansA !== dansB) {
        const t = (PLAN_PROCHE - a.z) / (b.z - a.z);
        resultat.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: PLAN_PROCHE });
      }
      if (dansB) resultat.push(b);
    }
    return resultat;
  }

  function projeter(point, largeur, hauteur) {
    const focale = largeur / (2 * Math.tan(55 * Math.PI / 360));
    return { x: largeur / 2 + focale * point.x / point.z, y: hauteur / 2 - focale * point.y / point.z };
  }

  function dessiner(canvas, approche, avion) {
    const largeur = canvas.clientWidth, hauteur = canvas.clientHeight;
    if (!largeur || !hauteur) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(largeur * ratio);
    canvas.height = Math.round(hauteur * ratio);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = "#b8dcf5";
    ctx.fillRect(0, 0, largeur, hauteur / 2);
    ctx.fillStyle = "#799a71";
    ctx.fillRect(0, hauteur / 2, largeur, hauteur / 2);

    const vue = { ...avion, capApprocheDeg: approche.capDeg };
    const point = (lateralNm, distanceNm, altitudeFt) => ({ lateralNm, distanceNm, altitudeFt });
    const forme = (points, couleur, trait) => {
      const visibles = decouper(points.map((p) => camera(p, vue)));
      if (visibles.length < 3) return;
      ctx.beginPath();
      visibles.map((p) => projeter(p, largeur, hauteur)).forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = couleur;
      ctx.fill();
      if (trait) { ctx.strokeStyle = trait; ctx.lineWidth = 1; ctx.stroke(); }
    };
    const sol = approche.altitudeSeuilFt;
    const longueur = 3000 / METRES_PAR_NM, demiLargeur = 22.5 / METRES_PAR_NM;
    forme([point(-demiLargeur, 0, sol), point(demiLargeur, 0, sol),
      point(demiLargeur, -longueur, sol), point(-demiLargeur, -longueur, sol)], "#484c50", "#e7e7e7");
    for (let d = 0.1; d < longueur; d += 0.12) {
      forme([point(-0.001, -d, sol + 1), point(0.001, -d, sol + 1),
        point(0.001, -Math.min(d + 0.06, longueur), sol + 1),
        point(-0.001, -Math.min(d + 0.06, longueur), sol + 1)], "#fff");
    }
    const fin = Math.max(20, avion.distanceNm + 2);
    const glide = (d) => sol + approche.hauteurSeuilFt + d * PIEDS_PAR_NM * Math.tan(approche.penteDeg * Math.PI / 180);
    forme([point(-2, 0, glide(0)), point(2, 0, glide(0)),
      point(2, fin, glide(fin)), point(-2, fin, glide(fin))], "#ffbd0038", "#bd7e0099");
    forme([point(0, 0, sol), point(0, fin, sol),
      point(0, fin, glide(fin) + 6000), point(0, 0, sol + 6000)], "#248bff38", "#005cc599");
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(largeur / 2 - 7, hauteur / 2);
    ctx.lineTo(largeur / 2 + 7, hauteur / 2);
    ctx.moveTo(largeur / 2, hauteur / 2 - 7);
    ctx.lineTo(largeur / 2, hauteur / 2 + 7);
    ctx.stroke();
  }

  const VueIls3d = { camera, decouper, projeter, dessiner };
  if (typeof module !== "undefined" && module.exports) module.exports = VueIls3d;
  else root.VueIls3d = VueIls3d;
})(typeof window !== "undefined" ? window : globalThis);
