# Cours BIA
[![Compilation LaTeX - Cours complet](https://github.com/cvermot/coursBia/actions/workflows/compilLatex.yml/badge.svg)](https://github.com/cvermot/coursBia/actions/workflows/compilLatex.yml)
[![Compilation LaTeX - Nightly](https://github.com/cvermot/coursBia/actions/workflows/nightly.yml/badge.svg)](https://github.com/cvermot/coursBia/actions/workflows/nightly.yml)
[![Compilation LaTeX - Release](https://github.com/cvermot/coursBia/actions/workflows/release.yml/badge.svg)](https://github.com/cvermot/coursBia/actions/workflows/release.yml)
[![Compilation LaTeX - Compilation des présentations](https://github.com/cvermot/coursBia/actions/workflows/compilPresentations.yml/badge.svg)](https://github.com/cvermot/coursBia/actions/workflows/compilPresentations.yml)

[![Licence: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC_BY--NC--SA_4.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Ce dépot contient un cours BIA destiné à des élèves de troisième/seconde. Consultez [brevet.initiation.aero](https://brevet.initiation.aero/) pour disposer de l'ensemble des informations.

Travail en cours.

## Génération LaTeX
Le cours est produit avec l'outil LaTeX.

La compilation se fait avec un environnement LaTeX standard, cependant il faut tenir compte des paramètres suivants :
- pour améliorer la vitesse de compilation sur la machine de développement, il est possible de réaliser la compilation en mode externe :
  - Si ce mode reste actif, la compilation initiale sera très longue, mais les suivantes plus rapides
  - Il faut impérativement passer l'option `-shell-escape` à votre compilateur LaTeX
  - Si vous souhaitez compiler en mode externe, il suffit de décommenter la ligne `\tikzexternalize` dans le fichier `param/external.tex`
- la bibliographie utilise `biber`. La préparation de l'environnement bibliographique se fait donc avec la commande `biber`.

A noter : dans certaines configurations, la compilation peut entrainer le dépassement de la mémoire allouée à TeX. Dans ce cas, le recours à LuaTeX permet généralement de contourner le problème.

Avec LuaLaTeX, les icônes des encadrés utilisent la police Font Awesome 7 fournie dans `fonts/`. Avec pdfLaTeX, elles utilisent les icônes Font Awesome 5 du package pour préserver la compatibilité.

### Animation de la planche de bord

Pour réutiliser l'animation, charger les packages `graphicx`, `ifthen`, `tikz` et `animate`, puis les fichiers `01-EtudeAeronefs/img/instruments/instruments.tex` et `01-EtudeAeronefs/img/instruments/animationTdB.tex`, dans cet ordre. Utiliser ensuite `\dessinerTdBAnime` dans le document. Définir `\activeranimations` dans le préambule pour obtenir l'animation à 5 images par seconde ; sinon, seule l'image initiale est affichée. La compilation doit être lancée depuis la racine du dépôt pour trouver les images des instruments.
### Version HTML autonome

L'action « Génération HTML - Cours complet » s'exécute chaque nuit et peut aussi
être lancée manuellement depuis l'onglet Actions. Son artefact `CoursBIA-HTML`
contient toutes les ressources nécessaires : extraire l'archive puis ouvrir
`index.html` dans un navigateur récent, même sans connexion. Le menu permet de
changer de chapitre, jusqu'aux paragraphes : le bouton « + » d'une entrée déplie
ses sous-parties. Le bouton « Police OpenDyslexic » active la police locale.
Cliquer sur une image permet de l'agrandir, puis de la refermer.
JavaScript doit être activé pour ces fonctions et pour les animations interactives.
Les encadrés utilisent la police Font Awesome locale, comme le PDF.
Un script GoatCounter chargé à distance mesure les visites en ligne ; le cours
reste consultable sans connexion si ce script n'est pas disponible.

La compilation HTML définit `\versionHtml` et `\activerrelease` : comme le PDF
de publication, elle exclut les parties réservées aux versions de travail,
dont le chapitre Histoire, le dossier de vol et les questions de réflexion.
Pour réserver un passage au PDF, utiliser
`\ifdefined\versionHtml\else ... \fi` ; pour un passage propre au HTML, utiliser
`\ifdefined\versionHtml ... \fi`. Ces conditions s'appliquent aussi à
l'extraction des animations HTML.

Pour générer cette version localement avec Docker, à la racine du dépôt :

```sh
docker run --rm -v "$PWD:/repo" -w /repo --entrypoint sh \
  ghcr.io/xu-cheng/texlive-full@sha256:c06416ebbc69c8e90e07d1f1a6f7a3f9b334e773daa3543ce879ea533317c3a7 \
  -c 'apk add --no-cache mupdf-tools && python3 scripts/html/build.py --output /repo/html-output'
```

Le répertoire de sortie ne doit pas déjà exister. La génération utilise TeX4ht,
Biber, LuaLaTeX, dvisvgm, extractbb et MuPDF ; elle est longue et demande
plusieurs gigaoctets d'espace temporaire. Les animations sont conservées sous
forme de SVG interactifs. Les illustrations PDF fixes et les instruments TikZ
composites sont convertis en PNG transparents haute définition pour mieux
préserver leurs dégradés et leurs détails. Dans les animations, seuls certains
calques d'instruments sont aussi convertis en PNG ; le reste demeure vectoriel.
Le schéma d'organisation annuelle,
lorsqu'il est inclus, est lui aussi rendu en PNG pour conserver ses accents.
Certaines animations contiennent
beaucoup d'images : l'archive et son chargement peuvent donc être volumineux.

Avant la publication de l'archive, le workflow optimise les animations SVG
avec le seul greffon SVGO `reusePaths`, puis recompresse les PNG et JPEG sans
perte avec OptiPNG et jpegtran. Les PNG animés sont conservés sans modification.
La console indique les tailles et le gain de chaque fichier, ainsi que les
totaux ; un fichier n'est remplacé que si sa taille diminue. Les grandes
animations sont traitées par lots pour limiter la mémoire nécessaire, puis les
lots sont fusionnés par une seconde passe pour supprimer les doublons qu'ils
ne partageaient pas.

Les animations dont la taille dépasse un seuil (3 Mo par défaut) ne sont pas
chargées avec la page : un encadré indique leur taille et le clic lance le
téléchargement, avec pourcentage et volume reçu. Un aperçu léger de la première
image reste visible en transparence jusqu'à ce que l'animation soit prête.
Le seuil se règle depuis le
champ `seuil_animations_mo` du lancement manuel du workflow, ou par la variable
de dépôt `SEUIL_ANIMATIONS_MO` (Settings > Secrets and variables > Actions >
Variables) ; `0` diffère toutes les animations. Sans le paramètre
`--seuil-mo`, `scripts/html/defer.py` applique le même défaut.

La génération des animations SVG est la partie la plus longue. `build.py`
accepte `--animation-cache RÉPERTOIRE` : la compilation LaTeX des animations est
toujours refaite, mais chaque page du DVI obtenu n'est convertie en SVG que si
son contenu a changé (comparé par empreinte, avec les images et polices qu'elle
cite et les versions des outils). Aucune liste de dépendances n'est à tenir à
jour. Le workflow conserve ce répertoire avec `actions/cache`.

Chaque `\label` du cours dispose d'un lien permanent `permalink/<label>.html`,
où les caractères autres que lettres, chiffres, `_`, `.` et `-` sont remplacés
par `-` : `\label{chap:aero:finesse}` donne `permalink/chap-aero-finesse.html`.
Ce fichier redirige (`meta refresh`) vers l'emplacement actuel du label, ce qui
garde les liens valides si l'ordre des chapitres change. `permalink/index.html`
les liste tous. L'ensemble du système est décrit dans
[`scripts/html/specifications.md`](scripts/html/specifications.md).

Le cours est publié à l'adresse [brevet.initiation.aero/cours/](https://brevet.initiation.aero/cours/).
Le workflow « Publication GitHub Pages » reconstruit le site de `docs/` et y
ajoute le dernier artefact `CoursBIA-HTML` disponible d'une génération réussie
sur `main`. Il se lance après cette génération, lors des modifications de
`docs/` sur `main` ou manuellement depuis l'onglet Actions. Les fichiers
générés restent dans les artefacts Actions et ne sont pas ajoutés au dépôt.

Dans les paramètres du dépôt, sous **Pages > Build and deployment**, sélectionner
**GitHub Actions** comme source après avoir fusionné le workflow dans `main`.
Conserver le domaine personnalisé existant, puis lancer au besoin le workflow
de publication manuellement sur `main`.

Les artefacts Actions expirent. Si aucun cours non expiré n'est disponible,
le workflow affiche un avertissement et publie le site sans `/cours/` ; la
prochaine génération HTML réussie rétablira le cours automatiquement. Une
erreur de téléchargement ou une archive invalide interrompt la publication.

Un miroir est disponible sur [cvermot.github.io/bia/](https://cvermot.github.io/bia/)
pour les réseaux où le domaine principal est inaccessible. Il reconstruit le site
et récupère le dernier cours HTML réussi de `main` après chaque déploiement
principal, sans ajouter les fichiers générés au dépôt `cvermot/bia`.
Dans les secrets Actions de `cvermot/coursBia`, configurer `MIRROR_ACTIONS_TOKEN`
avec un jeton à granularité fine limité à `cvermot/bia` et doté de la
permission **Actions: Read and write**. Le secret doit être disponible pour le
job de déploiement `github-pages` ; le secret `SOURCE_ACTIONS_TOKEN` de
`cvermot/bia` reste nécessaire pour lire l'archive source. Une erreur de
déclenchement fait échouer le workflow principal après son déploiement ; le
résultat du déploiement du miroir est consultable séparément dans `cvermot/bia`.
La configuration et les limites de l'indexation sont décrites dans le README
du miroir.

### Images extraites d'un livre

Pour une image issue d'un chapitre, utiliser une entrée `@misc` de sous-type `imageextrait`, reliée par `crossref` à une entrée `@inbook`, elle-même reliée au livre. Le chapitre sert uniquement à partager les données de source : `options = {dataonly=true}` évite son affichage et sa numérotation comme notice distincte, y compris avec `\nocite{*}`. Pour une image provenant d'un document sans chapitre (par exemple un numéro de magazine), l'image peut référencer directement l'entrée `@book` avec `crossref` et `userb` réglés sur la clé du livre ; le titre du chapitre est alors omis.

```bibtex
@book{livre,
  author = {Auteur, Prénom},
  title = {Titre du livre},
  year = {2023},
  note = {Licence : domaine public}
}
@inbook{chapitre,
  crossref = {livre},
  title = {Chapitre 1 : Titre du chapitre},
  options = {dataonly=true}
}
@misc{img:exemple,
  entrysubtype = {imageextrait},
  crossref = {chapitre},
  title = {Titre de l'image},
  pages = {1-7},
  xdata = {tradCvd}
}
```

Le champ `xdata` est facultatif. La notice de l'image affiche le titre du livre et renvoie par un numéro à sa notice, où figurent notamment la licence, l'URL et la date de consultation. Les droits propres à l'image, lorsqu'ils diffèrent de ceux du document, peuvent rester dans son champ `addendum`. Si seule l'image est citée, cette citation du livre est découverte à l'impression de la bibliographie : un passage supplémentaire de Biber et de LaTeX peut être nécessaire. `latexmk` effectue les passages nécessaires.


### Compilation
#### Compilation rapide
Le projet est fourni avec un fichier de configuration latexmk. On peut compiler l'ensemble en tapant simplement :
```
latexmk CoursBIA_complet.tex
```

#### Compilation détaillée
Les commandes à exécuter pour compiler le projet :

```
pdflatex -shell-escape CoursBIA_complet.tex
makeindex %.glo -t %.glg -s %.ist -o %.gls
biber CoursBIA_complet.bcf
pdflatex -shell-escape CoursBIA_complet.tex
pdflatex -shell-escape CoursBIA_complet.tex
```

