(function (root) {
  const Aero = root.Aero || (typeof require !== "undefined" ? require("./aero.js") : null);
  const LARGEUR = 1300;
  const HAUTEUR = 360;
  const ECHELLE = 330; // pixels par corde
  const X_MIN = -1.3;
  const X_MAX = LARGEUR / ECHELLE + X_MIN;
    const PIVOT = 0.5; // abscisse (corde) du centre de rotation, dans le repère du profil
  const LENT = [30, 90, 230];
  const MOYEN = [130, 150, 175];
  const RAPIDE = [230, 40, 40];
  const COULEURS_ZONE = { laminaire: "#2e9e5b", turbulent: "#f08a24", decolle: "#8e44ad" };

  const borne = (v, min, max) => Math.max(min, Math.min(max, v));
  const DENSITE = 1.4; // particules par pixel de hauteur
  const aleatoire = () => Math.random() - 0.5;

  function pointDansContour(poly, x, y) {
    let dedans = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dedans = !dedans;
    }
    return dedans;
  }

  class Soufflerie {
    constructor(canvas, nombre = 520, hauteur = HAUTEUR) {
      this.canvas = canvas;
      this.H = hauteur;
      this.yMax = hauteur / ECHELLE / 2;
      canvas.width = LARGEUR;
      canvas.height = this.H;
      this.ctx = canvas.getContext("2d");
      this.traces = document.createElement("canvas");
      this.traces.width = LARGEUR;
      this.traces.height = this.H;
      this.ctxTraces = this.traces.getContext("2d");
      this.particules = Array.from({ length: nombre }, () => this.nouvelle(true));
      this.vitesseVisuelle = 1;
      this.zoom = 1;
      this.options = { traces: true, zones: true, pressions: false };
      this.tmp = [0, 0];
      this.etat = null;
    }

    definirProfil(profil) {
      this.profil = profil;
      this.champ = Aero.creerChampPotentiel(profil);
      const { points } = Aero.contour(profil, 28);
      this.polygone = points;
      this.etat = null;
    }

    definirIncidence(alpha) {
      const dec = Aero.decollement(this.profil, alpha);
      this.alpha = alpha;
      this.rad = (alpha * Math.PI) / 180;
      this.cos = Math.cos(this.rad);
      this.sin = Math.sin(this.rad);
      this.dec = dec;
      this.xSep = Math.max(dec.f, 0.08);
      this.decolle = dec.f < 0.97;
      this.coteDecolle = dec.face === "extrados" ? 1 : -1;
      this.flux = this.champ.pourIncidence(alpha, dec.facteur);
      const bonus = Math.max(0, alpha - this.profil.alpha0);
      this.xTransition = borne(this.profil.transition * (1 - bonus / 22), 0.05, 0.95);
      this.xTransitionIntrados = Math.min(0.9, this.profil.transition + 0.2);
    }

    // Adapte la hauteur logique du canvas au rapport largeur/hauteur de la zone d'affichage.
    redimensionner(hauteur) {
      hauteur = Math.round(borne(hauteur, 200, 1000));
      if (Math.abs(hauteur - this.H) < 6) return;
      this.H = hauteur;
      this.yMax = hauteur / ECHELLE / 2;
      this.canvas.height = hauteur;
      this.traces.height = hauteur;
      const n = Math.round(hauteur * DENSITE);
      while (this.particules.length < n) this.particules.push(this.nouvelle(true));
      this.particules.length = Math.min(this.particules.length, n);
      this.particules.forEach((p) => this.reinitialiser(p, true));
    }

    nouvelle(initiale = false) {
      const p = { x: 0, y: 0, ux: 0, uy: 0, px: 0, py: 0, etat: "libre", vit: 1 };
      this.reinitialiser(p, initiale);
      return p;
    }

    reinitialiser(p, initiale) {
      const tirage = Math.random();
      p.x = initiale ? X_MIN + Math.random() * (X_MAX - X_MIN) : X_MIN;
      if (tirage < 0.2) p.y = 0.5 * (this.sin || 0) - 0.03 + aleatoire() * 0.1;
      else if (tirage < 0.5) p.y = aleatoire() * 0.5;
      else p.y = aleatoire() * 2 * this.yMax * 0.98;
      p.px = p.x;
      p.py = p.y;
      p.ux = p.uy = 0;
      p.etat = "libre";
    }

    versProfil(x, y, sortie) {
      sortie[0] = x * this.cos - y * this.sin + PIVOT;
      sortie[1] = x * this.sin + y * this.cos;
    }

    versMonde(x, y, sortie) {
      sortie[0] = x * this.cos + y * this.sin;
      sortie[1] = -x * this.sin + y * this.cos;
    }

    epaisseurDecollement(xs) {
      return 0.015 + 0.38 * Math.max(0, xs - this.xSep);
    }

    // Distance au profil, abscisse le long de la corde et face (1 = extrados) du point le plus proche.
    procheParoi(x, y) {
      const pan = this.champ.panneaux;
      let meilleureD = Infinity;
      let xs = 0;
      let indice = 0;
      let tx = 1;
      let ty = 0;
      for (let j = 0; j < pan.length; j++) {
        const q = pan[j];
        const t = borne(((x - q.x1) * q.tx + (y - q.y1) * q.ty) / q.l, 0, 1);
        const dx = x - (q.x1 + t * q.l * q.tx);
        const dy = y - (q.y1 + t * q.l * q.ty);
        const d2 = dx * dx + dy * dy;
        if (d2 < meilleureD) {
          meilleureD = d2;
          xs = q.x1 + t * q.l * q.tx;
          indice = j;
          tx = q.tx;
          ty = q.ty;
        }
      }
      return { d: Math.sqrt(meilleureD), xs: borne(xs, 0, 1), cote: indice >= pan.length / 2 ? 1 : -1, tx, ty };
    }

    pas(dt) {
      if (!this.flux) return;
      const v = this.tmp;
      const af = [0, 0];
      const vitesse = 0.55 * this.vitesseVisuelle;
      const xTEmonde = [0, 0];
      this.versMonde(1 - PIVOT, 0, xTEmonde);
      const hBE = this.decolle ? this.epaisseurDecollement(1) : 0;
      for (const p of this.particules) {
        p.px = p.x;
        p.py = p.y;
        this.versProfil(p.x, p.y, af);
        const ax = af[0];
        const ay = af[1];
        this.flux.vitesse(ax, ay, v);
        this.versMonde(v[0], v[1], v);
        let vx = v[0];
        let vy = v[1];
        p.vit = Math.hypot(vx, vy);
        let etat = "libre";
        let amplitude = 0;
        let facteur = 1;
        if (ax > -0.1 && ax < 1.15 && Math.abs(ay) < 0.35) {
          const m = this.procheParoi(ax, ay);
          const xs = m.xs;
          const separee = this.decolle && m.cote === this.coteDecolle && xs > this.xSep;
          if (separee && m.d < this.epaisseurDecollement(xs)) {
            etat = "decolle";
            amplitude = 0.6;
            facteur = 0.25;
            const h = this.epaisseurDecollement(xs);
            const retour = -0.35 * (1 - m.d / h);
            const tw = [0, 0];
            this.versMonde(m.tx * this.coteDecolle, m.ty * this.coteDecolle, tw);
            vx = vx * facteur + retour * tw[0];
            vy = vy * facteur + retour * tw[1];
          } else {
            const xt = m.cote === 1 ? this.xTransition : this.xTransitionIntrados;
            const turbulent = xs >= xt;
            const delta = turbulent ? 0.012 + 0.06 * Math.pow(xs, 0.8) : 0.006 + 0.02 * Math.sqrt(xs);
            if (m.d < delta) {
              const r = m.d / delta;
              facteur = turbulent ? Math.max(0.15, Math.pow(r, 1 / 7)) : Math.max(0.05, 1 - (1 - r) * (1 - r));
              etat = turbulent ? "turbulent" : "laminaire";
              amplitude = turbulent ? 0.15 : 0;
              vx *= facteur;
              vy *= facteur;
            }
          }
        }
        if (ax > 1) {
          const dxw = p.x - xTEmonde[0];
          if (dxw > 0) {
            const demi = hBE + 0.02 + (this.decolle ? 0.15 : 0.05) * dxw;
            const centre = xTEmonde[1] + this.coteDecolle * hBE * 0.5 * (this.decolle ? 1 : 0);
            if (Math.abs(p.y - centre) < demi) {
              if (this.decolle) {
                etat = "decolle";
                amplitude = 0.6;
                vx *= 0.45;
                vy *= 0.45;
              } else {
                etat = "turbulent";
                amplitude = 0.15;
                vx *= 0.85;
              }
            }
          }
        }
        p.etat = etat;
        const k = 0.12;
        p.ux = p.ux * (1 - k) + aleatoire() * amplitude * 2 * k * 2.2;
        p.uy = p.uy * (1 - k) + aleatoire() * amplitude * 2 * k * 2.2;
        p.x += (vx + p.ux) * dt * vitesse;
        p.y += (vy + p.uy) * dt * vitesse;
        if (p.x > X_MAX || p.x < X_MIN - 0.2 || Math.abs(p.y) > this.yMax) this.reinitialiser(p, false);
        else {
          this.versProfil(p.x, p.y, af);
          if (af[0] > -0.01 && af[0] < 1.01 && Math.abs(af[1]) < 0.3 && pointDansContour(this.polygone, af[0], af[1])) this.reinitialiser(p, false);
        }
      }
    }

    // Position à l'écran après zoom centré sur le profil (le profil glisse vers le centre en zoomant).
    ancrageX() {
      const cx = this.px(0);
      return cx + (LARGEUR / 2 - cx) * Math.min(1, (this.zoom - 1) / 2);
    }

    ecranX(x) { return this.ancrageX() + (this.px(x) - this.px(0)) * this.zoom; }

    ecranY(y) { return this.H / 2 + (this.py(y) - this.H / 2) * this.zoom; }

    px(x) { return (x - X_MIN) * ECHELLE; }
    py(y) { return this.H / 2 - y * ECHELLE; }

    // Trace le chemin du profil dans le repère canvas courant (corde = 1, pivot = origine).
    chemin(ctx) {
      ctx.beginPath();
      this.polygone.forEach((pt, i) => {
        const x = (pt.x - PIVOT) * ECHELLE;
        const y = -pt.y * ECHELLE;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }

    // Répartition des pressions sur l'extrados : flèches dirigées vers l'extérieur pour une dépression
    // (Cp < 0), vers la paroi pour une surpression. Après le point de décollement, la dépression
    // s'effondre (pression proche de celle de l'air libre) : seule la zone du bord d'attaque aspire.
    dessinerPressions(ctx) {
      const pan = this.champ.panneaux;
      const cp = this.flux.cp;
      const z = this.zoom;
      const K = 26;
      const MAX = 150;
      const demi = pan.length / 2;
      let cpSep = null;
      const pts = [];
      for (let i = demi; i < pan.length; i++) {
        const q = pan[i];
        let c = cp[i];
        if (this.decolle && this.coteDecolle === 1 && q.mx > this.xSep) {
          if (cpSep === null) cpSep = c;
          // Zone décollée : la dépression s'effondre vers une valeur faible et quasi constante.
          const palier = borne(0.2 * cpSep, -0.8, 0);
          c = palier + (cpSep - palier) * Math.max(0, 1 - (q.mx - this.xSep) / 0.06);
        }
        pts.push({ q, c, l: borne(Math.abs(c) * K, 0, MAX) });
      }
      ctx.lineWidth = 1.6 / z;
      const tete = 6 / z;
      const env = [];
      pts.forEach(({ q, c, l }) => {
        const dx = q.nx;
        const dy = -q.ny;
        const s = (c < 0 ? 1 : -1) * (l / z);
        const sx = (q.mx - PIVOT) * ECHELLE;
        const sy = -q.my * ECHELLE;
        const ex = sx + dx * s;
        const ey = sy + dy * s;
        env.push([ex, ey]);
        if (l < 1.5) return;
        const [tx, ty, hx, hy] = c < 0 ? [sx, sy, ex, ey] : [ex, ey, sx, sy];
        const ux = (hx - tx) / Math.abs(s);
        const uy = (hy - ty) / Math.abs(s);
        ctx.strokeStyle = ctx.fillStyle = c < 0 ? "#1565c0" : "#c62828";
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - ux * tete * 1.6 + uy * tete * 0.6, hy - uy * tete * 1.6 - ux * tete * 0.6);
        ctx.lineTo(hx - ux * tete * 1.6 - uy * tete * 0.6, hy - uy * tete * 1.6 + ux * tete * 0.6);
        ctx.closePath();
        ctx.fill();
      });
      ctx.strokeStyle = "rgba(60,60,60,0.7)";
      ctx.lineWidth = 1.2 / z;
      ctx.beginPath();
      env.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }

    dessinerZones(ctx) {
      const { haut, bas } = this.contourCache || (this.contourCache = Aero.contour(this.profil, 28));
      const poser = (pts, x0, x1, couleur, epaisseur, cote) => {
        const coupe = pts.filter((q) => q.x >= x0 && q.x <= x1);
        if (coupe.length < 2) return;
        ctx.beginPath();
        coupe.forEach((q, i) => {
          const h = typeof epaisseur === "function" ? epaisseur(q.x) : epaisseur;
          const x = (q.x - PIVOT) * ECHELLE;
          const y = -(q.y + cote * h) * ECHELLE;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        for (let i = coupe.length - 1; i >= 0; i--) ctx.lineTo((coupe[i].x - PIVOT) * ECHELLE, -coupe[i].y * ECHELLE);
        ctx.closePath();
        ctx.fillStyle = couleur;
        ctx.fill();
      };
      const lam = (x) => 0.006 + 0.02 * Math.sqrt(x);
      const tur = (x) => 0.012 + 0.06 * Math.pow(x, 0.8);
      const xtU = this.xTransition;
      const xtL = this.xTransitionIntrados;
      const xs = this.decolle && this.coteDecolle === 1 ? this.xSep : 1;
      const xi = this.decolle && this.coteDecolle === -1 ? this.xSep : 1;
      ctx.globalAlpha = 0.45;
      poser(haut, 0, Math.min(xtU, xs), COULEURS_ZONE.laminaire, lam, 1);
      poser(haut, xtU, xs, COULEURS_ZONE.turbulent, tur, 1);
      poser(bas, 0, Math.min(xtL, xi), COULEURS_ZONE.laminaire, lam, -1);
      poser(bas, xtL, xi, COULEURS_ZONE.turbulent, tur, -1);
      if (this.decolle) {
        const pts = this.coteDecolle === 1 ? haut : bas;
        poser(pts, this.xSep, 1, COULEURS_ZONE.decolle, (x) => this.epaisseurDecollement(x), this.coteDecolle);
      }
      ctx.globalAlpha = 1;
    }

    dessiner(forces) {
      const ctx = this.ctx;
      const tr = this.ctxTraces;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#f7fafd";
      ctx.fillRect(0, 0, LARGEUR, this.H);
      if (this.options.traces) {
        tr.globalCompositeOperation = "destination-out";
        tr.fillStyle = "rgba(0,0,0,0.16)";
        tr.fillRect(0, 0, LARGEUR, this.H);
        tr.globalCompositeOperation = "source-over";
      } else tr.clearRect(0, 0, LARGEUR, this.H);
      tr.lineWidth = 2.2;
      tr.lineCap = "round";
      for (const p of this.particules) {
        tr.strokeStyle = this.couleurParticule(p);
        tr.beginPath();
        tr.moveTo(this.ecranX(p.px), this.ecranY(p.py));
        tr.lineTo(this.ecranX(p.x), this.ecranY(p.y));
        tr.stroke();
      }
      // Zoom centré sur le profil ; le profil glisse vers le centre de la vue quand on zoome.
      const z = this.zoom;
      const cx = this.px(0);
      const ax = this.ancrageX();
      ctx.save();
      ctx.translate(ax, this.H / 2);
      ctx.scale(z, z);
      ctx.translate(-cx, -this.H / 2);
      // Repère du profil : origine au pivot, rotation visuelle nez vers le haut.
      ctx.save();
      ctx.translate(this.px(0), this.py(0));
      ctx.rotate(this.rad);
      if (this.options.zones) this.dessinerZones(ctx);
      ctx.restore();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.traces, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(this.px(0), this.py(0));
      ctx.rotate(this.rad);
      this.chemin(ctx);
      ctx.fillStyle = this.couleur;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#102030";
      ctx.stroke();
      ctx.restore();
      if (this.options.pressions) {
        ctx.save();
        ctx.translate(this.px(0), this.py(0));
        ctx.rotate(this.rad);
        this.dessinerPressions(ctx);
        ctx.restore();
      }
      if (this.options.zones) this.dessinerEtiquettes(ctx);
      ctx.restore();
      if (forces) this.dessinerForces(ctx, forces);
      ctx.fillStyle = "#445";
      ctx.font = "bold 15px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${this.libelles.windFlow}`, LARGEUR - 10, this.H - 10);
      ctx.textAlign = "left";
      ctx.fillText(`${this.libelles.attacked} ${this.alpha.toFixed(1)}°`, 10, this.H - 10);
    }

    dessinerEtiquettes(ctx) {
      ctx.font = `${13 / this.zoom}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      const centre = this.coteDecolle === 1 ? 1 : -1;
      const place = (txt, xs, couleur, cote, decalage) => {
        const pt = [0, 0];
        this.versMonde(xs - PIVOT, 0, pt);
        const x = this.px(pt[0]);
        const y = this.py(pt[1]) - cote * decalage * ECHELLE;
        ctx.fillStyle = couleur;
        ctx.fillText(txt, x, y);
      };
      const off = Math.abs(this.sin) * 0.15 + 0.2;
      const finTurbulent = this.decolle && centre === 1 ? this.xSep : 1;
      if (this.xTransition > 0.25) place(this.libelles.laminarLabel, Math.min(this.xTransition, 0.9) / 2, COULEURS_ZONE.laminaire, 1, off);
      if (this.xTransition < finTurbulent - 0.22) place(this.libelles.turbulentLabel, (this.xTransition + (this.decolle && centre === 1 ? this.xSep : 1)) / 2, COULEURS_ZONE.turbulent, 1, off + 0.08);
      if (this.decolle && centre === 1) place(this.libelles.separatedLabel, (this.xSep + 1) / 2 + 0.1, COULEURS_ZONE.decolle, 1, this.epaisseurDecollement(1) + off);
    }

    // Flèches dessinées à l'écran (hors zoom) pour garder des proportions constantes.
    dessinerForces(ctx, f) {
      const origine = [0, 0];
      this.versMonde(0.25 - PIVOT, 0, origine);
      const ox = this.ecranX(origine[0]);
      const oy = this.ecranY(origine[1]);
      const fleche = (dx, dy, couleur, texte) => {
        const lon = Math.hypot(dx, dy);
        if (lon < 3) return;
        const a = Math.atan2(dy, dx);
        const tete = Math.min(20, lon * 0.6);
        const bx = ox + (dx / lon) * (lon - tete * 0.8);
        const by = oy + (dy / lon) * (lon - tete * 0.8);
        ctx.strokeStyle = couleur;
        ctx.fillStyle = couleur;
        ctx.lineWidth = 3;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ox + dx, oy + dy);
        ctx.lineTo(ox + dx - tete * Math.cos(a - 0.4), oy + dy - tete * Math.sin(a - 0.4));
        ctx.lineTo(ox + dx - tete * Math.cos(a + 0.4), oy + dy - tete * Math.sin(a + 0.4));
        ctx.closePath();
        ctx.fill();
        ctx.font = "bold 13px system-ui, sans-serif";
        ctx.textAlign = dx > 0 && Math.abs(dx) > Math.abs(dy) ? "left" : "center";
        ctx.fillText(texte, ox + dx + (Math.abs(dx) > Math.abs(dy) ? 8 : 0), Math.max(18, oy + dy + (dy < 0 ? -8 : 16)));
      };
      const longueurMax = 0.4 * this.H;
      const lift = borne((f.portance / 20000) * longueurMax, -longueurMax, longueurMax);
      const drag = borne((f.trainee / 16000) * 110 * 5, 0, 200);
      fleche(0, -lift, "#0a7d38", `${this.libelles.liftArrow} ${(f.portance / 1000).toFixed(1)} kN`);
      fleche(drag, 0, "#b0261a", `${this.libelles.dragScaled} ${(f.trainee / 1000).toFixed(2)} kN`);
    }

    couleurParticule(p) {
      if (this.options.zones) {
        if (p.etat === "laminaire") return COULEURS_ZONE.laminaire;
        if (p.etat === "turbulent") return COULEURS_ZONE.turbulent;
        if (p.etat === "decolle") return COULEURS_ZONE.decolle;
      }
      const t = borne((p.vit - 0.5) / 1.0, 0, 1);
      const [a, b] = t < 0.5 ? [LENT, MOYEN] : [MOYEN, RAPIDE];
      const k = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
    }
  }

  const API = { Soufflerie, LARGEUR, HAUTEUR, COULEURS_ZONE };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.EcoulementFlow = API;
})(typeof window !== "undefined" ? window : globalThis);
