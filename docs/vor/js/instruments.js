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

  // Angle (deg, horaire depuis le haut) du pointeur autour d'un centre
  const angleAutour = (e, c) => (Math.atan2(e.clientX - c.x, c.y - e.clientY) * 180) / Math.PI;

  // ---- VOR : l'OBS est piloté par la molette ou en tournant le bouton ----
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
      this.onObs = onObs;
      this.obs = 0;
      this._brancherBouton();
      this.el.addEventListener("wheel", (e) => {
        e.preventDefault();
        this.onObs(Math.round(this.obs) + (e.deltaY < 0 ? 1 : -1));
      }, { passive: false });
    }

    _brancherBouton() {
      const b = this.bouton;
      b.style.cursor = "grab";
      let dernier = null;
      const centre = () => {
        const r = this.el.getBoundingClientRect();
        const k = r.width / TAILLE;
        return { x: r.left + BOUTON.x * k, y: r.top + BOUTON.y * k };
      };
      b.addEventListener("pointerdown", (e) => {
        b.setPointerCapture(e.pointerId);
        dernier = angleAutour(e, centre());
        b.style.cursor = "grabbing";
      });
      b.addEventListener("pointermove", (e) => {
        if (dernier === null) return;
        const a = angleAutour(e, centre());
        let d = a - dernier;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        dernier = a;
        this.onObs(this.obs + d);
      });
      const fin = () => { dernier = null; b.style.cursor = "grab"; };
      b.addEventListener("pointerup", fin);
      b.addEventListener("pointercancel", fin);
    }

    maj({ obsDeg, indication }) {
      this.obs = obsDeg;
      tourne(this.face, -obsDeg);
      tourne(this.bouton, obsDeg * 2, BOUTON.x, BOUTON.y);
      this.aiguille.style.transform = `translateX(${indication.deviationDeg * PX_PAR_DEG}px)`;
      this.flag.style.visibility = indication.flag ? "visible" : "hidden";
      this.from.style.visibility = indication.versus === "FROM" ? "visible" : "hidden";
      this.to.style.visibility = indication.versus === "TO" ? "visible" : "hidden";
      this.aiguille.style.visibility = indication.flag ? "hidden" : "visible";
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

  root.Instruments = { InstrumentVor, InstrumentHi, InstrumentAlt };
})(window);
