#!/usr/bin/env python3
"""Build the self-contained HTML edition of the course."""

import argparse
import html
from html.parser import HTMLParser
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[2]
HTML_DIR = Path("scripts/html")
FONT_FILES = (
    "OpenDyslexic-Regular.otf",
    "OpenDyslexic-Bold.otf",
    "OpenDyslexic-Italic.otf",
    "OpenDyslexic-Bold-Italic.otf",
    "OpenDyslexic-OFL.txt",
)


def run(command, work, env, log_name):
    print("+", " ".join(map(str, command)), flush=True)
    log = work / log_name
    with log.open("w", encoding="utf-8") as output:
        result = subprocess.run(command, cwd=work, env=env, stdout=output, stderr=subprocess.STDOUT)
    if result.returncode:
        lines = log.read_text(encoding="utf-8", errors="replace").splitlines()
        raise RuntimeError(f"{command[0]} a échoué :\n" + "\n".join(lines[-40:]))


def prepare_bounds(work, env):
    formats = {".pdf", ".png", ".jpg", ".jpeg"}
    for path in sorted(work.rglob("*")):
        if path.is_file() and path.suffix.lower() in formats:
            run_command = ["extractbb", "-x", str(path.relative_to(work))]
            subprocess.run(run_command, cwd=work, env=env, check=True, stdout=subprocess.DEVNULL)


def make_html(work, env):
    command = ["make4ht", "-l", "-j", "index", "-f", "html5", "-m", "draft", "CoursBIA_complet.tex", "2,mathml,svg"]
    for number in range(2):
        run(command[:1] + ["-n"] + command[1:], work, env, f"html-pass-{number}.log")
        run(["biber", "index"], work, env, f"biber-{number}.log")
        run(["makeglossaries", "index"], work, env, f"glossaries-{number}.log")
    run(command, work, env, "html-final.log")
    output = (work / "html-final.log").read_text(encoding="utf-8", errors="replace")
    errors = re.findall(r"^.*(?:PostScript error|Segmentation fault|(?:pdf2svg|dvisvgm): not found).*$", output, re.MULTILINE)
    if errors:
        raise RuntimeError("La conversion HTML signale une erreur graphique :\n" + "\n".join(errors[:20]))


def make_animations(work, env):
    run(
        ["lualatex", "--output-format=dvi", "-jobname=animations", "-interaction=nonstopmode",
         "-halt-on-error", str(HTML_DIR / "animations.tex")],
        work, env, "animations-tex.log",
    )
    run(
        ["dvisvgm", "--exact", "--no-fonts", "--page=1-", "animations.dvi",
         "-o", "animation-%p.svg"],
        work, env, "animations-svg.log",
    )
    animations = {}
    for path in work.glob("animation-*.svg"):
        number = int(path.stem.removeprefix("animation-"))
        if "animation by LaTeX-package" in path.read_text(encoding="utf-8"):
            animations[number] = path
    if sorted(animations) != list(range(1, len(animations) + 1)):
        raise RuntimeError("Les pages d'animation extraites ne sont pas consécutives.")
    restore_svg_definitions(animations)
    return animations


def restore_svg_definitions(animations):
    if not animations:
        return
    first = animations[min(animations)].read_text(encoding="utf-8")
    definitions = {
        match.group(2): match.group(1)
        for match in re.finditer(
            r"<defs>\s*(<g class=['\"]xform['\"] id=['\"](_obj\d+)['\"].*?</g>)\s*</defs>",
            first, re.DOTALL,
        )
    }
    id_pattern = re.compile(r"\bid=['\"]([^'\"]+)['\"]")
    reference_pattern = re.compile(r"(?:\bhref=['\"]#|url\(#)([^'\")]+)")
    for path in animations.values():
        text = path.read_text(encoding="utf-8")
        ids = set(id_pattern.findall(text))
        missing = set(reference_pattern.findall(text)) - ids
        copied = []
        while missing:
            unknown = missing - definitions.keys()
            if unknown:
                raise RuntimeError(f"Définitions SVG manquantes dans {path.name} : {sorted(unknown)}")
            for name in sorted(missing):
                fragment = definitions[name]
                copied.append(fragment)
                ids.update(id_pattern.findall(fragment))
                ids.add(name)
            missing = set(reference_pattern.findall("".join(copied))) - ids
        if copied:
            closing = text.rfind("</svg>")
            if closing < 0:
                raise RuntimeError(f"SVG invalide : {path.name}")
            path.write_text(text[:closing] + "<defs>" + "".join(copied) + "</defs>" + text[closing:],
                            encoding="utf-8")


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.resources = []
        self.links = []
        self.ids = set()
        self.chapter_depth = 0
        self.chapter_href = None
        self.chapter_text = []
        self.chapters = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "a" and attrs.get("name"):
            self.ids.add(attrs["name"])
        if tag == "span":
            if self.chapter_depth:
                self.chapter_depth += 1
            elif set(attrs.get("class", "").split()) & {"chapterToc", "likechapterToc"}:
                self.chapter_depth = 1
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])
            if self.chapter_depth:
                self.chapter_href = attrs["href"]
                self.chapter_text = []
        if tag in {"img", "script", "iframe", "embed", "source"} and attrs.get("src"):
            self.resources.append(attrs["src"])
        if tag == "object" and attrs.get("data"):
            self.resources.append(attrs["data"])
        if tag == "link" and "stylesheet" in attrs.get("rel", "").split() and attrs.get("href"):
            self.resources.append(attrs["href"])

    def handle_data(self, data):
        if self.chapter_href is not None:
            self.chapter_text.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.chapter_href is not None:
            title = " ".join("".join(self.chapter_text).split())
            self.chapters.append((self.chapter_href, title))
            self.chapter_href = None
        if tag == "span" and self.chapter_depth:
            self.chapter_depth -= 1


def parse_page(text):
    parser = PageParser()
    parser.feed(text)
    parser.close()
    return parser


def local_path(base, url, root):
    parts = urlsplit(url)
    if parts.scheme or parts.netloc or not parts.path:
        return None
    path = (base / unquote(parts.path)).resolve()
    if not path.is_relative_to(root.resolve()):
        raise RuntimeError(f"Chemin de ressource hors de l'archive : {url}")
    return path


def copy_asset(source, work, output):
    if not source.is_file():
        raise RuntimeError(f"Ressource manquante : {source.relative_to(work)}")
    target = output / source.relative_to(work)
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.exists():
        shutil.copy2(source, target)
    return target


def copy_svg_dependencies(source, target, work, output, seen):
    pair = (source, target)
    if pair in seen:
        return
    seen.add(pair)
    root = ET.parse(source).getroot()
    for element in root.iter():
        for key in ("href", "{http://www.w3.org/1999/xlink}href"):
            value = element.get(key)
            if not value or value.startswith(("#", "data:")):
                continue
            parsed = urlsplit(value)
            if parsed.scheme or parsed.netloc:
                raise RuntimeError(f"Ressource externe dans {source.relative_to(work)} : {value}")
            dependency = local_path(source.parent, value, work)
            if dependency is None:
                continue
            destination = local_path(target.parent, value, output)
            if not dependency.is_file():
                raise RuntimeError(f"Ressource SVG manquante : {dependency.relative_to(work)}")
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(dependency, destination)
            if dependency.suffix.lower() == ".svg":
                copy_svg_dependencies(dependency, destination, work, output, seen)


def navigation(chapters, current):
    items = []
    current_index = None
    for index, (url, title) in enumerate(chapters):
        active = unquote(urlsplit(url).path) == current
        if active and current_index is None:
            current_index = index
        state = ' aria-current="page"' if active else ""
        items.append(f'<li><a href="{html.escape(url, quote=True)}"{state}>{html.escape(title)}</a></li>')
    menu = "".join(items)
    header = (
        '<a class="saut-contenu" href="#contenu">Aller au contenu</a>'
        '<nav class="navigation-cours" aria-label="Navigation du cours">'
        '<a href="index.html"><strong>Cours BIA</strong></a>'
        f'<details><summary>Chapitres</summary><ul>{menu}</ul></details>'
        '<button id="choix-police" class="police" type="button" aria-pressed="false">'
        'Police OpenDyslexic</button></nav>'
    )
    previous = next_link = ""
    if current_index is not None:
        if current_index:
            url, title = chapters[current_index - 1]
            previous = f'<a href="{html.escape(url, quote=True)}">← {html.escape(title)}</a>'
        if current_index + 1 < len(chapters):
            url, title = chapters[current_index + 1]
            next_link = f'<a href="{html.escape(url, quote=True)}">{html.escape(title)} →</a>'
    footer = f'<nav class="navigation-pages" aria-label="Pages du cours">{previous}{next_link}</nav>'
    return header, footer


def repair_links(pages):
    ids = {}
    parsed = {name: parse_page(text) for name, text in pages.items()}
    for name, page in parsed.items():
        for anchor in page.ids:
            ids.setdefault(anchor, set()).add(name)

    def replace(name, match):
        quote, raw_url = match.group(1), match.group(2)
        url = html.unescape(raw_url)
        parts = urlsplit(url)
        if parts.scheme or parts.netloc or not parts.fragment:
            return match.group(0)
        anchor = unquote(parts.fragment)
        target = unquote(parts.path) if parts.path else name
        if target in parsed and anchor in parsed[target].ids:
            return match.group(0)
        destinations = ids.get(anchor, set())
        if len(destinations) != 1:
            return match.group(0)
        destination = next(iter(destinations))
        repaired = f"{destination}#{parts.fragment}"
        return f"href={quote}{html.escape(repaired, quote=True)}{quote}"

    for name, text in pages.items():
        text = re.sub(r"<div class=(['\"])crosslinks\1>.*?</div>", "", text, flags=re.DOTALL)
        pages[name] = re.sub(
            r"href=(['\"])(.*?)\1",
            lambda match: replace(name, match),
            text,
        )


def animation_style(bounds):
    if len(bounds) != 4:
        raise RuntimeError("Dimensions absentes pour une animation.")
    try:
        width, height = (float(value) for value in bounds[2:])
    except ValueError as error:
        raise RuntimeError("Dimensions invalides pour une animation.") from error
    if not all(math.isfinite(value) and value > 0 for value in (width, height)):
        raise RuntimeError("Dimensions invalides pour une animation.")
    return f"aspect-ratio: {width} / {height}; --animation-width: {28 * width / height:.4f}rem"


def assemble(work, output, animations):
    log = (work / "index.lg").read_text(encoding="utf-8", errors="replace")
    names = list(dict.fromkeys(re.findall(r"^File: (.+\.html)\s*$", log, re.MULTILINE)))
    if "index.html" not in names:
        raise RuntimeError("La page d'accueil HTML n'a pas été générée.")
    pages = {name: (work / name).read_text(encoding="utf-8") for name in names}
    repair_links(pages)
    chapters = list(dict.fromkeys(parse_page(pages["index.html"]).chapters))
    if not chapters:
        raise RuntimeError("La table des matières ne contient aucun chapitre.")

    referenced_animations = set()
    seen_svg = set()
    for name, text in pages.items():
        page = parse_page(text)
        for url in page.resources:
            if url.startswith("data:"):
                continue
            match = re.fullmatch(r"animations/animation-(\d+)\.svg", url)
            if match:
                referenced_animations.add(int(match.group(1)))
                continue
            source = local_path(work / Path(name).parent, url, work)
            if source is None:
                raise RuntimeError(f"Ressource non locale dans {name} : {url}")
            target = copy_asset(source, work, output)
            if source.suffix.lower() == ".svg":
                copy_svg_dependencies(source, target, work, output, seen_svg)

    if referenced_animations != set(animations):
        raise RuntimeError(
            f"Animations HTML {sorted(referenced_animations)} différentes des SVG {sorted(animations)}."
        )
    animation_dir = output / "animations"
    animation_dir.mkdir()
    animation_bounds = {}
    for number, source in animations.items():
        target = animation_dir / f"animation-{number}.svg"
        shutil.copy2(source, target)
        copy_svg_dependencies(source, target, work, output, seen_svg)
        _, svg = next(ET.iterparse(source, events=("start",)))
        bounds = svg.get("viewBox", "").split()
        animation_bounds[number] = animation_style(bounds)

    for name, text in pages.items():
        header, footer = navigation(chapters, name)
        text = text.replace("</head>", '<link rel="stylesheet" href="cours.css">'
                            '<script defer src="cours.js"></script></head>', 1)
        text = re.sub(r"<body(?:\s[^>]*)?>", lambda m: m.group(0) + header + '<main id="contenu">', text, count=1)
        text = text.replace("</body>", footer + "</main></body>", 1)
        for number, style in animation_bounds.items():
            pattern = rf"(<object\b[^>]*data=['\"]animations/animation-{number}\.svg['\"][^>]*)(>)"
            text = re.sub(pattern, rf'\1 style="{style}"\2', text)
        (output / name).write_text(text, encoding="utf-8")

    for filename in ("cours.css", "cours.js"):
        shutil.copy2(work / HTML_DIR / filename, output / filename)
    (output / "fonts").mkdir(exist_ok=True)
    for filename in FONT_FILES:
        shutil.copy2(work / "fonts" / filename, output / "fonts" / filename)
    shutil.copy2(work / "LICENSE-CC-BY-NC-SA", output / "LICENSE-CC-BY-NC-SA")
    validate_links(output)


def validate_links(output):
    pages = {path: parse_page(path.read_text(encoding="utf-8")) for path in output.glob("*.html")}
    errors = []
    for path, page in pages.items():
        for url in page.resources + page.links:
            parts = urlsplit(url)
            if parts.scheme or parts.netloc:
                continue
            target = local_path(path.parent, url, output) if parts.path else path
            if target is None:
                continue
            if not target.is_file():
                errors.append(f"{path.name} : fichier absent {url}")
            elif parts.fragment and target in pages and unquote(parts.fragment) not in pages[target].ids:
                errors.append(f"{path.name} : ancre absente {url}")
    if errors:
        raise RuntimeError("Liens locaux invalides :\n" + "\n".join(errors[:40]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="Nouveau répertoire de sortie")
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        parser.error(f"Le répertoire de sortie existe déjà : {output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cours-bia-html-") as temp:
        work = Path(temp) / "source"
        staging = Path(temp) / "result"
        shutil.copytree(ROOT, work, ignore=shutil.ignore_patterns(".git", "__pycache__", "html-output"))
        env = os.environ.copy()
        env["PATH"] = str(work / HTML_DIR) + os.pathsep + env["PATH"]
        prepare_bounds(work, env)
        make_html(work, env)
        animations = make_animations(work, env)
        staging.mkdir()
        assemble(work, staging, animations)
        shutil.move(str(staging), output)
    print(f"Version HTML créée : {output / 'index.html'}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, subprocess.CalledProcessError, ET.ParseError) as error:
        print(f"Erreur : {error}", file=sys.stderr)
        sys.exit(1)
