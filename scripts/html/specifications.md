# Spécifications du système de génération HTML

Ce document décrit la chaîne qui transforme `CoursBIA_complet.tex` en un site HTML
autonome : objectifs, architecture, étapes, formats produits, paramètres, tests et
limites connues. Le guide d'utilisation reste dans le `README.md` du dépôt.

## 1. Objectifs et exigences

| Réf. | Exigence |
|------|----------|
| E1 | Produire une version HTML lisible sans connexion, avec des ressources de contenu locales. Seul le script facultatif de suivi GoatCounter est distant. |
| E2 | Conserver les animations TikZ/`animate` sous forme de SVG interactifs. |
| E3 | Conserver la bibliographie, le glossaire, les renvois internes et les numérotations. |
| E4 | Conserver le chapitrage et offrir une navigation pratique (menu, chapitre précédent/suivant). |
| E5 | Proposer deux rendus typographiques : police classique et police OpenDyslexic, toutes deux chargées localement. |
| E6 | Rendre fidèlement les illustrations vectorielles, les icônes et les encadrés colorés du PDF. |
| E7 | Fournir des liens permanents vers n'importe quel `\label`, insensibles au réordonnancement des chapitres. |
| E8 | Rester raisonnable en poids et en temps : optimisation sans perte, chargement différé des grosses animations, cache des animations. |
| E9 | Ne jamais publier une archive dont un lien ou une ressource locale est cassé : la génération échoue explicitement. |

## 2. Vue d'ensemble

```
sources LaTeX ──► copie de travail ──► TeX4ht (make4ht) ──► pages HTML brutes
                                   ├─► figures dédiées (instruments, organisation, comparaison)
                                   └─► animations (LuaLaTeX → DVI → dvisvgm → SVG)
                                              │
                     assemblage (build.py : réécriture, menu, permaliens, validation)
                                              │
                    optimisation SVG ∥ images ──► chargement différé ──► bilan ──► artefact ZIP
```

Tout le travail se fait dans un répertoire temporaire : les sources du dépôt ne sont jamais
modifiées. Le répertoire de sortie ne doit pas exister avant l'exécution.

## 3. Arborescence

| Chemin | Rôle |
|--------|------|
| `.github/workflows/html.yml` | Workflow de génération, d'optimisation et de publication de l'artefact `CoursBIA-HTML`. |
| `.github/workflows/pages.yml` | Publication du site GitHub Pages, qui récupère le dernier artefact HTML réussi de `main`. |
| `CoursBIA_complet.tex` | Document maître ; contient le bloc `\ifdefined\HCode` des personnalisations HTML. |
| `scripts/html/build.py` | Orchestration complète et assemblage final. |
| `scripts/html/cours.css`, `cours.js` | Feuille de style et comportement du site (menu, police, visionneuse d'images, animations différées). |
| `scripts/html/optimize.py` | Optimisation des SVG et des images, bilan chiffré. |
| `scripts/html/defer.py` | Chargement à la demande des grosses animations. |
| `scripts/html/animation_cache.py` | Cache des animations indexé par le contenu du DVI. |
| `scripts/html/pdf2svg` | Convertisseur appelé par TeX4ht pour transformer les PDF en PNG transparents. |
| `scripts/html/flags.tex` | Définit par défaut `\versionHtml`, `\activerrelease` et `\activeranimations`. |
| `scripts/html/graphics.tex`, `pgfbox.tex`, `icones.tex`, `animations.tex` | Correctifs TeX propres au HTML (images, icônes, extraction des animations). |
| `scripts/html/instruments.tex`, `organisation.tex`, `comparaison.tex` | Documents `standalone` produisant les figures rendues à part. |
| `scripts/html/svgo.config.cjs`, `package.json` | Configuration et version épinglée de SVGO. |
| `scripts/html/test_*.py` | Tests unitaires et d'intégration. |

## 4. Étapes de génération (`build.py`)

### 4.1 Préparation

1. Copie du dépôt (hors `.git`, caches et sorties) dans un répertoire temporaire.
2. `extractbb -x` sur tous les PDF, PNG et JPEG afin que TeX4ht connaisse leurs dimensions.
3. Le dossier `scripts/html` est placé en tête du `PATH` pour que TeX4ht trouve `pdf2svg`.

### 4.2 Conversion TeX4ht (`make_html`)

Commande : `make4ht -l -j index -f html5 -m draft CoursBIA_complet.tex "2,mathml,svg"`.

- `2` : une page HTML par chapitre ; `mathml` : formules en MathML natif ; `svg` : figures en SVG.
- Deux passes préparatoires (`-n`) alternent avec `biber` et `makeglossaries`, puis une passe finale.
- Les messages d'erreur graphiques (PostScript, segmentation fault, outil manquant) font échouer l'étape.
- `scripts/html/flags.tex` et la ligne de commande définissent `\versionHtml` et `\activerrelease`.

Personnalisations dans `CoursBIA_complet.tex`, sous `\ifdefined\HCode` :

- `\anglais` : traduction en bleu italique entre parenthèses (`<span class="anglais">`).
- Morse : les points et traits de `morse-simple` sont rendus en caractères distincts
  dans le HTML, sans modifier le PDF.
- `\createbox` : encadrés `<aside class="encadre couleur">`.
- `\tagform@` : remplace la boîte `\ovalbox` des numéros d'équation, qui produisait un MathML invalide
  (environnement `align` mis à plat).
- `animateinline` : remplacé par `<object data="animations/animation-N.svg">`.
- `icones.tex` : toute icône Font Awesome ou Material Design Icons définie par `fonts/fonts.tex` est rendue
  par un `<span>` accessible (`role="img"`, `aria-label`).

### 4.3 Conditions de compilation

| Drapeau | Effet |
|---------|-------|
| `\versionHtml` | Défini uniquement pour le HTML. `\ifdefined\versionHtml ... \fi` réserve un passage au HTML ; `\ifdefined\versionHtml\else ... \fi` l'exclut du HTML (page de titre, par exemple). |
| `\activerrelease` | Défini pour le HTML, comme pour le PDF de publication : exclut les parties de travail. |
| `\activeranimations` | Active les animations ; imposé par l'extraction. |

Ces drapeaux s'appliquent aussi à la compilation des animations, afin que leur numérotation reste
identique à celle des pages HTML.

### 4.4 Figures rendues à part

- **Instruments** (`make_instrument_figures`) : les `tikzpicture` d'instruments et le tableau de bord sont
  extraits des sources, compilés avec `instruments.tex` puis convertis en PNG (300 dpi, canal alpha) par MuPDF.
  Des marqueurs temporaires placés autour de chaque figure permettent de réécrire le HTML vers
  `instruments-html/instrument-N.png`, quel que soit l'ordre des instruments. Chaque marqueur doit
  correspondre à une seule image et à une seule source, sinon la génération échoue.
- **Organisation de l'année** : rendue en PNG pour conserver les accents.
- **Comparaison des motorisations** : rendue en PNG (`comparaison-html.png`) ; le tableau de l'annexe D.1 du
  HTML est corrigé (rotation, largeur de colonnes).
- **Images PDF statiques** : `pdf2svg` produit des PNG transparents suffisamment détaillés, que `build.py`
  substitue aux SVG Inkscape (qui s'affichent mal selon les navigateurs).

### 4.5 Animations (`make_animations`)

1. Les calques d'instruments utilisés par les animations sont convertis en PNG.
2. `lualatex --output-format=dvi` compile `animations.tex` (extraction des seuls environnements `animateinline`).
3. `dvisvgm --no-fonts --page=N` produit un SVG par page, une page à la fois.
4. Seules les pages dont le contenu contient la signature de la bibliothèque `animate` sont retenues ;
   leur numérotation doit être continue.
5. Les définitions partagées (commandes de réglage, par exemple) sont restaurées dans les SVG.

**Cache** (`--animation-cache RÉPERTOIRE`) : la compilation LaTeX est toujours refaite, mais la conversion
d'une page n'a lieu que si son empreinte a changé. L'empreinte couvre le contenu de la page du DVI (hors
éléments variables, comme la date), les fichiers que LuaLaTeX a effectivement lus (journal `-recorder`, soit
images et polices) et les versions de dvisvgm, Ghostscript, MuPDF et LuaLaTeX. Aucune liste de dépendances n'est à
maintenir. Les entrées devenues inutiles sont élaguées. Le workflow conserve le répertoire avec `actions/cache`.

### 4.6 Assemblage (`assemble`)

Pour chaque page produite par TeX4ht :

1. réparation des liens dont l'ancre se trouve dans une autre page (`repair_links`) ;
2. dédoublonnage du sommaire (`deduplicate_toc`) et correction de l'entrée du glossaire ;
3. remplacement des images (statiques, instruments, organisation) ;
4. transformation des numéros du glossaire en liens vers chaque occurrence (`link_glossary_numbers`) ;
5. restructuration de la frise chronologique de l'annexe B en cartes (`restructure_timeline`) ;
6. injection de `cours.css`, `cours.js`, de l'en-tête de navigation, de `<main id="contenu">` et du pied de page ;
7. recopie des ressources référencées (images, SVG et leurs dépendances), des polices (`fonts/`) et de la licence.
8. ajout du script de suivi GoatCounter dans l'en-tête de chaque page, y compris les permaliens.

Chaque ressource référencée doit exister ; une ressource externe dans un SVG est refusée.
Le script de suivi est chargé de manière asynchrone depuis `gc.zgo.at` et transmet les
visites à `bia.goatcounter.com` ; son indisponibilité n'empêche pas la lecture hors ligne.
Les redirections immédiates peuvent empêcher l'enregistrement de leur propre visite.

### 4.7 Menu de navigation

- Un `<nav class="navigation-cours">` figure en haut de chaque page, avec le lien d'accueil, le menu
  « Chapitres » et le bouton de police.
- Le menu couvre chapitres, annexes, sections, sous-sections, sous-sous-sections, paragraphes et
  sous-paragraphes. Les niveaux 1 et 2 viennent du sommaire ; les niveaux 3 à 6 sont lus dans les titres des pages
  (`PageParser.headings`, classes `*Head`) et rattachés à la section qui les précède (`menu_entries`).
- Chaque entrée ayant des descendants reçoit un bouton `+` (`.deplier`, `aria-expanded`, `aria-label`) qui
  déplie son sous-menu (`<ul hidden>`) ; le bouton devient `−`. Le chapitre de la page courante est déplié et
  son lien porte `aria-current="page"`.
- Les boutons sont activés par `cours.js` : sans JavaScript, les sous-menus restent repliés.
- Un pied de page propose le chapitre précédent et le suivant.

### 4.8 Permaliens des labels

Objectif : un lien vers un `\label` doit rester valide quand l'ordre des chapitres change.

1. TeX4ht écrit dans `index.aux`, pour chaque label : `\newlabel{nom}{{\rEfLiNK{ANCRE}{…}}…}`. `ANCRE` est
   l'identifiant HTML de l'élément étiqueté dans la page finale. Cela couvre tous les labels, même non référencés.
2. `write_permalinks` retrouve la page contenant chaque ancre et crée `permalink/<nom>.html`, avec
   `<meta http-equiv="refresh" content="0; url=../page.html#ancre">`, un lien de secours et `noindex`.
3. Le nom du fichier est le label dont tout caractère hors `A-Z a-z 0-9 _ . -` est remplacé par `-`.
   Exemple : `chap:etudeAeronef:reglageMelange` → `permalink/chap-etudeAeronef-reglageMelange.html` ;
   `annexe::comparaison` → `annexe--comparaison.html`.
4. `permalink/index.html` liste tous les permaliens.
5. Sont des erreurs : un nom en double après assainissement, le nom réservé `index`, une ancre absente du HTML.
6. Les fichiers de `permalink/` passent la validation des liens (§4.10).

Les adresses du type `https://…/cours/permalink/chap-aero-finesse.html` sont donc stables : seul le contenu de
la redirection change quand le cours évolue. Une redirection `meta` fonctionne sur tout hébergement statique.

### 4.9 Figures cliquables

`cours.js` ouvre les images dans une visionneuse `<dialog>` ; les tableaux d'images (par exemple un avion et ses
altimètres) s'ouvrent ensemble pour rester lisibles. L'image est accessible au clavier (Entrée ou Espace).

### 4.10 Validation finale (`validate_links`)

Tous les `href`, `src`, `data`, etc. locaux de chaque page (y compris `permalink/`) doivent désigner un fichier
existant ; toute ancre `#fragment` visant une page de l'archive doit exister. Les 40 premières erreurs sont
affichées et la génération échoue.

## 5. Optimisation et chargement différé

### 5.1 `optimize.py`

| Sous-commande | Action |
|---------------|--------|
| `svg` | SVGO avec le seul greffon `reusePaths` (sans perte visuelle). Les grandes animations sont traitées par lots pour limiter la mémoire, puis les lots sont fusionnés par une seconde passe qui supprime les doublons communs. |
| `raster` | OptiPNG et jpegtran, sans perte. Les PNG animés sont laissés intacts. |
| `total` | Cumule les rapports et affiche le bilan global. |

Un fichier n'est remplacé que si sa taille diminue. La console indique, pour chaque fichier, les tailles avant
et après et le gain en pourcentage, puis le total. Les deux premières sous-commandes sont indépendantes ; ce sont
des étapes distinctes du workflow.

### 5.2 `defer.py`

Les animations dont la taille dépasse un seuil (3 Mo par défaut) ne sont pas chargées avec la page :

- le `<object>` est remplacé par un bandeau indiquant la taille ;
- un aperçu de la première image (`animation-N-apercu.svg`, 30 % d'opacité) reste affiché derrière le bandeau
  pendant tout le téléchargement, jusqu'au chargement complet de l'animation ;
- un clic lance le téléchargement, avec pourcentage et volume reçu.

Seuil : champ `seuil_animations_mo` du lancement manuel, sinon variable de dépôt `SEUIL_ANIMATIONS_MO`, sinon 3.
La valeur `0` diffère toutes les animations.

## 6. Workflow `html.yml`

Déclencheurs : lancement manuel (`workflow_dispatch`, avec le champ `seuil_animations_mo`) et `push` sur `main`.

1. Récupération du dépôt et restauration du cache des animations.
2. Génération et vérification (`build.py --animation-cache …`) dans le conteneur TeX Live épinglé par empreinte.
3. Sauvegarde du cache.
4. Installation de SVGO, OptiPNG et jpegtran ; optimisation SVG puis images ; chargement différé ; bilan.
5. Publication de l'artefact `CoursBIA-HTML` (archive contenant `index.html` et toutes les ressources).

`pages.yml` ajoute ensuite ce cours au site GitHub Pages sous `/cours/`.

## 7. Contenu de l'archive

```
index.html, indexch1.html, …    pages (une par chapitre ou partie)
cours.css, cours.js             style et comportement
fonts/                          polices locales (classique, OpenDyslexic, Font Awesome, Material Design Icons)
animations/                     SVG interactifs, aperçus et pièces chargées à la demande
instruments-html/               PNG des instruments
permalink/                      redirections par label et index des permaliens
<dossiers d'images du cours>    images référencées, avec leur arborescence d'origine
LICENSE-CC-BY-NC-SA
```

## 8. Accessibilité et compatibilité

- Navigation clavier complète (saut au contenu, boutons du menu, images agrandissables).
- Les ancres sont décalées sous la barre de navigation ; sa hauteur est actualisée
  lorsque sa taille change. Le titre de la page d'accueil reprend le `\title` LaTeX.
- Contrastes et focus visibles ; styles adaptés aux petits écrans (menu non collant, mise en page en une colonne).
- Le choix de police est mémorisé dans `localStorage` (repli silencieux s'il est indisponible).
- Navigateurs récents requis : MathML, `<dialog>`, `:scope`, SVG interactif.

## 9. Tests

Exécution : `python3 -m unittest discover -s scripts/html -p "test_*.py"` à la racine. Les tests qui nécessitent
TeX4ht, MuPDF ou `extractbb` sont ignorés s'ils sont absents ; la suite complète se lance dans le conteneur TeX Live
(commande du `README.md`).

| Fichier | Couverture |
|---------|------------|
| `test_build.py` | Équations `align`, tableau des motorisations, encadrés, drapeaux, sommaire, glossaire, images, instruments, frise, menu imbriqué, permaliens, validation des liens, dépendances SVG. |
| `test_defer.py` | Seuil, bandeau, aperçu de première image. |
| `test_optimize.py` | Optimisation SVG/PNG/JPEG et rapports. |
| `test_animation_cache.py` | Empreintes du DVI et comportement du cache. |

## 10. Limites connues et pistes

- Le HTML est un rendu fidèle mais non identique au PDF : pas de pagination, libertés prises pour la frise,
  les encadrés et les tableaux larges.
- Un `\label` situé dans un environnement mathématique n'est pas toujours exposé par TeX4ht ; si son ancre
  est introuvable, la génération échoue avec un message explicite.
- Les ancres cibles des permaliens (`x6-60…`) dépendent de l'ordre du document ; elles sont recalculées à chaque
  génération, et seuls les permaliens sont à conserver dans les liens externes.
- Les très grosses animations (plusieurs dizaines de Mo) restent coûteuses à afficher même après optimisation.
- SVGO est épinglé à la version 3.3.5 ; une montée de version est à valider fichier par fichier.
- Le menu replié sans JavaScript ne permet pas d'atteindre les sous-niveaux (le sommaire général reste disponible).
