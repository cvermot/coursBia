// Lecture partielle des MNT au format COG (cloud optimized GeoTIFF) : seules les tuiles utiles sont chargées.
(function (root) {
  const BASE = "https://cvermot.github.io/bia/static/";
  const OUEST = -5.150833366666632, EST = 9.56, SUD = 41.3166667, NORD = 51.0891667;
  const LIMITE = 46.20333336666667; // séparation entre les fichiers nord et sud
  const RESOLUTION = 1 / 1200; // degrés par pixel au niveau le plus fin
  const PAQUET = 24; // échantillons lus par rectangle
  const dansEmprise = ({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon) &&
    lat >= SUD && lat < NORD && lon >= OUEST && lon < EST;

  class Mnt {
    constructor({ base = BASE, geotiff = root.GeoTIFF } = {}) {
      this.base = base;
      this.geotiff = geotiff;
      this.fichiers = {};
    }

    // Images (pleine résolution puis aperçus) d'un des deux fichiers, ouvertes à la demande.
    ouvrir(nom) {
      if (!this.fichiers[nom]) {
        this.fichiers[nom] = (async () => {
          const tiff = await this.geotiff.fromUrl(`${this.base}france_${nom}_cog.tif`, { allowFullFile: false, cacheSize: 300 });
          const nombre = await tiff.getImageCount();
          const images = await Promise.all(Array.from({ length: nombre }, (_, i) => tiff.getImage(i)));
          return { images, nord: nom === "nord" ? NORD : LIMITE };
        })();
        // Une erreur réseau ne doit pas rester en cache.
        this.fichiers[nom].catch(() => { delete this.fichiers[nom]; });
      }
      return this.fichiers[nom];
    }

    // Altitudes (m) des points [{lat, lon}] ; null hors de l'emprise.
    // pasM : espacement des points, pour choisir l'aperçu de résolution adaptée.
    async altitudes(points, pasM = 0) {
      const resultat = points.map(() => null);
      const paquets = [];
      let courant = null;
      points.forEach(({ lat, lon }, i) => {
        if (!dansEmprise({ lat, lon })) { courant = null; return; }
        const nom = lat >= LIMITE ? "nord" : "sud";
        if (!courant || courant.nom !== nom || courant.indices.length >= PAQUET) paquets.push((courant = { nom, indices: [] }));
        courant.indices.push(i);
      });

      await Promise.all(paquets.map(async ({ nom, indices }) => {
        const { images, nord } = await this.ouvrir(nom);
        const largeur = images[0].getWidth(), hauteur = images[0].getHeight();
        let niveau = 0;
        while (niveau + 1 < images.length && (largeur / images[niveau + 1].getWidth()) * RESOLUTION * 111200 <= pasM) niveau++;
        const image = images[niveau];
        const w = image.getWidth(), h = image.getHeight();
        const pixels = indices.map((i) => {
          const x = (points[i].lon - OUEST) / RESOLUTION / largeur, y = (nord - points[i].lat) / RESOLUTION / hauteur;
          return [Math.max(0, Math.min(w - 1, Math.floor(x * w))), Math.max(0, Math.min(h - 1, Math.floor(y * h)))];
        });
        const xs = pixels.map((p) => p[0]), ys = pixels.map((p) => p[1]);
        const fenetre = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1];
        const [donnees] = await image.readRasters({ window: fenetre });
        const l = fenetre[2] - fenetre[0];
        indices.forEach((i, k) => {
          const v = donnees[(pixels[k][1] - fenetre[1]) * l + pixels[k][0] - fenetre[0]];
          resultat[i] = v === -9999 ? 0 : v;
        });
      }));
      return resultat;
    }
  }

  const api = { Mnt, LIMITE, dansEmprise, EMPRISE: { ouest: OUEST, est: EST, sud: SUD, nord: NORD } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AltMnt = api;
})(typeof window !== "undefined" ? window : globalThis);
