#!/usr/bin/env python3
"""Remplace les grosses animations SVG par un bouton qui les charge à la demande."""

import argparse
import base64
import html
import mimetypes
from pathlib import Path
import re
import xml.etree.ElementTree as ET


OBJECT = re.compile(
    r"""<object\b(?P<before>[^>]*?)\bdata=(?P<quote>['"])(?P<url>animations/[^'"]+\.svg)(?P=quote)"""
    r"""(?P<after>[^>]*)>.*?</object>""",
    re.DOTALL,
)
STYLE = re.compile(r"""\bstyle=(['"])(.*?)\1""", re.DOTALL)
MEGABYTE = 1024 * 1024
SVG = "{http://www.w3.org/2000/svg}"
XLINK = "{http://www.w3.org/1999/xlink}"
REFERENCES = re.compile(r"url\(\s*['\"]?#([^)'\"\s]+)")

ET.register_namespace("", "http://www.w3.org/2000/svg")
ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")


def references(element):
    refs = set()
    for node in element.iter():
        if node.tag == SVG + "style" and node.text:
            refs.update(REFERENCES.findall(node.text))
        for name, value in node.attrib.items():
            if name in ("href", XLINK + "href") and value.startswith("#"):
                refs.add(value[1:])
            refs.update(REFERENCES.findall(value))
    return refs


def make_preview(path):
    """Extrait la première image et ses seules définitions, sans script."""
    root = ET.parse(path).getroot()
    first_frames = 0
    for parent in root.iter():
        for child in list(parent):
            if child.tag == SVG + "script":
                parent.remove(child)
            elif child.tag == SVG + "g" and "ocg" in child.get("class", "").split():
                if re.fullmatch(r"_\d+\.0", child.get("id", "")):
                    first_frames += 1
                else:
                    parent.remove(child)
    if first_frames != 1:
        raise ValueError(f"Première image introuvable ou ambiguë : {path}")

    definitions = {}
    containers = []

    def collect_defs(element):
        if element.tag == SVG + "defs":
            children = list(element)
            containers.append((element, children))
            for child in children:
                for node in child.iter():
                    if node.get("id"):
                        definitions[node.get("id")] = child
            element[:] = []
        else:
            for child in element:
                collect_defs(child)

    collect_defs(root)

    pending = references(root)
    kept = {child for _, children in containers for child in children if not child.get("id")}
    for child in kept:
        pending.update(references(child))
    while pending:
        identifier = pending.pop()
        definition = definitions.get(identifier)
        if definition is not None and definition not in kept:
            kept.add(definition)
            pending.update(references(definition))

    for defs, children in containers:
        defs.extend(child for child in children if child in kept)

    ids = {node.get("id") for node in root.iter() if node.get("id")}
    missing = references(root) - ids
    if missing:
        raise ValueError(f"Définitions SVG manquantes dans {path} : {', '.join(sorted(missing))}")

    for image in root.iter(SVG + "image"):
        for attribute in ("href", XLINK + "href"):
            href = image.get(attribute)
            if not href or href.startswith(("data:", "#")):
                continue
            image_path = path.parent / href
            mime = mimetypes.guess_type(image_path.name)[0]
            if mime not in ("image/png", "image/jpeg"):
                raise ValueError(f"Image d'animation non prise en charge : {image_path}")
            encoded = base64.b64encode(image_path.read_bytes()).decode("ascii")
            image.set(attribute, f"data:{mime};base64,{encoded}")

    preview = path.with_name(path.stem + "-apercu.svg")
    ET.ElementTree(root).write(preview, encoding="utf-8", xml_declaration=True)
    return preview


def format_size(size):
    return f"{size / MEGABYTE:.1f}".replace(".", ",") + " Mo"


def placeholder(match, size, preview):
    style = STYLE.search(match.group("before") + " " + match.group("after"))
    label = f"Charger l'animation ({format_size(size)})"
    return (
        f"<div class='animation-differee' role='button' tabindex='0' "
        f"data-animation='{html.escape(match.group('url'), quote=True)}' data-taille='{size}' "
        f"aria-label='{html.escape(label, quote=True)}'"
        + (f' style="{style.group(2)}"' if style else "")
        + f"><img class='animation-differee-apercu' src='{html.escape(preview, quote=True)}' alt='' "
        f"aria-hidden='true'><span class='animation-differee-texte'>▶ Charger l'animation "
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
        url = match.group("url")
        if url not in deferred:
            make_preview(path)
            deferred.add(url)
        preview = str(Path(url).with_name(Path(url).stem + "-apercu.svg"))
        return placeholder(match, size, preview)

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
