#!/usr/bin/env python3
"""Remplace les grosses animations SVG par un bouton qui les charge à la demande."""

import argparse
import html
from pathlib import Path
import re


OBJECT = re.compile(
    r"""<object\b(?P<before>[^>]*?)\bdata=(?P<quote>['"])(?P<url>animations/[^'"]+\.svg)(?P=quote)"""
    r"""(?P<after>[^>]*)>.*?</object>""",
    re.DOTALL,
)
STYLE = re.compile(r"""\bstyle=(['"])(.*?)\1""", re.DOTALL)
MEGABYTE = 1024 * 1024


def format_size(size):
    return f"{size / MEGABYTE:.1f}".replace(".", ",") + " Mo"


def placeholder(match, size):
    style = STYLE.search(match.group("before") + " " + match.group("after"))
    label = f"Charger l'animation ({format_size(size)})"
    return (
        f"<div class='animation-differee' role='button' tabindex='0' "
        f"data-animation='{html.escape(match.group('url'), quote=True)}' data-taille='{size}' "
        f"aria-label='{html.escape(label, quote=True)}'"
        + (f' style="{style.group(2)}"' if style else "")
        + f"><span class='animation-differee-texte'>▶ Charger l'animation "
        f"<small>({format_size(size)})</small></span></div>"
    )


def defer_animations(root, threshold):
    if not root.is_dir():
        raise FileNotFoundError(f"Répertoire HTML introuvable : {root}")
    sizes = {}
    deferred = set()

    def replace(match):
        path = root / match.group("url")
        if not path.is_file():
            raise FileNotFoundError(f"Animation introuvable : {path}")
        size = sizes.setdefault(match.group("url"), path.stat().st_size)
        if size <= threshold:
            return match.group(0)
        deferred.add(match.group("url"))
        return placeholder(match, size)

    for page in sorted(root.glob("*.html")):
        text = page.read_text(encoding="utf-8")
        updated = OBJECT.sub(replace, text)
        if updated != text:
            page.write_text(updated, encoding="utf-8")
    for url, size in sorted(sizes.items()):
        mode = "chargement à la demande" if url in deferred else "chargement automatique"
        print(f"{url} : {format_size(size)} ({mode})", flush=True)
    print(f"Seuil : {format_size(threshold)} ; {len(deferred)} animation(s) différée(s) sur {len(sizes)}.",
          flush=True)
    return sorted(deferred)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, help="Répertoire HTML")
    parser.add_argument("--seuil-mo", type=float, default=3.0,
                        help="Taille au-delà de laquelle une animation est chargée à la demande (Mo)")
    args = parser.parse_args()
    if args.seuil_mo < 0:
        parser.error("Le seuil doit être positif ou nul.")
    defer_animations(args.path, int(args.seuil_mo * MEGABYTE))


if __name__ == "__main__":
    main()
