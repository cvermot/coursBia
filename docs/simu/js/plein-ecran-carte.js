// Carte en plein écran : les commandes et les instruments de la page y sont déplacés (pas dupliqués).
(function (root) {
  class PleinEcranCarte {
    // elements : identifiants des commandes flottantes ; instruments : identifiant du bloc placé dans le tiroir.
    constructor({ map, t, elements = [], instruments }) {
      const $ = (id) => document.getElementById(id);
      this.map = map;
      this.t = t;
      this.actif = false;
      this.zone = $("bloc-carte");
      this.flottant = $("commandes-flottantes");
      this.tiroir = $("tiroir");
      this.contenu = $("tiroir-contenu");
      this.onglet = $("onglet-instruments");
      this.elements = elements.map($);
      this.instruments = $(instruments);

      const controle = L.control({ position: "topleft" });
      controle.onAdd = () => {
        const boite = L.DomUtil.create("div", "leaflet-bar");
        this.bouton = L.DomUtil.create("button", "bouton-plein-ecran", boite);
        this.bouton.type = "button";
        L.DomEvent.disableClickPropagation(boite);
        L.DomEvent.on(this.bouton, "click", () => this.basculer());
        return boite;
      };
      controle.addTo(map);
      this.traduire();

      // La taille finale n'est pas connue au clic (transition vers le plein écran) : on suit la carte.
      new ResizeObserver(() => {
        if (map.getContainer().clientHeight) map.invalidateSize();
      }).observe(map.getContainer());

      this.onglet.addEventListener("click", () => this.deployer(this.contenu.hidden));
      document.addEventListener("fullscreenchange", () => {
        if (!document.fullscreenElement && this.actif) this.quitter();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this.actif) this.quitter();
      });
    }

    traduire() {
      const texte = this.t(this.actif ? "exitFullscreen" : "enterFullscreen");
      this.bouton.textContent = this.actif ? "✕" : "⛶";
      this.bouton.title = texte;
      this.bouton.setAttribute("aria-label", texte);
    }

    deployer(ouvert) {
      this.contenu.hidden = !ouvert;
      this.onglet.setAttribute("aria-expanded", String(ouvert));
    }

    basculer() {
      if (this.actif) this.quitter();
      else this.entrer();
    }

    entrer() {
      this.actif = true;
      // Mémorise la place d'origine de chaque bloc pour l'y remettre.
      this.places = [...this.elements, this.instruments].map((element) => {
        const repere = document.createComment("");
        element.before(repere);
        return [element, repere];
      });
      this.flottant.append(...this.elements);
      this.contenu.append(this.instruments);
      this.flottant.hidden = this.tiroir.hidden = false;
      this.deployer(false);
      this.zone.classList.add("plein-ecran");
      // Sans l'API (iPhone), la zone occupe simplement toute la fenêtre.
      this.zone.requestFullscreen?.().catch(() => {});
      this.traduire();
    }

    quitter() {
      this.actif = false;
      this.places.forEach(([element, repere]) => repere.replaceWith(element));
      this.flottant.hidden = this.tiroir.hidden = true;
      this.zone.classList.remove("plein-ecran");
      if (document.fullscreenElement) document.exitFullscreen();
      this.traduire();
    }
  }

  root.PleinEcranCarte = PleinEcranCarte;
})(window);
