// Instruments : empilement de couches SVG (toutes en 240x240) animées par CSS.
(function (root) {
  const TAILLE = 240;

  function couche(parent, src, classe) {
    const img = document.createElement("img");
    img.src = src;
    img.draggable = false;
    img.className = "couche" + (classe ? " " + classe : "");
    img.alt = "";
    parent.appendChild(img);
    return img;
  }
  const tourne = (el, deg, cx = TAILLE / 2, cy = TAILLE / 2) => {
    el.style.transformOrigin = `${cx / TAILLE * 100}% ${cy / TAILLE * 100}%`;
    el.style.transform = `rotate(${deg}deg)`;
  };

  // ---- VOR : l'OBS est piloté par la molette ou par glissement vertical ----
  const BOUTON = { x: 37.6, y: 202.9 };
  const PX_PAR_DEG = 4.6; // déflexion de l'aiguille (px sur 240) par degré d'écart

  class InstrumentVor {
    constructor(conteneur, { dossier = "img/vor/", onObs }) {
      this.el = conteneur;
      this.el.classList.add("instrument");
      couche(this.el, dossier + "vor_face_fixed.svg");
      this.face = couche(this.el, dossier + "vor_face.svg");
      this.aiguille = couche(this.el, dossier + "vor_hand.svg");
      this.flag = couche(this.el, dossier + "vor_flag.svg");
      this.from = couche(this.el, dossier + "vor_from.svg");
      this.to = couche(this.el, dossier + "vor_to.svg");
      couche(this.el, dossier + "vor_case.svg");
      this.bouton = couche(this.el, dossier + "vor_button.svg", "bouton");
      this.cible = document.createElement("div");
      this.cible.className = "cible-obs";
      this.cible.title = "Glisser vers le haut ou le bas pour régler l'OBS";
      this.el.appendChild(this.cible);
      this.onObs = onObs;
      this.obs = 0;
      this._brancherBouton();
      this.el.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.onObs(Math.round(this.obs) + (e.deltaY < 0 ? 1 : -1));
      }, { passive: false });
    }

    _brancherBouton() {
      const b = this.cible;
      let debut = null;
      b.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        debut = { y: e.clientY, obs: this.obs, echelle: this.el.getBoundingClientRect().width / TAILLE };
        b.style.cursor = "grabbing";
      });
      b.addEventListener("pointermove", (e) => {
        if (debut === null) return;
        this.onObs(debut.obs + (debut.y - e.clientY) / debut.echelle);
      });
      const fin = () => { debut = null; b.style.cursor = "grab"; };
      b.addEventListener("pointerup", fin);
      b.addEventListener("pointercancel", fin);
      b.addEventListener("lostpointercapture", fin);
    }

    maj({ obsDeg, indication }) {
      this.obs = obsDeg;
      tourne(this.face, -obsDeg);
      tourne(this.bouton, obsDeg * 2, BOUTON.x, BOUTON.y);
      if (!indication.flag) this.aiguille.style.transform = `translateX(${indication.deviationDeg * PX_PAR_DEG}px)`;
      this.flag.style.visibility = indication.flag ? "visible" : "hidden";
      this.from.style.visibility = indication.versus === "FROM" ? "visible" : "hidden";
      this.to.style.visibility = indication.versus === "TO" ? "visible" : "hidden";
    }
  }

  // ---- Conservateur de cap ----
  class InstrumentHi {
    constructor(conteneur, { dossier = "img/hi/", boutonSrc, onCalage } = {}) {
      this.el = conteneur;
      this.el.classList.add("instrument");
      this.face = couche(this.el, dossier + "hi_face.svg");
      couche(this.el, dossier + "hi_case.svg");
      if (onCalage) {
        this.bouton = couche(this.el, boutonSrc, "bouton");
        this.cible = document.createElement("button");
        this.cible.type = "button";
        this.cible.className = "cible-calage";
        this.el.appendChild(this.cible);
        this.cap = 0;
        let debut = null;
        this.cible.addEventListener("pointerdown", (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          this.cible.setPointerCapture(e.pointerId);
          debut = { y: e.clientY, cap: this.cap, echelle: this.el.getBoundingClientRect().width / TAILLE };
        });
        this.cible.addEventListener("pointermove", (e) => {
          if (debut) onCalage(debut.cap + (debut.y - e.clientY) / debut.echelle);
        });
        const fin = () => { debut = null; };
        this.cible.addEventListener("pointerup", fin);
        this.cible.addEventListener("pointercancel", fin);
        this.cible.addEventListener("lostpointercapture", fin);
        this.cible.addEventListener("keydown", (e) => {
          if (!["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].includes(e.key)) return;
          e.preventDefault();
          onCalage(Math.round(this.cap) + (["ArrowUp", "ArrowRight"].includes(e.key) ? 1 : -1));
        });
        this.el.addEventListener("wheel", (e) => {
          e.preventDefault();
          onCalage(Math.round(this.cap) + (e.deltaY < 0 ? 1 : -1));
        }, { passive: false });
      }
    }
    maj({ capDeg }) {
      this.cap = capDeg;
      tourne(this.face, -capDeg);
      if (this.bouton) tourne(this.bouton, capDeg * 2, BOUTON.x, BOUTON.y);
    }
  }

  // ---- Altimètre : aiguille longue = 1000 ft/tour, courte = 10 000 ft/tour ----
  // Disque du calage gradué à partir de 925 hPa, 2° par hPa.
  const QNH_MIN = 930, QNH_MAX = 1095, PX_PAR_HPA = 4;
  const TOUCHES = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };

  class InstrumentAlt {
    // onQnh : active le bouton de calage ; appelé avec la valeur demandée (hPa entiers).
    constructor(conteneur, { dossier = "img/alt/", onQnh, libelle = "QNH" } = {}) {
      this.el = conteneur;
      this.el.classList.add("instrument");
      this.disque = couche(this.el, dossier + "alt_face_hpa_1.svg");
      couche(this.el, dossier + "alt_face_2.svg");
      this.courte = couche(this.el, dossier + "alt_hand_1.svg");
      this.longue = couche(this.el, dossier + "alt_hand_2.svg");
      couche(this.el, dossier + "alt_case.svg");
      this._calage(1013);
      if (onQnh) this._brancherCalage(dossier, onQnh, libelle);
    }

    _calage(qnh) {
      this.qnh = qnh;
      tourne(this.disque, -(qnh - 925) * 2);
      if (this.bouton) {
        tourne(this.bouton, qnh * 12, BOUTON.x, BOUTON.y);
        this.cible.setAttribute("aria-valuenow", String(Math.round(qnh)));
      }
    }

    _brancherCalage(dossier, onQnh, libelle) {
      const demander = (v) => onQnh(Math.max(QNH_MIN, Math.min(QNH_MAX, Math.round(v))));
      this.bouton = couche(this.el, dossier + "alt_button.svg", "bouton");
      const cible = this.cible = document.createElement("button");
      cible.type = "button";
      cible.className = "cible-calage";
      cible.setAttribute("role", "spinbutton");
      cible.setAttribute("aria-valuemin", String(QNH_MIN));
      cible.setAttribute("aria-valuemax", String(QNH_MAX));
      cible.setAttribute("aria-label", libelle);
      cible.title = libelle;
      this.el.appendChild(cible);
      let debut = null;
      cible.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        cible.setPointerCapture(e.pointerId);
        debut = { y: e.clientY, qnh: this.qnh, echelle: this.el.getBoundingClientRect().width / TAILLE };
      });
      cible.addEventListener("pointermove", (e) => {
        if (debut) demander(debut.qnh + (debut.y - e.clientY) / debut.echelle / PX_PAR_HPA);
      });
      const fin = () => { debut = null; };
      cible.addEventListener("pointerup", fin);
      cible.addEventListener("pointercancel", fin);
      cible.addEventListener("lostpointercapture", fin);
      cible.addEventListener("keydown", (e) => {
        if (!TOUCHES[e.key]) return;
        e.preventDefault();
        demander(this.qnh + TOUCHES[e.key]);
      });
      this.el.addEventListener("wheel", (e) => {
        e.preventDefault();
        demander(this.qnh + (e.deltaY < 0 ? 1 : -1));
      }, { passive: false });
      this._calage(this.qnh);
    }

    maj({ altitudeFt, qnh = this.qnh }) {
      this._calage(qnh);
      tourne(this.longue, (altitudeFt / 1000) * 360);
      tourne(this.courte, (altitudeFt / 10000) * 360);
    }
  }

  class InstrumentIls {
    constructor(conteneur) {
      this.el = conteneur;
      this.el.classList.add("instrument");
      couche(this.el, "img/ils/ils_face.svg");
      couche(this.el, "img/ils/ils_case_fixed.svg");
      this.nav = couche(this.el, "img/ils/ils_hand_nav.svg");
      this.gs = couche(this.el, "img/ils/ils_hand_gs.svg");
      this.flagNav = couche(this.el, "img/ils/ils_flag_nav.svg");
      this.flagGs = couche(this.el, "img/ils/ils_flag_gs.svg");
      couche(this.el, "img/ils/ils_case.svg");
    }
    maj({ disponible, localizerDeg, glideDeg }) {
      const limite = (valeur) => Math.max(-1, Math.min(1, valeur));
      // L'aiguille indique la direction de correction, opposée à l'erreur.
      this.nav.style.transform = `translateX(${disponible ? limite(-localizerDeg / 2.5) * 20 : 0}%)`;
      this.gs.style.transform = `translateY(${disponible ? limite(glideDeg / 0.7) * 20 : 0}%)`;
      this.nav.style.visibility = this.gs.style.visibility = "visible";
      this.flagNav.style.visibility = this.flagGs.style.visibility = disponible ? "hidden" : "visible";
    }
  }

  class InstrumentVsi {
    constructor(conteneur) {
      conteneur.classList.add("instrument");
      couche(conteneur, "img/vsi/vsi_face.svg");
      this.aiguille = couche(conteneur, "img/vsi/vsi_hand.svg");
      couche(conteneur, "img/vsi/vsi_case.svg");
    }
    maj({ tauxFtMin }) {
      tourne(this.aiguille, Math.max(-2000, Math.min(2000, tauxFtMin)) * 0.086);
    }
  }

  class InstrumentAsi {
    constructor(conteneur) {
      conteneur.classList.add("instrument");
      couche(conteneur, "img/asi/asi_face.svg");
      this.aiguille = couche(conteneur, "img/asi/asi_hand.svg");
      couche(conteneur, "img/asi/asi_case.svg");
    }
    maj({ vitesseKt }) {
      const v = Math.max(0, Math.min(235, vitesseKt));
      const angle = v < 40 ? 0.9 * v : v < 70 ? 36 + 1.8 * (v - 40)
        : v < 130 ? 90 + 2 * (v - 70) : v < 160 ? 210 + 1.8 * (v - 130)
          : 264 + 1.2 * (v - 160);
      tourne(this.aiguille, angle);
    }
  }

  class InstrumentAdf {
    constructor(conteneur, { onRose }) {
      this.el = conteneur;
      this.el.classList.add("instrument", "instrument-adf");
      this.rose = couche(this.el, "img/adf/adf_face.svg");
      couche(this.el, "img/adf/adf_fond.svg");
      this.aiguille = couche(this.el, "img/adf/adf_arrow.svg");
      couche(this.el, "img/adf/adf_case.svg");
      this.bouton = couche(this.el, "img/adf/adf_button.svg", "bouton");
      this.cible = document.createElement("div");
      this.cible.className = "cible-adf";
      this.cible.title = "Glisser verticalement pour régler la rose";
      this.el.appendChild(this.cible);
      this.onRose = onRose;
      this.valeurRose = 0;
      let debut = null;
      this.cible.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        this.cible.setPointerCapture(e.pointerId);
        debut = { y: e.clientY, rose: this.valeurRose, echelle: this.el.getBoundingClientRect().width / TAILLE };
      });
      this.cible.addEventListener("pointermove", (e) => {
        if (debut) this.onRose(debut.rose + (debut.y - e.clientY) / debut.echelle);
      });
      const fin = () => { debut = null; };
      this.cible.addEventListener("pointerup", fin);
      this.cible.addEventListener("pointercancel", fin);
      this.cible.addEventListener("lostpointercapture", fin);
      this.el.addEventListener("wheel", (e) => {
        if (this.mode !== "mobile") return;
        e.preventDefault();
        this.onRose(Math.round(this.valeurRose) + (e.deltaY < 0 ? 1 : -1));
      }, { passive: false });
    }
    maj({ mode, roseDeg, capDeg, gisementDeg }) {
      this.mode = mode;
      this.valeurRose = roseDeg;
      tourne(this.rose, -(mode === "rmi" ? capDeg : mode === "mobile" ? roseDeg : 0));
      tourne(this.aiguille, gisementDeg ?? 0);
      tourne(this.bouton, roseDeg * 2, BOUTON.x, BOUTON.y);
      this.aiguille.style.visibility = gisementDeg === null ? "hidden" : "visible";
      this.bouton.style.visibility = this.cible.style.visibility = mode === "mobile" ? "visible" : "hidden";
    }
  }

  root.Instruments = { InstrumentVor, InstrumentHi, InstrumentAlt, InstrumentAdf, InstrumentIls, InstrumentVsi, InstrumentAsi };
})(window);
