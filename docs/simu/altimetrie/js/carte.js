// Carte Leaflet : isobares, centre de la dépression, point de mesure, avion et route.
(function (root) {
  const A = root.AltModele;
  const PAS = 5; // hPa entre isobares

  class Carte {
    constructor(id, { t, onPoint, onAvion, onBout }) {
      this.t = t;
      this.temps = 0;
      this.map = L.map(id, { minZoom: 4, maxZoom: 10, zoomSnap: 0.25, maxBounds: [[30, -25], [62, 30]] });
      root.FondCarte.ajouter(this.map);
      this.map.createPane("isobares").style.zIndex = 350;
      this.rendu = L.canvas({ pane: "isobares", padding: 0.2 });
      this.isobares = L.layerGroup().addTo(this.map);
      const e = root.AltMnt.EMPRISE;
      this.emprise = L.rectangle([[e.sud, e.ouest], [e.nord, e.est]], {
        color: "#b1b1b1", weight: 2, fill: false, interactive: false,
      });

      const icone = (classe, html, taille, ancre) =>
        L.divIcon({ className: classe, iconSize: taille, iconAnchor: ancre, html });
      this.point = L.marker([46, 2], { draggable: true, autoPan: true, icon: icone("marqueur-point", "<span></span>", [26, 26]) });
      this.route = L.polyline([[46, 2], [46, 2]], { color: "#7a1fa2", weight: 3 });
      this.bout = L.marker([46, 2], { draggable: true, autoPan: true, icon: icone("marqueur-bout", "<span></span>", [22, 22]) });
      this.avion = L.marker([46, 2], {
        draggable: true, autoPan: true, zIndexOffset: 1000,
        icon: icone("marqueur-avion", '<img src="../../radionav/img/silhouetteAvion.svg" alt="">', [80, 66], [40, 33]),
      });
      this.point.on("drag", () => onPoint(this.lire(this.point)));
      this.point.on("dragend", () => onPoint(this.lire(this.point), true));
      [this.avion, this.bout].forEach((marqueur) => {
        marqueur.on("dragstart", () => this.emprise.addTo(this.map));
        marqueur.on("dragend", () => this.emprise.remove());
      });
      this.avion.on("dragend", () => onAvion(this.lire(this.avion)));
      this.avion.on("drag", () => this.route.setLatLngs([this.avion.getLatLng(), this.bout.getLatLng()]));
      this.bout.on("drag", () => this.route.setLatLngs([this.avion.getLatLng(), this.bout.getLatLng()]));
      this.bout.on("dragend", () => onBout(this.lire(this.bout)));
      this.map.on("moveend zoomend", () => this.tracer(this.temps));
      this.map.fitBounds(root.FondCarte.FRANCE);
    }

    lire(marqueur) {
      const p = marqueur.getLatLng();
      return { lat: p.lat, lon: p.lng };
    }

    mode(vol) {
      const montrer = (couche, oui) => (oui ? couche.addTo(this.map) : couche.remove());
      montrer(this.point, !vol);
      [this.route, this.bout, this.avion].forEach((c) => montrer(c, vol));
      this.emprise.remove();
      document.getElementById("bloc-carte").classList.toggle("mode-vol", vol);
      this.traduire();
    }

    traduire() {
      [[this.point, "point"], [this.avion, "aircraft"], [this.bout, "vectorEnd"]].forEach(([m, cle]) => {
        const el = m.getElement();
        if (el) el.title = this.t(cle);
      });
    }

    placerPoint({ lat, lon }) { this.point.setLatLng([lat, lon]); }

    placerAvion({ lat, lon }, bout, cap) {
      this.avion.setLatLng([lat, lon]);
      this.bout.setLatLng([bout.lat, bout.lon]);
      this.route.setLatLngs([[lat, lon], [bout.lat, bout.lon]]);
      const img = this.avion.getElement()?.querySelector("img");
      if (img) img.style.transform = `rotate(${cap}deg)`;
    }

    vue(nom) {
      if (nom === "france") this.map.fitBounds(root.FondCarte.FRANCE);
      else this.map.setView(this.avion.getLatLng(), Math.max(this.map.getZoom(), 7));
    }

    tracer(temps) {
      this.temps = temps;
      this.isobares.clearLayers();
      const b = this.map.getBounds().pad(0.15);
      const zone = { sud: b.getSouth(), nord: b.getNorth(), ouest: b.getWest(), est: b.getEast() };
      const pression = (lat, lon) => A.qnh(lat, lon, temps);
      const trait = (segments, options) =>
        L.polyline(segments, { renderer: this.rendu, interactive: false, noClip: true, ...options }).addTo(this.isobares);
      const etiquette = (position, html, classe) => L.marker(position, {
        icon: L.divIcon({ className: classe, iconSize: [0, 0], html: `<span>${html}</span>` }),
        interactive: false, keyboard: false, zIndexOffset: -1000,
      }).addTo(this.isobares);

      const interieur = this.map.getBounds().pad(-0.05);
      const poses = [];
      Object.entries(root.Geo.isolignes(pression, zone, PAS, 110, 90, false)).forEach(([niveau, segments]) => {
        trait(segments, { color: "#234a78", weight: Number(niveau) % 20 === 0 ? 2.6 : 1.4 });
        const places = [];
        segments.forEach(([a, c]) => {
          const milieu = L.latLng((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
          if (!interieur.contains(milieu)) return;
          const p = this.map.latLngToContainerPoint(milieu);
          if (places.some((q) => p.distanceTo(q) < 320) || poses.some((q) => p.distanceTo(q) < 34)) return;
          places.push(p);
          poses.push(p);
          etiquette(milieu, niveau, "etiquette-isobare");
        });
      });
      const standard = root.Geo.isolignes((lat, lon) => pression(lat, lon) - A.STANDARD, zone, 1000, 110, 90, false)[0];
      if (standard) trait(root.Geo.joindreSegments(standard), { color: "#d96b00", weight: 2.5, dashArray: "8 5" });

      A.extremaMeteo(temps).forEach((c) => {
        etiquette([c.lat, c.lon], `${this.t(c.type)}<small>${Math.round(c.pression)}</small>`,
          `centre-depression${c.type === "high" ? " centre-anticyclone" : ""}`);
      });
    }
  }

  root.CarteAltimetrie = Carte;
})(window);
