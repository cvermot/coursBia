// Fonds de carte vectoriels PMTiles communs aux simulateurs : monde et France détaillée.
(function (root) {
  const TUILES = "https://cvermot.github.io/bia/static/";
  const FRANCE = [[41.31667, -5.15111], [51.08917, 9.56]];

  function ajouter(map) {
    const monde = protomapsL.leafletLayer({ url: TUILES + "world.pmtiles", flavor: "light", lang: "fr", maxDataZoom: 6, noWrap: true });
    const france = protomapsL.leafletLayer({ url: TUILES + "france.pmtiles", flavor: "light", lang: "fr", maxDataZoom: 9, bounds: FRANCE, minZoom: 6 });
    france.backgroundColor = undefined; // laisse voir le fond mondial hors de l'emprise
    monde.addTo(map);
    france.addTo(map);
  }

  root.FondCarte = { ajouter, TUILES, FRANCE };
})(window);
