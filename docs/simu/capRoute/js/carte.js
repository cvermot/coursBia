// Carte Leaflet : fonds PMTiles, isogones, avion et vecteurs.
(function (root) {
  const M = root.CapRouteModel;
  const TUILES = "https://cvermot.github.io/bia/static/";
  const FRANCE = [[41.31667, -5.15111], [51.08917, 9.56]];
  const COULEURS = { est: "#e60000", ouest: "#0066e6", zero: "#33cc00" };
  const NS = "http://www.w3.org/2000/svg";

  class Carte {
    constructor(id, { onDeplacement, t }) {
      this.t = t;
      this.declinaison = null;
      this.isogonesVisibles = true;
      this.vecteurs = null;

      this.map = L.map(id, { minZoom: 1, zoomSnap: 0.5, maxZoom: 11, maxBounds: [[-85.06, -180], [85.06, 180]], maxBoundsViscosity: 1 });
      const monde = protomapsL.leafletLayer({ url: TUILES + "world.pmtiles", flavor: "light", lang: "fr", maxDataZoom: 6, noWrap: true });
      const france = protomapsL.leafletLayer({ url: TUILES + "france.pmtiles", flavor: "light", lang: "fr", maxDataZoom: 9, bounds: FRANCE, minZoom: 6 });
      france.backgroundColor = undefined; // laisse voir le fond mondial hors de l'emprise
      monde.addTo(this.map);
      france.addTo(this.map);

      this.map.createPane("isogones").style.zIndex = 350;
      this.rendu = L.canvas({ pane: "isogones", padding: 0.3 });
      this.calque = L.layerGroup().addTo(this.map);
      this.trace = L.polyline([], { color: "#7a1fa2", weight: 2, dashArray: "6 4", interactive: false }).addTo(this.map);

      const icone = L.divIcon({ className: "marqueur-avion", iconSize: [72, 60], html: '<img src="img/vueDessusAvion.svg" alt="">' });
      this.avion = L.marker([44.83, -0.7], { icon: icone, draggable: true, autoPan: true, zIndexOffset: 1000 }).addTo(this.map);
      this.calqueVecteurs = L.marker([44.83, -0.7], {
        icon: L.divIcon({ className: "marqueur-vecteurs", iconSize: [0, 0] }), interactive: false, keyboard: false,
      }).addTo(this.map);
      this.avion.on("drag", () => this.calqueVecteurs.setLatLng(this.avion.getLatLng()));
      this.avion.on("dragend", () => onDeplacement(this.avion.getLatLng().wrap()));

      this.map.on("moveend", () => this.tracerIsogones());
      this.map.setView([46.5, 2], 5);
    }

    position() { const p = this.avion.getLatLng(); return { lat: p.lat, lon: p.lng }; }

    placer({ lat, lon }) {
      this.avion.setLatLng([lat, lon]);
      this.calqueVecteurs.setLatLng([lat, lon]);
    }

    suivre() {
      if (!this.map.getBounds().pad(-0.2).contains(this.avion.getLatLng())) this.map.panTo(this.avion.getLatLng(), { animate: false });
    }

    vue(nom) {
      if (nom === "monde") this.map.setView([25, 0], Math.max(1, Math.floor(2 * Math.log2(this.map.getSize().x / 256)) / 2));
      else if (nom === "france") this.map.fitBounds(FRANCE);
      else this.map.setView(this.avion.getLatLng(), Math.max(this.map.getZoom(), 7));
    }

    majDeclinaison(fonction, visibles = this.isogonesVisibles) {
      this.declinaison = fonction;
      this.isogonesVisibles = visibles;
      this.tracerIsogones();
    }

    intervalle() {
      const z = this.map.getZoom();
      return z < 5 ? 2 : z < 7 ? 1 : z < 9 ? 0.5 : 0.2;
    }

    tracerIsogones() {
      this.calque.clearLayers();
      if (!this.declinaison || !this.isogonesVisibles) return;
      const pas = this.intervalle();
      const b = this.map.getBounds().pad(0.3);
      const zone = {
        sud: Math.max(-85, b.getSouth()), nord: Math.min(85, b.getNorth()),
        ouest: Math.max(-180, b.getWest()), est: Math.min(180, b.getEast()),
      };
      const lignes = M.isolignes(this.declinaison, zone, pas);
      const principal = pas >= 2 ? 10 : pas >= 1 ? 5 : 1;
      const groupes = {};
      const vue = this.map.getBounds().pad(-0.03);
      const etiquettes = [];
      Object.entries(lignes).forEach(([cle, segments]) => {
        const niveau = Number(cle);
        const couleur = niveau === 0 ? "zero" : niveau > 0 ? "est" : "ouest";
        const fort = niveau === 0 || Math.abs(niveau / principal - Math.round(niveau / principal)) < 1e-6;
        (groupes[`${couleur}:${fort}`] ||= []).push(...segments);
        if ((!fort && pas >= 2) || Math.abs(niveau) > 90) return;
        const places = [];
        segments.forEach(([a, c]) => {
          const milieu = L.latLng((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
          if (!vue.contains(milieu)) return;
          const p = this.map.latLngToContainerPoint(milieu);
          if (places.some((q) => p.distanceTo(q) < 260) || etiquettes.some((q) => p.distanceTo(q) < 28)) return;
          places.push(p);
          etiquettes.push(p);
          L.marker(milieu, {
            icon: L.divIcon({ className: "etiquette-isogone", iconSize: [0, 0], html: `<span>${niveau}°</span>` }),
            interactive: false, keyboard: false, zIndexOffset: -1000,
          }).addTo(this.calque);
        });
      });
      Object.entries(groupes).forEach(([cle, segments]) => {
        const [couleur, fort] = cle.split(":");
        L.polyline(segments, {
          renderer: this.rendu, color: COULEURS[couleur], interactive: false, noClip: true,
          weight: couleur === "zero" ? 3.5 : fort === "true" ? 2.2 : 0.9,
        }).addTo(this.calque);
      });
    }

    // vecteurs : [{ angle, longueur, x, y, classe, texte }] en pixels depuis l'avion.
    majAvion(cv, vecteurs) {
      const img = this.avion.getElement()?.querySelector("img");
      if (img) img.style.transform = `rotate(${cv}deg)`;
      const conteneur = this.calqueVecteurs.getElement();
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "vecteurs");
      svg.setAttribute("viewBox", "-220 -220 440 440");
      vecteurs.forEach(({ angle, longueur, x = 0, y = 0, classe, texte, milieu }) => {
        const a = (angle * Math.PI) / 180;
        const dx = Math.sin(a), dy = -Math.cos(a);
        const x2 = x + longueur * dx, y2 = y + longueur * dy;
        const g = document.createElementNS(NS, "g");
        g.setAttribute("class", `vecteur ${classe}`);
        const ligne = document.createElementNS(NS, "line");
        Object.entries({ x1: x, y1: y, x2, y2 }).forEach(([k, v]) => ligne.setAttribute(k, v));
        g.appendChild(ligne);
        if (longueur > 8) {
          const pointe = document.createElementNS(NS, "path");
          pointe.setAttribute("d", `M${x2} ${y2}l${-11 * dx - 5 * dy} ${-11 * dy + 5 * dx}l${10 * dy} ${-10 * dx}z`);
          g.appendChild(pointe);
        }
        if (texte) {
          const label = document.createElementNS(NS, "text");
          // « milieu » : étiquette à côté du segment (le vent, dont la pointe rejoint celle de la route).
          label.setAttribute("x", milieu ? (x + x2) / 2 - 8 * dy : x2 + 12 * dx);
          label.setAttribute("y", milieu ? (y + y2) / 2 + 8 * dx + 4 : y2 + 12 * dy + 4);
          const cote = milieu ? -dy : dx;
          label.setAttribute("text-anchor", cote > 0.3 ? "start" : cote < -0.3 ? "end" : "middle");
          label.textContent = texte;
          g.appendChild(label);
        }
        svg.appendChild(g);
      });
      conteneur.replaceChildren(svg);
    }
  }

  root.CarteCapRoute = Carte;
})(window);
