# Simulation d'altimétrie — spécifications

Outil BIA illustrant les calages QFE, QNH et standard (1013,25 hPa), et la variation du QNH dans l'espace et le temps.

## Planches

| Planche | Contenu | Manipulations |
| --- | --- | --- |
| 1 · Calages | Coupe verticale, 3 avions à la même altitude réelle, altimètres calés QFE, QNH et 1013 | Boutons des altimètres, QNH du jour (recalage automatique QFE et QNH), altitude réelle |
| 2 · Carte | Isobares d'une tempête traversant la France, altimètre posé au sol, courbe du QNH au point de mesure | Déplacement du point, défilement du temps, calage |
| 3 · Vol | Carte, route (vecteur) et coupe le long de la route : relief, surfaces isobares, sol + 3000 ft | Positions indépendantes de l'avion et de l'arrivée dans l'emprise du MNT, route, vitesse, altitude, calage, vol accéléré, météo figée en option |

## Modèle

- `indication = altitude réelle + (calage − QNH local) × 28 ft/hPa` ; le calage 1013 vaut 1013,25 hPa.
- QFE = QNH − altitude du terrain / 28.
- Les boutons des altimètres sont réglables de 930 à 1095 hPa. Sur la planche 1, l'altitude peut descendre jusqu'au niveau de l'aérodrome ; l'arrondi du QFE au hPa peut laisser une faible indication résiduelle au sol.
- QNH(position, t) = 1022 hPa + deux anticyclones mobiles − une dépression secondaire mobile − une dépression gaussienne mobile (creux maximal 46 hPa à t = 0, rayon 330 km), t de −36 à +36 h. Les lettres A et D indiquent les extrema du champ résultant, lorsqu'ils existent. Ces champs sont fictifs.
- Le facteur d'accélération du vol est réglable à partir de 0,01, initialisé par `acceleration` dans le scénario. L'emprise du MNT apparaît lors du déplacement de l'avion ou du point d'arrivée.
- En vol, le pilote tient l'altitude indiquée : l'avion suit la surface isobare. Tourner le bouton ne déplace pas l'avion, la nouvelle indication devient la consigne.
- Alertes : collision avec le relief ; au-delà de 3000 ft ASFC caler 1013 ; en dessous, caler le QNH local (tolérance 28 ft).

### Limites

Gradient constant de 28 ft/hPa, sans correction de température. La règle des 3000 ft ASFC est une simplification : en France, l'altitude de transition est généralement de 5000 ft et les niveaux de vol VFR commencent au FL 35.

## Données

- Relief : `france_nord_cog.tif` et `france_sud_cog.tif` (GeoTIFF optimisés pour le cloud, séparés à 46,203333° N), lus à distance depuis `https://cvermot.github.io/bia/static/` par fenêtres avec geotiff.js. Seules les tuiles le long de la route sont chargées, à la résolution adaptée au pas d'échantillonnage.
- Fond de carte : PMTiles, comme la simulation « caps et routes ».

## Code

- `js/modele.js` (physique), `js/mnt.js` (relief), `js/coupe.js` (coupes SVG), `js/carte.js` (Leaflet et isobares), `js/main.js` (planches), `scenarios/scenarios.js`.
- Partagé avec les autres simulations : `../js/` (instruments, géodésie, fond de carte, plein écran, bibliothèques) et `../carte.css`.
- Tests : `node --test tests/altimetrie.test.js`.
