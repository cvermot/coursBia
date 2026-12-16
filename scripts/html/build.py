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

import animation_cache


ROOT = Path(__file__).resolve().parents[2]
HTML_DIR = Path("scripts/html")
GOATCOUNTER = ('<script data-goatcounter="https://bia.goatcounter.com/count" '
               'async src="//gc.zgo.at/count.js"></script>')
FONT_FILES = (
    "OpenDyslexic-Regular.otf",
    "OpenDyslexic-Bold.otf",
    "OpenDyslexic-Italic.otf",
    "OpenDyslexic-Bold-Italic.otf",
    "OpenDyslexic-OFL.txt",
    "FontAwesome7Free-Solid-900.otf",
    "FontAwesome-OFL.txt",
    "materialdesignicons-webfont.ttf",
    "MaterialDesignIcons-LICENSE.txt",
    "Apache-2.0.txt",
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
    run(["lualatex", "-jobname=comparaison-html", "-interaction=nonstopmode", "-halt-on-error",
         str(HTML_DIR / "comparaison.tex")], work, env, "comparaison-build.log")
    run(["mutool", "draw", "-q", "-F", "png", "-r", "180", "-c", "rgba",
         "-o", "comparaison-html.png", "comparaison-html.pdf", "1"],
        work, env, "comparaison-png.log")


def instrument_picture_matches(source):
    source = re.sub(r"(?m)^[ \t]*%[^\n]*", lambda match: " " * len(match.group()), source)
    pattern = r"\\begin\{tikzpicture\}(?:\[[^\]]*\])?.*?\\end\{tikzpicture\}"
    names = r"\\(?:horizon|indicateurVirage|conservateurCap|ils|badin|vario|altiHpaLow|altiHpa|alti)\{"
    return [match for match in re.finditer(pattern, source, re.DOTALL)
            if re.search(names, match.group())]


def instrument_pictures(work):
    source = (work / "01-EtudeAeronefs/05-Instrumentation.tex").read_text(encoding="utf-8")
    pictures = [match.group() for match in instrument_picture_matches(source)]
    source = re.sub(r"(?m)^\s*%.*$", "", source)
    dashboard = re.search(r"\\dessinerTdB\{[^{}]*\}", source, re.DOTALL)
    if not pictures or not dashboard:
        raise RuntimeError("Figures des instruments introuvables dans les sources.")
    pictures = [re.sub(r"\\begin\{tikzpicture\}\[[^\]]*\]",
                       lambda _: r"\begin{tikzpicture}", picture, count=1) for picture in pictures]
    return pictures, dashboard.group()


def mark_instrument_pictures(source):
    for number, match in reversed(list(enumerate(instrument_picture_matches(source), 1))):
        start = rf"\HCode{{<!--biafigure{number}debut-->}}"
        end = rf"\HCode{{<!--biafigure{number}fin-->}}"
        source = source[:match.start()] + start + source[match.start():match.end()] + end + source[match.end():]
    return source


def make_instrument_figures(work, env):
    pictures, dashboard = instrument_pictures(work)
    (work / "instruments-contenu.tex").write_text(
        "\n".join(pictures + [dashboard]), encoding="utf-8")
    run(["lualatex", "-jobname=instruments-html", "-interaction=nonstopmode", "-halt-on-error",
         str(HTML_DIR / "instruments.tex")], work, env, "instruments-build.log")
    (work / "instruments-html").mkdir()
    run(["mutool", "draw", "-q", "-F", "png", "-r", "300", "-c", "rgba",
         "-o", "instruments-html/instrument-%d.png", "instruments-html.pdf"],
        work, env, "instruments-png.log")
    missing = [number for number in range(1, len(pictures) + 2)
               if not (work / f"instruments-html/instrument-{number}.png").is_file()]
    if missing:
        raise RuntimeError(f"Figures d'instruments manquantes : {missing}")


def make_organisation_figure(work, env):
    run(["lualatex", "-jobname=organisation-html", "-interaction=nonstopmode", "-halt-on-error",
         str(HTML_DIR / "organisation.tex")], work, env, "organisation-build.log")
    run(["mutool", "draw", "-q", "-F", "png", "-r", "300", "-c", "rgba",
         "-o", "organisation-html.png", "organisation-html.pdf", "1"],
        work, env, "organisation-png.log")


def outline_pdf_fonts(work, env):
    # dvisvgm plante sur les polices intégrées aux PDF : le texte est converti en contours avant l'extraction.
    for path in sorted((work / "01-EtudeAeronefs/img/instruments").rglob("*.pdf")):
        info = subprocess.run(["mutool", "info", "-F", str(path)], cwd=work, env=env,
                              capture_output=True, text=True, check=True).stdout
        if "Fonts (" not in info:
            continue
        outlined = path.with_name(path.stem + "-outlined.pdf")
        run(["gs", "-q", "-o", str(outlined), "-sDEVICE=pdfwrite", "-dNoOutputFonts", str(path)],
            work, env, f"outline-{path.stem}.log")
        outlined.replace(path)


def make_animations(work, env, cache=None):
    outline_pdf_fonts(work, env)
    for instrument, filename in (("ai", "ai_case"), ("ai", "ai_face"), ("alt", "alt_button")):
        source = work / "01-EtudeAeronefs" / "img" / "instruments" / instrument / f"{filename}.pdf"
        target = work / "instruments-html" / f"animation-{filename.replace('_', '-')}.png"
        run(["mutool", "draw", "-q", "-F", "png", "-r", "300", "-c", "rgba",
             "-o", str(target), str(source), "1"], work, env, f"animation-{filename}.log")
        subprocess.run(["extractbb", "-x", str(target.relative_to(work))], cwd=work, env=env, check=True,
                       stdout=subprocess.DEVNULL)
    run(
        ["lualatex", "--output-format=dvi", "-recorder", "-jobname=animations", "-interaction=nonstopmode",
         "-halt-on-error", str(HTML_DIR / "animations.tex")],
        work, env, "animations-tex.log",
    )
    log = (work / "animations-tex.log").read_text(encoding="utf-8", errors="replace")
    match = re.search(r"Output written on animations\.dvi \((\d+) pages?", log)
    if not match:
        raise RuntimeError("Nombre de pages de animations.dvi introuvable.")
    # Une page à la fois : en une seule passe, dvisvgm devient interminable sur l'animation du tableau de bord.
    pages = int(match.group(1))
    keys = animation_cache.page_keys(work / "animations.dvi", work / "animations.fls", work, env) if cache else []
    if cache and len(keys) != pages:
        raise RuntimeError("Nombre de pages DVI incohérent avec la compilation.")
    for page in range(1, pages + 1):
        target = work / f"animation-{page:02d}.svg"
        if cache and cache.get(keys[page - 1], target):
            print(f"Animation {page} : reprise depuis le cache", flush=True)
            continue
        run(["dvisvgm", "--no-fonts", f"--page={page}", "animations.dvi", "-o", target.name],
            work, env, f"animations-svg-{page}.log")
        if cache:
            cache.put(keys[page - 1], target)
    if cache:
        cache.prune(keys)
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


HEADING_LEVELS = {
    "chapterHead": 1, "likechapterHead": 1, "appendixHead": 1, "sectionHead": 2,
    "subsectionHead": 3, "subsubsectionHead": 4, "paragraphHead": 5, "subparagraphHead": 6,
}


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
        self.toc = []
        self.toc_level = None
        self.toc_prefix = []
        self.headings = []
        self.heading = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if self.heading and tag == "br":
            self.heading[4].append(" ")
        if self.heading and tag == self.heading[0]:
            self.heading[3] += 1
        elif not self.heading and attrs.get("id"):
            level = next((HEADING_LEVELS[name] for name in attrs.get("class", "").split()
                          if name in HEADING_LEVELS), None)
            if level:
                self.heading = [tag, level, attrs["id"], 1, []]
        if tag == "a" and attrs.get("name"):
            self.ids.add(attrs["name"])
        if tag == "span":
            if self.chapter_depth:
                self.chapter_depth += 1
            else:
                levels = {"chapterToc": 1, "likechapterToc": 1, "appendixToc": 1,
                          "sectionToc": 2, "likesectionToc": 2, "subsectionToc": 3}
                self.toc_level = next((levels[name] for name in attrs.get("class", "").split()
                                       if name in levels), None)
                if self.toc_level is not None:
                    self.chapter_depth = 1
                    self.toc_prefix = []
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
        if self.heading:
            self.heading[4].append(data)
        if self.chapter_href is not None:
            self.chapter_text.append(data)
        elif self.chapter_depth:
            self.toc_prefix.append(data)

    def handle_endtag(self, tag):
        if self.heading and tag == self.heading[0]:
            self.heading[3] -= 1
            if not self.heading[3]:
                _, level, anchor, _, text = self.heading
                self.headings.append((anchor, level, " ".join("".join(text).split())))
                self.heading = None
        if tag == "a" and self.chapter_href is not None:
            title = " ".join("".join(self.chapter_text).split())
            label = " ".join(("".join(self.toc_prefix) + " " + title).split())
            self.toc.append((self.chapter_href, label, self.toc_level))
            if self.toc_level == 1:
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
            if (dependency, destination) in seen:
                continue
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(dependency, destination)
            if dependency.suffix.lower() == ".svg":
                copy_svg_dependencies(dependency, destination, work, output, seen)
            else:
                seen.add((dependency, destination))


def menu_html(entries, current):
    """Construit le menu imbriqué ; les entrées ayant des descendants reçoivent un bouton « + »."""
    root = {"children": [], "level": 0}
    stack = [root]
    for url, title, level in entries:
        while stack[-1]["level"] >= level:
            stack.pop()
        node = {"url": url, "title": title, "level": level, "children": []}
        stack[-1]["children"].append(node)
        stack.append(node)

    def render(nodes):
        items = []
        for node in nodes:
            url, title, level = node["url"], node["title"], node["level"]
            active = level == 1 and unquote(urlsplit(url).path) == current
            state = ' aria-current="page"' if active else ""
            link = f'<a href="{html.escape(url, quote=True)}"{state}>{html.escape(title)}</a>'
            if node["children"]:
                label = html.escape(f"Afficher les sous-parties de {title}", quote=True)
                button = (f'<button type="button" class="deplier" aria-expanded="{str(active).lower()}" '
                          f'aria-label="{label}">{"−" if active else "+"}</button>')
                hidden = "" if active else " hidden"
                items.append(f'<li class="niveau-{level} avec-sous-menu">{button}{link}'
                             f'<ul{hidden}>{render(node["children"])}</ul></li>')
            else:
                items.append(f'<li class="niveau-{level}">{link}</li>')
        return "".join(items)

    return render(root["children"])


def menu_entries(pages, toc):
    """Insère les titres de niveau 3 à 6 (sous-sections à sous-paragraphes) sous leur section."""
    positions = {}
    for index, (url, title, _) in enumerate(toc):
        parts = urlsplit(url)
        positions.setdefault((parts.path, unquote(parts.fragment)), index)
    children = {}
    parent = None
    for name, page in pages.items():
        for anchor, level, text in page.headings:
            if level <= 2:
                match = positions.get((name, anchor))
                if match is None:
                    match = next((index for (path, _), index in positions.items()
                                  if path == name and (text.endswith(toc[index][1]) or toc[index][1].endswith(text))), None)
                parent = match if match is not None else parent
            elif parent is not None:
                children.setdefault(parent, []).append((f"{name}#{anchor}", text, level))
    entries = []
    for index, entry in enumerate(toc):
        entries.append(entry)
        entries.extend(children.get(index, []))
    return entries


def navigation(entries, current):
    chapters = [(url, title) for url, title, level in entries if level == 1]
    current_index = None
    for index, (url, _) in enumerate(chapters):
        if unquote(urlsplit(url).path) == current and current_index is None:
            current_index = index
    menu = menu_html(entries, current)
    header = (
        '<a class="saut-contenu" href="#contenu">Aller au contenu</a>'
        '<nav class="navigation-cours" aria-label="Navigation du cours">'
        '<a href="index.html"><strong>Cours BIA</strong></a>'
        f'<details><summary>Chapitres</summary><ul class="menu-chapitres">{menu}</ul></details>'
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


TOC_ENTRY = re.compile(
    r"<span class=['\"](?:likechapter|chapter|appendix|section|likesection|subsection|likesubsection)Toc['\"]>"
    r".*?</span>", re.DOTALL
)


def deduplicate_toc(text):
    def clean_block(block):
        previous = None
        removals = []
        matches = list(TOC_ENTRY.finditer(block))
        for match in matches:
            parser = parse_page(match.group())
            if not parser.toc:
                previous = None
                continue
            entry = parser.toc[0]
            if previous and entry[1] == previous[1][1] and re.fullmatch(
                    r"\s*(?:<br\s*/?>)?\s*", block[previous[0].end():match.start()]):
                ids = re.findall(r"\bid=['\"]([^'\"]+)['\"]", previous[0].group())
                removals.append((previous[0].start(), match.start(),
                                 "".join(f'<a id="{html.escape(anchor, quote=True)}"></a>' for anchor in ids)))
            previous = (match, entry)
        for start, end, replacement in reversed(removals):
            block = block[:start] + replacement + block[end:]
        return block
    return re.sub(r"<div class=['\"]tableofcontents['\"]>.*?</div>", lambda m: clean_block(m.group()),
                  text, flags=re.DOTALL)


def link_glossary_numbers(pages):
    """Remplace les numéros de page du glossaire par des liens vers chaque occurrence."""
    reference = re.compile(r"<a\b([^>]*?)\bclass=(['\"])glossary\2([^>]*?)\bhref=(['\"])[^'\"#]*#glo_([^'\"]+)\4")
    occurrences = {}
    result = {}
    for name, text in pages.items():
        def tag(match):
            term = match.group(5)
            items = occurrences.setdefault(term, [])
            anchor = f"gref-{term}-{len(items) + 1}"
            items.append((name, anchor))
            return match.group().replace("<a ", f"<a id='{anchor}' ", 1)
        result[name] = reference.sub(tag, text)

    entry = re.compile(r"(<a id=(['\"])glo_([^'\"]+)\2></a>.*?<dd\b[^>]*>)(.*?)(</dd>)", re.DOTALL)
    numbers = re.compile(r"[ \t]*\d+(?:[,–-]\s*\d+)*\s*(</p>)(?!.*</p>)", re.DOTALL)

    def replace(match):
        term, body = match.group(3), match.group(4)
        links = ", ".join(f"<a href='{html.escape(page, quote=True)}#{anchor}' title='Occurrence {i}'>{i}</a>"
                          for i, (page, anchor) in enumerate(occurrences.get(term, []), 1))
        suffix = f" <span class='glossaire-renvois'>{links}</span>" if links else ""
        body = numbers.sub(lambda m: suffix + m.group(1), body, count=1)
        return match.group(1) + body + match.group(5)
    for name, text in result.items():
        if "glo_" in text and "<dd class='description'>" in text:
            result[name] = entry.sub(replace, text)
    return result


def repair_glossary_toc(text, destination):
    def replace(match):
        entry = match.group()
        parsed = parse_page(entry).toc
        if len(parsed) == 1 and parsed[0][1] == "Glossaire":
            return re.sub(r"href=(['\"])[^'\"]+\1",
                          lambda m: f"href={m.group(1)}{html.escape(destination, quote=True)}{m.group(1)}",
                          entry, count=1)
        return entry
    return TOC_ENTRY.sub(replace, text)


def rewrite_static_images(text, work):
    def image(match):
        quote, url = match.group(1), match.group(2)
        if url.endswith("-.svg") and (work / (url[:-4] + ".png")).is_file():
            return f"src={quote}{url[:-4]}.png{quote}"
        return match.group()
    text = re.sub(r"src=(['\"])([^'\"]+)\1", image, text)
    pattern = (r"(<p\b[^>]*id=['\"]comparaison-simplifiee-des-chaines-de-propulsion-thermique-et-electrique"
               r"[^'\"]*['\"][^>]*>.*?<img\b[^>]*\bsrc=['\"])[^'\"]+")
    text, count = re.subn(pattern, r"\1comparaison-html.png", text, flags=re.DOTALL)
    if re.search(r"\bid=['\"]comparaison-simplifiee-des-chaines-de-propulsion-thermique-et-electrique", text) and count != 1:
        raise RuntimeError("Schéma des motorisations introuvable dans le HTML.")
    return text


def rewrite_instruments(pages, work):
    pictures, _ = instrument_pictures(work)
    marker = re.compile(r"<!--\s*biafigure(\d+)debut\s*-->(.*?)<!--\s*biafigure\1fin\s*-->", re.DOTALL)
    image = re.compile(r"<img\b[^>]*\bsrc=(['\"])(index\d+x\.svg)\1[^>]*>")
    dashboard = (r"(<p\b[^>]*id=['\"]disposition-typique-dune-planche-de-bord"
                 r"[^'\"]*['\"][^>]*>.*?<img\b[^>]*\bsrc=['\"])[^'\"]+")
    found = []
    dashboard_count = 0
    result = {}
    for name, text in pages.items():
        def replace(match):
            number = int(match.group(1))
            found.append(number)
            segment = match.group(2)
            images = list(image.finditer(segment))
            if len(images) != 1:
                raise RuntimeError(f"Figure d'instrument {number} : {len(images)} images HTML détectées.")
            image_match = images[0]
            tag = image_match.group()
            inside_table = text.rfind("<table", 0, match.start()) > text.rfind("</table", 0, match.start())
            inside_figure = text.rfind("<figure", 0, match.start()) > max(
                text.rfind("</figure", 0, match.start()), text.rfind("<table", 0, match.start()))
            if inside_table and not inside_figure:
                tag = tag.replace("<img", '<img class="instrument-calage"', 1)
            tag = tag.replace(image_match.group(2), f"instruments-html/instrument-{number}.png")
            return segment[:image_match.start()] + tag + segment[image_match.end():]

        text = marker.sub(replace, text)
        if re.search(r"<!--\s*biafigure\d+(?:debut|fin)\s*-->", text):
            raise RuntimeError("Marqueurs de figures d'instruments incomplets dans le HTML.")
        text, count = re.subn(dashboard, rf"\1instruments-html/instrument-{len(pictures) + 1}.png",
                              text, flags=re.DOTALL)
        dashboard_count += count
        result[name] = text
    if sorted(found) != list(range(1, len(pictures) + 1)):
        raise RuntimeError(f"Figures d'instruments : marqueurs {sorted(found)} pour {len(pictures)} sources.")
    if dashboard_count != 1:
        raise RuntimeError("Figure de la planche de bord introuvable.")
    return result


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


def rewrite_organisation(text):
    if not re.search(r"\bid=['\"]organisation-de-lannee['\"]", text):
        return text
    pattern = (r"(<p\b[^>]*\bid=['\"]organisation-de-lannee['\"][^>]*>\s*"
               r"<img\b[^>]*\bsrc=['\"])[^'\"]+")
    text, count = re.subn(pattern, r"\1organisation-html.png", text, flags=re.DOTALL)
    if count != 1:
        raise RuntimeError("Schéma d'organisation de l'année introuvable dans le HTML.")
    return text


def assemble(work, output, animations, env):
    log = (work / "index.lg").read_text(encoding="utf-8", errors="replace")
    names = list(dict.fromkeys(re.findall(r"^File: (.+\.html)\s*$", log, re.MULTILINE)))
    if "index.html" not in names:
        raise RuntimeError("La page d'accueil HTML n'a pas été générée.")
    pages = {name: (work / name).read_text(encoding="utf-8") for name in names}
    if any(re.search(r"\bid=['\"]organisation-de-lannee['\"]", text) for text in pages.values()):
        make_organisation_figure(work, env)
        pages = {name: rewrite_organisation(text) for name, text in pages.items()}
    repair_links(pages)
    pages = {name: rewrite_static_images(deduplicate_toc(text), work) for name, text in pages.items()}
    pages = rewrite_instruments(pages, work)
    glossary = [url for url, title, level in parse_page(pages["index.html"]).toc
                if title == "Glossaire" and level == 1]
    if len(glossary) != 1:
        raise RuntimeError("Entrée de glossaire absente ou ambiguë dans le sommaire.")
    pages = {name: repair_glossary_toc(text, glossary[0]) for name, text in pages.items()}
    pages = link_glossary_numbers(pages)
    entries = []
    seen = set()
    for url, title, level in parse_page(pages["index.html"]).toc:
        if level > 2:
            continue
        key = (title, level)
        if key not in seen:
            seen.add(key)
            entries.append((url, title, level))
    if not entries:
        raise RuntimeError("La table des matières ne contient aucun chapitre.")
    entries = menu_entries({name: parse_page(text) for name, text in pages.items()}, entries)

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
        header, footer = navigation(entries, name)
        text = text.replace("</head>", '<link rel="stylesheet" href="cours.css">'
                            '<script defer src="cours.js"></script></head>', 1)
        timeline = "mythes-et-precurseurs" in parse_page(text).ids
        main_class = ' class="frise-chronologique"' if timeline else ""
        if timeline:
            text = restructure_timeline(text)
        text = re.sub(r"<body(?:\s[^>]*)?>",
                      lambda m: m.group(0) + header + f'<main id="contenu"{main_class}>', text, count=1)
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
    write_permalinks(work, pages, output)
    add_tracking(output)
    validate_links(output)


def add_tracking(output):
    for path in output.rglob("*.html"):
        text = path.read_text(encoding="utf-8")
        text, count = re.subn(r"</head\s*>", lambda match: GOATCOUNTER + match.group(), text,
                              flags=re.IGNORECASE)
        if count != 1:
            raise RuntimeError(f"En-tête HTML absent ou ambigu dans {path.relative_to(output)}.")
        path.write_text(text, encoding="utf-8")


def permalink_name(label):
    return re.sub(r"[^A-Za-z0-9_.-]", "-", label)


def write_permalinks(work, pages, output):
    """Crée permalink/<label>.html : une redirection vers l'emplacement actuel de chaque \\label."""
    aux = (work / "index.aux").read_text(encoding="utf-8", errors="replace")
    labels = dict(re.findall(r"\\newlabel\{([^}]+)\}\{\{\\rEfLiNK\{([^}]+)\}", aux))
    if not labels:
        raise RuntimeError("Aucun \\label exploitable dans index.aux pour créer les permaliens.")
    locations = {}
    for name, text in pages.items():
        for anchor in parse_page(text).ids:
            locations.setdefault(anchor, name)
    folder = output / "permalink"
    folder.mkdir()
    names = {}
    for label, anchor in sorted(labels.items()):
        name = permalink_name(label)
        if name == "index" or name in names:
            raise RuntimeError(f"Permalien en double après assainissement : {label} ({name})")
        if anchor not in locations:
            raise RuntimeError(f"Ancre {anchor} du label {label} absente du HTML.")
        names[name] = (label, f"../{locations[anchor]}#{anchor}")
    for name, (label, target) in names.items():
        url = html.escape(target, quote=True)
        (folder / f"{name}.html").write_text(
            '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">'
            f'<meta http-equiv="refresh" content="0; url={url}">'
            '<meta name="robots" content="noindex"><title>Redirection</title></head>'
            f'<body><p>Redirection vers <a href="{url}">{html.escape(label)}</a>…</p></body></html>',
            encoding="utf-8")
    rows = "".join(f'<li><a href="{html.escape(name, quote=True)}.html">{html.escape(name)}</a> '
                   f'<small>(label <code>{html.escape(label)}</code>)</small></li>'
                   for name, (label, _) in names.items())
    (folder / "index.html").write_text(
        '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Permaliens</title></head>'
        f'<body><h1>Permaliens des labels</h1><ul>{rows}</ul></body></html>', encoding="utf-8")


def restructure_timeline(text):
    cell = re.compile(r"<td\b[^>]*>\s*<div class=['\"]minipage['\"]>(.*?)</div>\s*</td>", re.DOTALL)
    body = re.compile(r"^(.*?)(?:<!--[^>]*-->\s*)?(<p class=['\"]noindent['\"]>.*</p>)?\s*"
                      r"(<figure\b.*</figure>)?\s*$", re.DOTALL)

    def event(match):
        cells = cell.findall(match.group())
        if len(cells) != 3:
            return match.group()
        flag = re.search(r"<figure\b.*?</figure>", cells[0], re.DOTALL)
        icons = re.sub(r"<figure\b.*?</figure>", "", cells[0], flags=re.DOTALL)
        parts = body.match(cells[1])
        if not flag or not parts or "<img" not in cells[2]:
            return match.group()
        title, paragraphs, caption = parts.group(1).strip(), parts.group(2) or "", parts.group(3) or ""
        title = re.sub(r"<strong>(.*?)</strong>\s*-\s*<strong>(.*?)</strong>",
                       r'<span class="evenement-date">\1</span> <span class="evenement-nom">\2</span>',
                       title, count=1, flags=re.DOTALL)
        return (
            '<article class="evenement">'
            f'<header><div class="evenement-drapeau">{flag.group()}</div>'
            f'<p class="evenement-titre">{title}</p>'
            f'<div class="evenement-icones">{icons}</div></header>'
            f'<div class="evenement-corps"><div class="evenement-texte">{paragraphs}</div>'
            f'<div class="evenement-image">{cells[2]}{caption}</div></div></article>'
        )

    return re.sub(r"<table class=['\"]tabular['\"][^>]*>(?:(?!</table>).)*</table>", event, text,
                  flags=re.DOTALL)


def validate_links(output):
    files = [*output.glob("*.html"), *(output / "permalink").glob("*.html")]
    pages = {path: parse_page(path.read_text(encoding="utf-8")) for path in files}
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
    parser.add_argument("--animation-cache", type=Path,
                        help="Répertoire conservant les animations SVG déjà générées")
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        parser.error(f"Le répertoire de sortie existe déjà : {output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cours-bia-html-") as temp:
        work = Path(temp) / "source"
        staging = Path(temp) / "result"
        shutil.copytree(ROOT, work, ignore=shutil.ignore_patterns(".git", ".cache", "__pycache__", "html-output"))
        env = os.environ.copy()
        env["PATH"] = str(work / HTML_DIR) + os.pathsep + env["PATH"]
        prepare_bounds(work, env)
        instrument_source = work / "01-EtudeAeronefs/05-Instrumentation.tex"
        source = instrument_source.read_text(encoding="utf-8")
        instrument_source.write_text(mark_instrument_pictures(source), encoding="utf-8")
        try:
            make_html(work, env)
        finally:
            instrument_source.write_text(source, encoding="utf-8")
        make_instrument_figures(work, env)
        cache = animation_cache.AnimationCache(args.animation_cache.resolve()) if args.animation_cache else None
        animations = make_animations(work, env, cache)
        staging.mkdir()
        assemble(work, staging, animations, env)
        shutil.move(str(staging), output)
    print(f"Version HTML créée : {output / 'index.html'}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, subprocess.CalledProcessError, ET.ParseError) as error:
        print(f"Erreur : {error}", file=sys.stderr)
        sys.exit(1)
