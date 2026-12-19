# Simulateur de radionavigation

## Objectif et utilisation

Outil pédagogique BIA autonome, utilisable dans un navigateur standard, sans serveur applicatif. Il ne convient pas à la navigation réelle.

L'interface est disponible en français et en anglais ; le choix de langue n'est pas mémorisé et le français est rétabli au chargement. Les traductions sont regroupées dans `js/translations.js` et les scénarios peuvent définir leur nom anglais avec `nomEn`.

L'élève choisit un scénario, déplace l'avion sur la carte et règle son cap, son altitude et sa vitesse sol. L'altitude est limitée par `altitudeMaxFt` dans le scénario (30 000 ft dans les scénarios fournis). Le vol automatique progresse en temps réel, sans vent, jusqu'à la pause ou au bord de la carte. Le zoom, les déplacements de la vue et le masquage du fond n'affectent pas les positions. Un conservateur de cap et un altimètre avec QNH fixe à 1 013 hPa accompagnent les récepteurs ; leurs ensembles peuvent être réordonnés.

## Balises et instruments

La carte affiche les balises avec leur indicatif et un pictogramme selon leur type. Près d'un bord, le pictogramme est légèrement décalé si nécessaire pour rester visible ; les calculs et les liaisons conservent les coordonnées de la balise. Chaque scénario peut comporter plusieurs VOR, VOR-DME, DME, NDB et NDB-DME. Un récepteur VOR/DME et un ADF au maximum sont affichés, chacun seulement si le scénario contient une balise compatible. Les fréquences se choisissent dans une liste ou par saisie libre ; une fréquence sans balise ne donne pas de réception. Les indicatifs reçus peuvent être écoutés en morse.

Le VOR permet de régler l'OBS et affiche la déviation, le flag, TO/FROM et les QDM/QDR. En l'absence de signal, le flag apparaît et l'aiguille conserve sa dernière position, qui n'est pas exploitable. Un VOR sans DME ne fournit pas de distance ; un DME seul ne fournit pas d'indication VOR. Le DME affiche la distance oblique, calculée à partir des altitudes de l'avion et de la balise ; sa saisie déplace l'avion le long de la direction balise–avion.

L'ADF pointe vers la NDB relativement au nez de l'avion. La rose est fixe en mode standard, réglable manuellement en mode rose mobile, et synchronisée au cap en mode RMI. Le scénario peut imposer et verrouiller le mode. L'ADF propose une liaison bleue vers la balise et, en option, un arc de gisement mesuré dans le sens horaire depuis l'axe longitudinal. Pour une balise NDB-DME, l'ADF affiche aussi la distance oblique DME si la balise est à portée ; son altitude est prise dans `altitudeM` et vaut 0 m si elle n'est pas renseignée. La liaison d'un DME seul est en pointillés ; les tracés peuvent être masqués.

## Hypothèses et scénarios

Le nord de la carte est assimilé au nord magnétique. La portée VOR/DME est une approximation de visibilité radio basée sur la hauteur de l'avion au-dessus de la balise ; les masques de relief ne sont pas simulés. Les NDB sont reçus sur toute la carte, sans effets météorologiques.

Les scénarios JavaScript de `scenarios/` définissent la carte, ses dimensions et son échelle, les balises et leurs coordonnées en pixels, types, fréquences, indicatifs et altitudes en mètres, ainsi que l'état initial de l'avion. `obsParDefaut` configure le cap OBS initial du récepteur VOR/DME (0° par défaut). Un scénario peut également configurer `adf.mode` (`standard`, `mobile`, `rmi`), `adf.verrouille` et `adf.frequenceParDefaut`. Il doit être référencé dans `index.html`.

## Prototype ILS

Le prototype LFBD 23 superpose les extraits IAC à la carte VFR à partir de deux repères communs : le terrain et la pointe du lac d'Hourtin. Le profil conserve le sens du document IAC : le FAF est à droite et la piste à gauche. Son échelle est approximative : la distance de 8,9 NM DME BD au FAF est assimilée à la distance au seuil.

Dans un scénario ILS, `carte.zoomInitial` règle le facteur de zoom initial entre 1 et 4 (1 par défaut). La vue est initialement centrée entre l'avion et le seuil, dans la limite des bords de la carte. Les boutons de zoom conservent le centre visible ; « Vue entière » revient au facteur 1.

La vue cockpit 3D facultative représente une piste indicative de 3 000 × 45 m, le plan vertical du localizer en bleu et le plan de descente du glide en orange. La perspective suit la position, l'altitude et le cap de l'avion et utilise la pente du scénario ; elle suppose une caméra horizontale et un sol plat, sans relief ni obstacles. Les surfaces sont des repères géométriques simplifiés, pas une représentation de la couverture radio.
