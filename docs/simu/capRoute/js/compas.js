// Compas magnétique : boîtier SVG adapté du cours, avec une rose cylindrique animée.
(function (root) {
  const NS = "http://www.w3.org/2000/svg";
  const CX = 97.3;
  const RAYON = 100; // 30° de part et d'autre de la ligne de foi ≈ 50 px
  const LIBELLES = { 0: "N", 90: "E", 180: "S", 270: "W" };

  function elem(nom, attributs, parent) {
    const el = document.createElementNS(NS, nom);
    Object.entries(attributs).forEach(([k, v]) => el.setAttribute(k, v));
    if (parent) parent.appendChild(el);
    return el;
  }

  class Compas {
    constructor(conteneur) {
      this.cap = 0;
      fetch("img/compas.svg")
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then((texte) => {
          const svg = document.importNode(new DOMParser().parseFromString(texte, "image/svg+xml").documentElement, true);
          svg.setAttribute("width", "100%");
          svg.setAttribute("height", "100%");
          conteneur.appendChild(svg);
          const rose = svg.querySelector("#rose");
          const clip = elem("clipPath", { id: "fenetre-compas" }, rose);
          elem("rect", { x: 36, y: 56, width: 124, height: 91, rx: 14 }, clip);
          this.bande = elem("g", { "clip-path": "url(#fenetre-compas)" }, rose);
          elem("rect", { x: CX - 0.9, y: 56, width: 1.8, height: 91, fill: "#ffb000" }, svg); // ligne de foi, au premier plan
          this.dessiner();
        })
        .catch((e) => console.error("compas.svg", e));
    }

    maj({ capDeg }) {
      this.cap = capDeg;
      this.dessiner();
    }

    // Comme sur un vrai compas, les caps supérieurs apparaissent à gauche de la ligne de foi.
    dessiner() {
      if (!this.bande) return;
      this.bande.replaceChildren();
      for (let valeur = 0; valeur < 360; valeur += 5) {
        const ecart = root.CapRouteModel.norm180(valeur - this.cap);
        if (Math.abs(ecart) > 55) continue;
        const angle = (ecart * Math.PI) / 180;
        const g = elem("g", {
          transform: `translate(${CX - RAYON * Math.sin(angle)} 0) scale(${Math.cos(angle)} 1)`,
          opacity: 0.35 + 0.65 * Math.cos(angle) ** 2,
        }, this.bande);
        const grand = valeur % 10 === 0;
        elem("rect", { x: -1.2, y: 115, width: 2.4, height: grand ? 14 : 8, fill: "#fff" }, g);
        if (valeur % 30 === 0) {
          const texte = elem("text", {
            y: 109, fill: "#fff", "text-anchor": "middle",
            "font-family": "Arial Narrow, Arial, sans-serif", "font-size": 23, "font-weight": "bold",
          }, g);
          texte.textContent = LIBELLES[valeur] || String(valeur / 10);
        }
      }
    }
  }

  root.Compas = Compas;
})(window);
