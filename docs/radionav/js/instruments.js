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
    el.style.transformOrigin = `${cx}px ${cy}px`;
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
    constructor(conteneur, { dossier = "img/hi/" } = {}) {
      this.el = conteneur;
      this.el.classList.add("instrument");
      this.face = couche(this.el, dossier + "hi_face.svg");
      couche(this.el, dossier + "hi_case.svg");
    }
    maj({ capDeg }) {
      tourne(this.face, -capDeg);
    }
  }

  // ---- Altimètre : aiguille longue = 1000 ft/tour, courte = 10 000 ft/tour ----
  class InstrumentAlt {
    constructor(conteneur, { dossier = "img/alt/" } = {}) {
      this.el = conteneur;
      this.el.classList.add("instrument");
      tourne(couche(this.el, dossier + "alt_face_hpa_1.svg"), -176);
      couche(this.el, dossier + "alt_face_2.svg");
      this.courte = couche(this.el, dossier + "alt_hand_1.svg");
      this.longue = couche(this.el, dossier + "alt_hand_2.svg");
      couche(this.el, dossier + "alt_case.svg");
    }
    maj({ altitudeFt }) {
      tourne(this.longue, (altitudeFt / 1000) * 360);
      tourne(this.courte, (altitudeFt / 10000) * 360);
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

  root.Instruments = { InstrumentVor, InstrumentHi, InstrumentAlt, InstrumentAdf };
})(window);
