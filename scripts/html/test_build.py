import html
import os
import re
import shutil
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import xml.etree.ElementTree as ET

import build


class HtmlBuildTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("make4ht") and shutil.which("kpsewhich"),
                         "TeX4ht et morse-simple sont nécessaires")
    def test_fiche_permalinks_and_references_target_section_headings(self):
        if subprocess.run(["kpsewhich", "morse-simple.sty"], capture_output=True).returncode:
            self.skipTest("morse-simple est nécessaire")
        files = ("tableauDesUnites", "tableauAlphabetRadio", "codeMorse")
        labels = ("annexe:fiche:unites", "annexe:fiche:alphabetRadio", "annexe:fiche:morse")
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        inputs = [next(line.strip() for line in source.splitlines()
                       if rf"\input{{Annexes/{name}.tex}}" in line) for name in files]
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "Annexes").mkdir()
            for name in files:
                shutil.copy2(build.ROOT / "Annexes" / f"{name}.tex", root / "Annexes")
            (root / "cours.tex").write_text(
                "\\documentclass{report}\n\\usepackage{hyperref,caption,morse-simple,longtable,array}\n"
                "\\newcommand{\\anglais}[1]{(#1)}\n"
                "\\newcolumntype{L}[1]{>{\\raggedright}m{#1}}\n"
                "\\begin{document}\n"
                "Voir \\ref{annexe:fiche:morse} \\nameref{annexe:fiche:morse}.\n"
                "\\appendix\\chapter{Fiches pratiques}\n"
                + "\n".join(inputs) + "\n\\end{document}\n", encoding="utf-8")
            command = ["make4ht", "-l", "-j", "index", "-f", "html5",
                       "cours.tex", "2,mathml,svg"]
            for _ in range(2):
                result = subprocess.run(command, cwd=root, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            pages = {path.name: path.read_text(encoding="utf-8") for path in root.glob("index*.html")}
            output = root / "out"
            output.mkdir()
            build.write_permalinks(root, pages, output)
            for label, title in zip(labels, ("Tableau des unités", "alphabet radio", "Le code morse")):
                redirect = (output / "permalink" / f"{build.permalink_name(label)}.html").read_text()
                target = re.search(r'url=\.\./([^#"]+)#([^"]+)', redirect)
                self.assertIsNotNone(target, label)
                page, anchor = target.groups()
                headings = re.findall(r"<h\d\b[^>]*>.*?</h\d>", pages[page], re.DOTALL)
                self.assertTrue(any(anchor in build.parse_page(h).ids and title in h
                                    for h in headings), label)
            self.assertRegex(pages["index.html"], r"href=['\"]indexap1\.html#le-code-morse['\"]>A\.3")
            self.assertRegex(pages["index.html"], r"href=['\"]indexap1\.html#le-code-morse['\"]>Le code morse")

    @unittest.skipUnless(shutil.which("make4ht") and shutil.which("kpsewhich"),
                         "TeX4ht et morse-simple sont nécessaires")
    def test_morse_in_table_keeps_distinct_dits_and_dahs(self):
        package = subprocess.run(["kpsewhich", "morse-simple.sty"], capture_output=True, text=True)
        if package.returncode:
            self.skipTest("morse-simple est nécessaire")
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        definitions = "\n".join(next(line for line in source.splitlines()
                                     if line.startswith(r"\renewcommand{\%s}" % name))
                                for name in ("cwDit", "cwDah"))
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copy2(build.ROOT / "Annexes/codeMorse.tex", root / "codeMorse.tex")
            (root / "morse.tex").write_text(
                "\\documentclass{article}\n\\usepackage{morse-simple,longtable,array}\n"
                "\\newcolumntype{L}[1]{>{\\raggedright}m{#1}}\n"
                "\\ifdefined\\HCode\n" + definitions + "\n\\fi\n"
                "\\begin{document}\n\\input{codeMorse.tex}\n\\end{document}\n",
                encoding="utf-8")
            result = subprocess.run(["make4ht", "-l", "-j", "morse", "-f", "html5",
                                     "morse.tex", "2,mathml,svg"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            pages = "".join(path.read_text(encoding="utf-8") for path in root.glob("morse*.html"))
            text = html.unescape(re.sub(r"<[^>]*>", "", pages))
            self.assertIn("·−", text)  # A
            self.assertIn("−···", text)  # B
            self.assertIn("·−−−−", text)  # 1

    @unittest.skipUnless(shutil.which("make4ht"), "TeX4ht est nécessaire")
    def test_title_and_html_preface_compile_without_maketitle(self):
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        title_config = source.split(r"\begin{document}", 1)[1].split(r"\ifdefined\versionHtml", 1)[0]
        preface = next(line.strip() for line in source.splitlines()
                       if "je suis ouvert à toutes les critiques" in line)
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "cours.tex").write_text(
                "\\documentclass{report}\n\\usepackage{hyperref}\n"
                "\\title{Un autre titre}\n\\def\\versionHtml{}\n\\begin{document}\n"
                + title_config + "\n" + preface
                + "\n\\chapter{Chapitre de test}\nContenu.\n\\end{document}\n",
                encoding="utf-8")
            command = ["make4ht", "-l", "-j", "cours", "-f", "html5", "cours.tex", "2,mathml,svg"]
            for _ in range(2):
                result = subprocess.run(command, cwd=root, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            index = (root / "cours.html").read_text(encoding="utf-8")
            chapter = (root / "coursch1.html").read_text(encoding="utf-8")
            self.assertIn("<title>Un autre titre</title>", index)
            self.assertIn("Alternativement", index)
            self.assertIn("<title>1 Chapitre de test</title>", chapter)

    @unittest.skipUnless(shutil.which("lualatex"), "LuaLaTeX est nécessaire")
    def test_preface_compiles_in_pdf_without_html_flag(self):
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        preface = next(line.strip() for line in source.splitlines()
                       if "je suis ouvert à toutes les critiques" in line)
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "cours.tex").write_text(
                "\\documentclass{report}\n\\usepackage{hyperref}\n\\begin{document}\n"
                + preface + "\n\\end{document}\n", encoding="utf-8")
            result = subprocess.run(["lualatex", "-interaction=nonstopmode", "-halt-on-error", "cours.tex"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue((root / "cours.pdf").is_file())

    @unittest.skipUnless(shutil.which("make4ht"), "TeX4ht est nécessaire")
    def test_align_mathml_has_separate_rows_and_preserves_surrounding_text(self):
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        html_tag = source.split(r"\makeatletter", 1)[1].split(r"\makeatother", 1)[0]
        thesis = (build.ROOT / "phdthesis.sty").read_text(encoding="utf-8")
        pdf_tag = next(line for line in thesis.splitlines() if line.startswith(r"\def\tagform@"))
        aerostation = (build.ROOT / "04-Aerodynamique/03-Aerostation.tex").read_text(encoding="utf-8")
        course_aligns = re.findall(r"\\begin\{align\}.*?\\end\{align\}", aerostation, re.DOTALL)
        self.assertEqual(len(course_aligns), 2)
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "align.tex").write_text(
                r"\documentclass{article}" "\n"
                r"\usepackage{amsmath,fancybox}" "\n"
                r"\makeatletter" "\n" + pdf_tag + "\n"
                r"\ifdefined\HCode" "\n" + html_tag + "\n" r"\fi" "\n"
                r"\makeatother" "\n"
                r"\begin{document}" "\n"
                r"Avant.\begin{align}F &= a+b\label{eq:test}\\ &= c\notag\\ &= d\end{align}" "\n"
                r"Après, voir \eqref{eq:test}." "\n"
                r"\begin{align*}x &= y & a &= b\\ &= z & c &= d\end{align*}" "\n"
                + "\nEntre deux exemples.\n".join(course_aligns) + "\n"
                r"\end{document}", encoding="utf-8")
            command = ["make4ht", "-l", "-f", "html5", "align.tex", "2,mathml,svg"]
            for _ in range(2):
                result = subprocess.run(command, cwd=root, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            text = (root / "align.html").read_text(encoding="utf-8")
            tables = re.findall(r"<math display='block'>.*?</math>", text, re.DOTALL)
            self.assertEqual(len(tables), 4)
            for table, count in zip(tables, (3, 2, 3, 3)):
                xml = ET.fromstring(table)
                rows = xml.findall(".//mtr")
                self.assertEqual(len(rows), count)
                self.assertTrue(all(len(row.findall("mtd")) >= 2 for row in rows))
                self.assertFalse(any(row.findall("mtr") for row in rows))
            self.assertGreaterEqual(len(ET.fromstring(tables[1]).findall(".//mtr")[0].findall("mtd")), 4)
            self.assertEqual(tables[0].count("class='maketag'"), 2)
            self.assertIn("Après", text[text.index(tables[0]) + len(tables[0]):])
            self.assertIn("x1-2r1", tables[0])
            self.assertIn("href='#x1-2r1'", text)

    @unittest.skipUnless(shutil.which("make4ht") and shutil.which("extractbb"),
                         "TeX4ht et extractbb sont nécessaires")
    def test_motor_comparison_table_is_not_rotated_in_html(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "Annexes").mkdir()
            shutil.copy2(build.ROOT / "Annexes/comparaisonMoteurTurbopropReacteur.tex",
                         root / "Annexes/comparaisonMoteurTurbopropReacteur.tex")
            images = root / "01-EtudeAeronefs/img"
            images.mkdir(parents=True)
            for name in ("Piper_PA-34.jpg", "Pilatus_PC-6.jpg", "Cessna_Citation_Mustang.jpg",
                         "IO360.jpg", "PT6A.jpg", "PW615.jpg"):
                shutil.copy2(build.ROOT / "01-EtudeAeronefs/img" / name, images / name)
                subprocess.run(["extractbb", "-x", str(images.relative_to(root) / name)],
                               cwd=root, check=True, capture_output=True)
            (root / "table.tex").write_text(r"""
\documentclass{article}
\usepackage{graphicx,float,pdflscape}
\newcommand{\legende}[2]{\caption{#1}}
\begin{document}
\input{Annexes/comparaisonMoteurTurbopropReacteur.tex}
\end{document}
""", encoding="utf-8")
            result = subprocess.run(["make4ht", "-l", "-f", "html5", "-m", "draft",
                                     "table.tex", "2,mathml,svg"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            text = "".join(path.read_text(encoding="utf-8") for path in root.glob("table*.html"))
            self.assertIn("class='comparaison-moteurs'", text)
            self.assertNotIn("rotatebox", text)
            self.assertEqual(text.count("<img "), 6)
            self.assertIn("139 kg", text)
            self.assertIn("150 L/h", text)

    @unittest.skipUnless(shutil.which("make4ht"), "TeX4ht est nécessaire")
    def test_encadre_keeps_paragraphs_and_figures_inside_content(self):
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        definition = next(line for line in source.splitlines()
                          if line.startswith(r"\renewcommand{\createbox}"))
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "encadre.tex").write_text(
                r"\documentclass{article}" "\n"
                r"\newcommand{\createbox}[3]{}" "\n"
                + definition + "\n"
                r"\begin{document}" "\n"
                r"\createbox{Premier paragraphe.\par Deuxième paragraphe."
                r"\begin{figure}\caption{Illustration}\end{figure}}{red}{}" "\n"
                r"\end{document}", encoding="utf-8")
            result = subprocess.run(["make4ht", "-l", "-f", "html5", "encadre.tex", "2,mathml,svg"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            html = (root / "encadre.html").read_text(encoding="utf-8")
            start = html.index("<aside class='encadre red'>")
            end = html.index("</aside>", start)
            content = html[start:end]
            self.assertIn("class='encadre-contenu'", content)
            self.assertIn("Deuxième paragraphe", content)
            self.assertIn("Illustration", content)

    @unittest.skipUnless(shutil.which("make4ht") and shutil.which("lualatex"),
                         "TeX4ht et LuaLaTeX sont nécessaires")
    def test_html_and_animation_extraction_share_release_flags(self):
        source = (build.ROOT / "CoursBIA_complet.tex").read_text(encoding="utf-8")
        preamble = source.split(r"\usepackage{ae,lmodern}", 1)[0]
        document = (preamble + r"""
\begin{document}
\ifdefined\versionHtml\typeout{VERSION-HTML-OUI}\else\typeout{VERSION-HTML-NON}\fi
\ifdefined\activerrelease\typeout{RELEASE-OUI}\else\typeout{RELEASE-NON}\fi
\ifdefined\versionHtml\else Page de titre PDF uniquement.\fi
\ifdefined\activerrelease\else Contenu de travail uniquement.\fi
\end{document}
""")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "scripts/html").mkdir(parents=True)
            shutil.copy2(build.ROOT / "scripts/html/flags.tex", root / "scripts/html/flags.tex")
            (root / "flags-test.tex").write_text(document, encoding="utf-8")
            cases = (
                (["make4ht", "-l", "-f", "html5", "flags-test.tex", "2,mathml,svg"], True, True),
                (["lualatex", "-interaction=nonstopmode", "-halt-on-error",
                  r"\def\biaSVGextract{}\input{flags-test.tex}"], True, True),
                (["lualatex", "-interaction=nonstopmode", "-halt-on-error",
                  "flags-test.tex"], False, False),
                (["lualatex", "-interaction=nonstopmode", "-halt-on-error",
                  r"\def\activerrelease{}\input{flags-test.tex}"], False, True),
            )
            for command, html_version, release in cases:
                result = subprocess.run(command, cwd=root, capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                log = (root / "flags-test.log").read_text(encoding="utf-8", errors="replace")
                self.assertIn(f"VERSION-HTML-{'OUI' if html_version else 'NON'}", log)
                self.assertIn(f"RELEASE-{'OUI' if release else 'NON'}", log)
                if command[0] == "make4ht":
                    html = (root / "flags-test.html").read_text(encoding="utf-8")
                    self.assertNotIn("Page de titre PDF uniquement", html)
                    self.assertNotIn("Contenu de travail uniquement", html)

    @unittest.skipUnless(shutil.which("mutool"), "MuPDF est nécessaire")
    def test_pdf_conversion_preserves_detail_for_small_and_large_pages(self):
        converter = build.ROOT / "scripts/html/pdf2svg"
        sources = [
            ("01-EtudeAeronefs/img/instruments/compteTour.pdf", 1200),
            ("02-Navigation/img/altimetrieQnh1000hPaAvecStd.pdf", 2000),
        ]
        with tempfile.TemporaryDirectory() as temp:
            for number, (source, minimum) in enumerate(sources):
                requested = Path(temp) / f"figure-{number}.svg"
                subprocess.run([str(converter), str(build.ROOT / source), str(requested)],
                               check=True, capture_output=True)
                with requested.with_suffix(".png").open("rb") as image:
                    header = image.read(24)
                self.assertEqual(header[:8], b"\x89PNG\r\n\x1a\n")
                self.assertGreaterEqual(max(struct.unpack(">II", header[16:24])), minimum)

    def test_toc_deduplication_preserves_anchors_and_navigation_levels(self):
        source = (
            '<div class="tableofcontents">'
            '<span class="likechapterToc"><a href="intro.html#a" id="keep">Table</a></span>'
            '<br /><span class="chapterToc"><a href="intro.html#b">Table</a></span>'
            '<br /><span class="appendixToc">A <a href="annexe.html#a">Annexe</a></span>'
            '<br /><span class="sectionToc">A.1 <a href="annexe.html#s">Section</a></span>'
            '<br /><span class="subsectionToc">A.1.1 <a href="annexe.html#sub">Détail</a></span>'
            '</div>'
        )
        result = build.deduplicate_toc(source)
        page = build.parse_page(result)
        self.assertIn("keep", page.ids)
        self.assertEqual(page.toc, [
            ("intro.html#b", "Table", 1),
            ("annexe.html#a", "A Annexe", 1),
            ("annexe.html#s", "A.1 Section", 2),
            ("annexe.html#sub", "A.1.1 Détail", 3),
        ])
        header, _ = build.navigation(page.toc[:3], "annexe.html")
        self.assertIn('href="annexe.html#s"', header)
        self.assertNotIn("#sub", header)

    def test_menu_nests_headings_down_to_paragraphs_with_toggle_buttons(self):
        page = build.parse_page(
            "<h2 class='chapterHead' id='c'><span class='titlemark'>Chapitre 1</span><br />Titre</h2>"
            "<h3 class='sectionHead' id='s'>1.1 Section</h3>"
            "<h5 class='subsubsectionHead' id='d'>1.1.1.1 Détail</h5>"
            "<p><span class='paragraphHead' id='p'><span class='titlemark'>1.1.1.1.1</span> "
            "<a id='x'></a>Paragraphe</span></p>"
        )
        self.assertEqual(page.headings, [
            ("c", 1, "Chapitre 1 Titre"), ("s", 2, "1.1 Section"),
            ("d", 4, "1.1.1.1 Détail"), ("p", 5, "1.1.1.1.1 Paragraphe"),
        ])
        toc = [("ch.html#c", "1 Titre", 1), ("ch.html#s", "1.1 Section", 2)]
        entries = build.menu_entries({"ch.html": page}, toc)
        self.assertEqual([level for _, _, level in entries], [1, 2, 4, 5])
        menu = build.menu_html(entries, "ch.html")
        self.assertEqual(menu.count('class="deplier"'), 3)
        self.assertIn('aria-expanded="true" aria-label="Afficher les sous-parties de 1 Titre">−</button>'
                      '<a href="ch.html#c" aria-current="page">', menu)
        self.assertIn('aria-expanded="false" aria-label="Afficher les sous-parties de 1.1 Section">+', menu)
        self.assertEqual(menu.count(" hidden>"), 2)
        self.assertIn('<li class="niveau-5"><a href="ch.html#p">1.1.1.1.1 Paragraphe</a></li>', menu)

    def test_permalinks_redirect_to_the_current_location_of_each_label(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            work, output = root / "work", root / "out"
            work.mkdir()
            output.mkdir()
            (work / "index.aux").write_text(
                "\\newlabel{chap:etudeAeronef:reglageMelange}{{\\rEfLiNK{x6-60}{1.2}}{3}}\n"
                "\\newlabel{annexe::tableau}{{\\rEfLiNK{x9-1}{A}}{4}}\n"
                "\\newlabel{sans-lien}{{1}{2}}\n", encoding="utf-8")
            pages = {"index.html": "<a id='x9-1'></a>", "indexch1.html": "<a id='x6-60'></a>"}
            build.write_permalinks(work, pages, output)
            redirect = (output / "permalink/chap-etudeAeronef-reglageMelange.html").read_text(encoding="utf-8")
            self.assertIn('content="0; url=../indexch1.html#x6-60"', redirect)
            self.assertIn("url=../index.html#x9-1", (output / "permalink/annexe--tableau.html").read_text())
            self.assertFalse((output / "permalink/sans-lien.html").exists())
            index = (output / "permalink/index.html").read_text(encoding="utf-8")
            self.assertIn("annexe::tableau", index)
            (output / "index.html").write_text("<html><head></head><body><a id='x9-1'></a></body></html>", encoding="utf-8")
            (output / "indexch1.html").write_text("<html><head></head><body><a id='x6-60'></a></body></html>", encoding="utf-8")
            build.add_tracking(output)
            for path in output.rglob("*.html"):
                page = path.read_text(encoding="utf-8")
                self.assertEqual(page.count(build.GOATCOUNTER), 1, str(path))
                self.assertLess(page.index(build.GOATCOUNTER), page.index("</head>"), str(path))
            build.validate_links(output)
            (work / "index.aux").write_text(
                "\\newlabel{a:b}{{\\rEfLiNK{x9-1}{A}}{4}}\\newlabel{a-b}{{\\rEfLiNK{x9-1}{A}}{4}}",
                encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "en double"):
                build.write_permalinks(work, pages, root)

    def test_tracking_rejects_missing_or_ambiguous_html_head(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "index.html"
            for text in ("<html></html>", "<head></head><head></head>"):
                path.write_text(text, encoding="utf-8")
                with self.assertRaisesRegex(RuntimeError, "En-tête HTML absent ou ambigu"):
                    build.add_tracking(path.parent)

    def test_all_standalone_site_pages_include_tracking_in_head(self):
        docs = build.ROOT / "docs"
        for path in docs.rglob("*.html"):
            if any(part.startswith("_") for part in path.relative_to(docs).parts):
                continue
            text = path.read_text(encoding="utf-8")
            self.assertEqual(text.count(build.GOATCOUNTER), 1, str(path))
            self.assertLess(text.index(build.GOATCOUNTER), text.lower().index("</head>"), str(path))
        layout = (docs / "_layouts/default.html").read_text(encoding="utf-8")
        include = (docs / "_includes/head-custom.html").read_text(encoding="utf-8")
        self.assertIn("{% include head-custom.html %}", layout.split("</head>")[0])
        self.assertEqual(include.count(build.GOATCOUNTER), 1)

    def test_glossary_entries_use_the_correct_page(self):
        text = '<span class="chapterToc"><a href="figures.html#glossaire">Glossaire</a></span>'
        fixed = build.repair_glossary_toc(text, "glossaire.html#glossaire1")
        self.assertIn('href="glossaire.html#glossaire1"', fixed)

    def test_rewrites_only_converted_static_images(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "figure-.png").write_bytes(b"png")
            text = '<img src="figure-.svg"><img src="other.svg">'
            self.assertEqual(build.rewrite_static_images(text, root),
                             '<img src="figure-.png"><img src="other.svg">')

    def test_replaces_only_the_organisation_figure(self):
        source = ("<p id='organisation-de-lannee'><img alt='[Picture]' src='index0x.svg' /></p>"
                  "<p><img src='index1x.svg' /></p>")
        self.assertEqual(build.rewrite_organisation(source),
                         source.replace("index0x.svg", "organisation-html.png"))
        with self.assertRaisesRegex(RuntimeError, "organisation"):
            build.rewrite_organisation("<p id='organisation-de-lannee'>Figure absente</p>")

    @unittest.skipUnless(all(shutil.which(tool) for tool in ("lualatex", "mutool", "make4ht")),
                         "LuaLaTeX, TeX4ht et MuPDF sont nécessaires")
    def test_organisation_figure_preserves_accents(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in ("scripts/html/organisation.tex", "img/organisationAnnuelle.tex",
                         "tikzlibrarytimeline.code.tex"):
                destination = root / name
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(build.ROOT / name, destination)
            build.make_organisation_figure(root, os.environ.copy())
            text = subprocess.run(["mutool", "draw", "-q", "-F", "txt",
                                   str(root / "organisation-html.pdf"), "1"],
                                  check=True, capture_output=True, text=True).stdout
            for word in ("Déc", "Fév", "Rentrée", "Étude", "Météorologie",
                         "aérodynamique", "réglementation", "Vol simulé"):
                self.assertIn(word.lower(), text.lower())
            image = (root / "organisation-html.png").read_bytes()
            self.assertTrue(image.startswith(b"\x89PNG\r\n\x1a\n"))
            self.assertGreaterEqual(struct.unpack(">I", image[16:20])[0], 1200)
            (root / "figure.tex").write_text(
                r"""\documentclass{article}
\usepackage[T1]{fontenc}
\usepackage[french]{babel}
\usepackage{tikz}
\usepackage{fontawesome5}
\usepackage{float}
\begin{document}
\input{img/organisationAnnuelle.tex}
\end{document}
""", encoding="utf-8")
            result = subprocess.run(["make4ht", "-l", "-f", "html5", "-m", "draft",
                                     "figure.tex", "2,mathml,svg"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            html = (root / "figure.html").read_text(encoding="utf-8")
            self.assertIn("organisation-de-lannee", html)
            self.assertIn("src='organisation-html.png'", build.rewrite_organisation(html))

    def test_replaces_motorisation_diagram_without_changing_other_images(self):
        with tempfile.TemporaryDirectory() as temp:
            text = ('<p><img src="before.svg"></p>'
                    '<p id="comparaison-simplifiee-des-chaines-de-propulsion-thermique-et-electrique-source">'
                    '<img src="index7x.svg"></p><p><img src="after.svg"></p>')
            result = build.rewrite_static_images(text, Path(temp))
            self.assertIn('src="comparaison-html.png"', result)
            self.assertIn('src="before.svg"', result)
            self.assertIn('src="after.svg"', result)

    def test_marks_instruments_in_source_order_without_marking_comments(self):
        source = (r"% \begin{tikzpicture}\badin{1}\end{tikzpicture}" "\n"
                  r"\begin{tikzpicture}\altiHpa{1}{2}\end{tikzpicture}" "\n"
                  r"\begin{tikzpicture}\other{1}\end{tikzpicture}" "\n"
                  r"\begin{tikzpicture}\badin{1}\end{tikzpicture}")
        marked = build.mark_instrument_pictures(source)
        self.assertIn(r"\HCode{<!--biafigure1debut-->}\begin{tikzpicture}\altiHpa", marked)
        self.assertIn(r"\HCode{<!--biafigure2debut-->}\begin{tikzpicture}\badin", marked)
        self.assertEqual(marked.count("debut-->"), 2)

    @unittest.skipUnless(shutil.which("make4ht"), "TeX4ht est nécessaire")
    def test_instrument_markers_survive_tex4ht(self):
        source = (r"\begin{tikzpicture}\altiHpa{1}{2}\end{tikzpicture}" "\n"
                  r"\begin{tikzpicture}\badin{1}\end{tikzpicture}")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "figures.tex").write_text(
                r"\documentclass{article}" "\n"
                r"\usepackage[french]{babel}\usepackage{tikz}" "\n"
                r"\newcommand{\altiHpa}[2]{\draw (0,0) circle (1);}" "\n"
                r"\newcommand{\badin}[1]{\draw (0,0) circle (1);}" "\n"
                r"\begin{document}" "\n" + build.mark_instrument_pictures(source) + "\n"
                r"\end{document}", encoding="utf-8")
            subprocess.run(["make4ht", "-l", "-f", "html5", "figures.tex", "2,mathml,svg"],
                           cwd=root, check=True, capture_output=True, text=True)
            page = (root / "figures.html").read_text(encoding="utf-8")
            page += ('<p id="disposition-typique-dune-planche-de-bord-source">'
                     '<img src="index4x.svg"></p>')
            # TeX4ht names images after the job; the course uses the job name "index".
            page = page.replace("figures0x.svg", "index0x.svg").replace("figures1x.svg", "index1x.svg")
            with patch.object(build, "instrument_pictures", return_value=(["p"] * 2, "dashboard")):
                result = build.rewrite_instruments({"figures.html": page}, root)["figures.html"]
            self.assertIn("instruments-html/instrument-1.png", result)
            self.assertIn("instruments-html/instrument-2.png", result)

    def test_replaces_marked_instruments_across_pages_and_rejects_invalid_markers(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            pages = {
                "first.html": ('<p><!-- biafigure1debut --> <img src="index1x.svg">'
                               '<!-- biafigure1fin --></p><img src="index99x.svg">'
                               '<table><tr><td><!-- biafigure2debut --> <img src="index2x.svg">'
                               '<!-- biafigure2fin --></td></tr></table>'),
                "second.html": ('<table><tr><td><figure><!-- biafigure3debut -->'
                                '<img src="index3x.svg"><!-- biafigure3fin --></figure></td></tr></table>'
                                '<p id="disposition-typique-dune-planche-de-bord-source">'
                                '<img src="index4x.svg"></p>'),
            }
            with patch.object(build, "instrument_pictures", return_value=(["p"] * 3, "dashboard")):
                result = build.rewrite_instruments(pages, root)
                self.assertIn('src="instruments-html/instrument-1.png"', result["first.html"])
                self.assertIn('class="instrument-calage" src="instruments-html/instrument-2.png"', result["first.html"])
                self.assertIn('src="index99x.svg"', result["first.html"])
                self.assertIn('<img src="instruments-html/instrument-3.png"', result["second.html"])
                self.assertIn('src="instruments-html/instrument-4.png"', result["second.html"])
                self.assertNotIn("biafigure", "".join(result.values()))
                for broken in (
                    pages["first.html"].replace("biafigure2fin", "biafigure9fin"),
                    pages["first.html"].replace('<img src="index2x.svg">', ''),
                    pages["first.html"].replace("biafigure2", "biafigure1"),
                ):
                    with self.subTest(broken=broken):
                        with self.assertRaisesRegex(RuntimeError, "instrument"):
                            build.rewrite_instruments({**pages, "first.html": broken}, root)

    @unittest.skipUnless(shutil.which("make4ht"), "TeX4ht est nécessaire")
    def test_timeline_icons_keep_their_unicode_and_accessible_labels(self):
        names = ("AirBalloon", "Parachute", "Rocket", "SpaceStation", "Brevet",
                 "Trophy", "Militaire", "Green", "Female")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copy2(build.ROOT / "scripts/html/icones.tex", root / "icones.tex")
            source = (r"\documentclass{article}" + "\n"
                      + r'\newcommand{\fawsomeIcon}[2]{#2}\newcommand{\fawsomeIa}{\fawsomeIcon{"F544}{R}}' + "\n"
                      + "\n".join(r"\newcommand{\mdi" + name + "}{}" for name in names)
                      + "\n" + r"\ifdefined\HCode\input{icones.tex}\fi" + "\n"
                      + r"\begin{document}" + "\n"
                      + " ".join(r"\mdi" + name for name in names) + r" \fawsomeIa" + "\n"
                      + r"\end{document}")
            (root / "icons.tex").write_text(source, encoding="utf-8")
            result = subprocess.run(["make4ht", "-l", "-f", "html5", "icons.tex", "2,mathml,svg"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            text = (root / "icons.html").read_text(encoding="utf-8")
            for char, label in (("\U000f001c", "Aérostation"), ("\U000f029c", "Femmes"),
                                ("\U000f14de", "Conquête spatiale")):
                self.assertIn(char, text)
                self.assertIn(f"aria-label='{label}'", text)
            self.assertEqual(text.count("class='icone-mdi'"), len(names))
            self.assertIn("class='icone-fa'>\uf544", text)

    def test_glossary_page_numbers_become_links_to_occurrences(self):
        pages = {
            "a.html": "<p><a class='glossary' href='b.html#glo_aile'>aile</a> <a class='glossary' href='b.html#glo_aile'>aile</a></p>",
            "b.html": "<a id='glo_aile'></a><b>aile</b></dt><dd class='description'><p> Surface. 415, 420</p><div></div></dd>",
        }
        result = build.link_glossary_numbers(pages)
        self.assertIn("id='gref-aile-2'", result["a.html"])
        self.assertIn("<a href='a.html#gref-aile-1' title='Occurrence 1'>1</a>, <a href='a.html#gref-aile-2'", result["b.html"])
        self.assertNotIn("415", result["b.html"])

    def test_timeline_events_become_cards_with_caption_under_the_image(self):
        table = (
            "<table class='tabular' id='TBL-1'><tr>"
            "<td><div class='minipage'><figure><p><img src='drapeau.png'></p><figcaption>D.1</figcaption></figure>"
            "<p><span class='icone-mdi'>x</span></p></div></td>"
            "<td><div class='minipage'><strong>1903</strong> - <strong>Wright Flyer</strong>\n"
            "<p class='noindent'>Premier vol.</p><figure id='a'><figcaption>Légende</figcaption></figure></div></td>"
            "<td><div class='minipage'><figure><p><img src='flyer.jpg'></p></figure></div></td>"
            "</tr></table>"
        )
        legend = "<table class='tabular'><tr><td><div class='minipage'>a</div></td><td><div class='minipage'>b</div></td></tr></table>"
        result = build.restructure_timeline(table + legend)
        self.assertIn('<span class="evenement-date">1903</span> <span class="evenement-nom">Wright Flyer</span>', result)
        self.assertLess(result.index("flyer.jpg"), result.index("Légende"))
        self.assertIn("icone-mdi", result)
        self.assertTrue(result.endswith(legend))

    def test_restores_shared_svg_controls_and_rejects_missing_definitions(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            first, second = root / "animation-1.svg", root / "animation-2.svg"
            first.write_text(
                '<svg><defs><g class="xform" id="_obj1"><path d="M0 0"/></g></defs>'
                '<use href="#_obj1"/></svg>', encoding="utf-8",
            )
            second.write_text('<svg><use href="#_obj1"/></svg>', encoding="utf-8")
            build.restore_svg_definitions({1: first, 2: second})
            self.assertIn('id="_obj1"', second.read_text(encoding="utf-8"))
            second.write_text('<svg><use href="#absent"/></svg>', encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "absent"):
                build.restore_svg_definitions({1: first, 2: second})

    @unittest.skipUnless(
        all(shutil.which(tool) for tool in ("lualatex", "extractbb", "dvisvgm", "mutool", "gs")),
        "LuaLaTeX, dvisvgm, MuPDF et Ghostscript sont nécessaires",
    )
    def test_dashboard_frames_keep_size_and_instrument_layers(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copytree(build.ROOT, root, dirs_exist_ok=True,
                            ignore=shutil.ignore_patterns(".git", "__pycache__", "html-output"))
            instruments = root / "01-EtudeAeronefs/img/instruments"
            animation = instruments / "animationTdB.tex"
            animation_source = animation.read_text(encoding="utf-8")
            frames = r"\multiframe{386}{i=0+1}{\tdbImageVol{\i/5}}"
            self.assertIn(frames, animation_source)
            animation.write_text(
                animation_source.replace(
                    frames,
                    r"\tdbImageVol{0}\newframe\tdbImageVol{4}\newframe"
                    r"\tdbImageVol{42}\newframe\tdbImageVol{65}",
                ), encoding="utf-8",
            )
            course = root / "CoursBIA_complet.tex"
            preamble = course.read_text(encoding="utf-8").split(r"\begin{document}", 1)[0]
            course.write_text(preamble + r"""
\begin{document}
\dessinerTdBAnime
\begingroup\altiAnimReglageQnhHpa{4}{4000}{1013}{1026}\endgroup
\begingroup\altiHpaAnimChangementAlti{4}{0}{16000}{980}\endgroup
\end{document}
""", encoding="utf-8")
            (root / "instruments-html").mkdir()
            env = os.environ.copy()
            build.prepare_bounds(root, env)
            animations = build.make_animations(root, env)
            self.assertEqual(len(animations), 3)
            svg = ET.parse(animations[1]).getroot()
            ns = "{http://www.w3.org/2000/svg}"
            href = "{http://www.w3.org/1999/xlink}href"

            def board_transforms(node, parents=()):
                transforms = parents + ((node.get("transform"),) if node.get("transform") else ())
                if node.get("fill") == "#808080":
                    return transforms
                for child in node:
                    found = board_transforms(child, transforms)
                    if found:
                        return found
                return None

            transforms = []
            for number in range(4):
                frame = svg.find(f".//*[@id='_obj{number}']")
                self.assertIsNotNone(frame)
                transforms.append(board_transforms(frame))
                images = {image.get(href) for image in frame.iter(ns + "image")}
                for name in ("animation-ai-case.png", "animation-ai-face.png", "animation-alt-button.png"):
                    self.assertIn(f"instruments-html/{name}", images)
            self.assertIsNotNone(transforms[0])
            self.assertEqual(transforms, [transforms[0]] * 4)
            scale = re.search(r"scale\(([\d.]+),([\d.]+)\)", " ".join(transforms[0]))
            self.assertIsNotNone(scale)
            self.assertAlmostEqual(float(scale[1]), float(scale[2]))
            for number in (2, 3):
                altimeter = ET.parse(animations[number]).getroot()
                self.assertIn("instruments-html/animation-alt-button.png",
                              {image.get(href) for image in altimeter.iter(ns + "image")})
            output = root / "output"
            (output / "animations").mkdir(parents=True)
            for number, path in animations.items():
                build.copy_svg_dependencies(path, output / "animations" / f"animation-{number}.svg",
                                            root, output, set())
            for name in ("animation-ai-case.png", "animation-ai-face.png", "animation-alt-button.png"):
                self.assertTrue((output / "animations/instruments-html" / name).is_file())

    @unittest.skipUnless(
        all(shutil.which(tool) for tool in ("make4ht", "extractbb", "dvisvgm", "mutool")),
        "TeX4ht, dvisvgm et MuPDF sont nécessaires",
    )
    def test_composite_tikz_figure_contains_its_vector_pdf_layers(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            scripts = root / "scripts" / "html"
            scripts.mkdir(parents=True)
            for name in ("graphics.tex", "pgfbox.tex"):
                shutil.copy2(build.ROOT / "scripts" / "html" / name, scripts / name)
            source = build.ROOT / "01-EtudeAeronefs" / "img" / "instruments" / "alt"
            for name in ("alt_case.pdf", "alt_face_2.pdf"):
                shutil.copy2(source / name, root / name)
                subprocess.run(["extractbb", "-x", name], cwd=root, check=True, capture_output=True)
            (root / "figure.tex").write_text(
                r"""\documentclass{article}
\usepackage{tikz}
\pgfdeclareimage{face}{alt_face_2.pdf}
\pgfdeclareimage{case}{alt_case.pdf}
\ifdefined\HCode\input{scripts/html/graphics.tex}\fi
\begin{document}
\begin{tikzpicture}
\draw[red] (-3,-3) rectangle (3,3);
\node {\pgfbox[center,center]{\pgfuseimage{face}}};
\node {\pgfbox[center,center]{\pgfuseimage{case}}};
\end{tikzpicture}
\end{document}
""",
                encoding="utf-8",
            )
            result = subprocess.run(
                ["make4ht", "-l", "-f", "html5", "-m", "draft", "figure.tex", "2,mathml,svg"],
                cwd=root, env=os.environ.copy(), capture_output=True, text=True,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            svg = (root / "figure0x.svg").read_text(encoding="utf-8")
            self.assertGreater(svg.count("<path"), 20)
            self.assertNotIn(b"em: graph", (root / "figure.idv").read_bytes())

    def test_animation_size_limits_tall_images_without_distorting_them(self):
        style = build.animation_style(["0", "0", "100", "250"])
        self.assertIn("aspect-ratio: 100.0 / 250.0", style)
        self.assertIn("--animation-width: 11.2000rem", style)
        for bounds in ([], ["0", "0", "100", "0"], ["0", "0", "NaN", "1"]):
            with self.assertRaises(RuntimeError):
                build.animation_style(bounds)

    def test_extracts_chapters_and_resources(self):
        page = build.parse_page(
            '<span class="chapterToc">1 <a href="indexch1.html#debut">'
            'Étude <em>des aéronefs</em></a></span>'
            '<object data="animations/animation-1.svg"></object>'
        )
        self.assertEqual(page.chapters, [("indexch1.html#debut", "Étude des aéronefs")])
        self.assertEqual(page.resources, ["animations/animation-1.svg"])

    def test_rejects_missing_files_and_fragments(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "index.html").write_text('<a href="page.html#absent">Lien</a>', encoding="utf-8")
            (root / "page.html").write_text('<p id="present">Texte</p>', encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "ancre absente"):
                build.validate_links(root)
            (root / "page.html").unlink()
            with self.assertRaisesRegex(RuntimeError, "fichier absent"):
                build.validate_links(root)

    def test_repairs_a_citation_with_one_destination(self):
        pages = {
            "index.html": '<a href="#X0-image">[1]</a>',
            "bibliographie.html": '<dt id="X0-image">Source</dt>',
        }
        build.repair_links(pages)
        self.assertIn('href="bibliographie.html#X0-image"', pages["index.html"])

    def test_copies_svg_dependencies_relative_to_the_destination(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            work, output = root / "work", root / "output"
            work.mkdir()
            output.mkdir()
            (work / "figure.svg").write_text(
                '<svg xmlns="http://www.w3.org/2000/svg">'
                '<image href="image.png"/><image href="image.png"/></svg>',
                encoding="utf-8",
            )
            (work / "image.png").write_bytes(b"image")
            target = output / "animations" / "figure.svg"
            with patch("build.shutil.copy2", wraps=shutil.copy2) as copy:
                build.copy_svg_dependencies(work / "figure.svg", target, work, output, set())
                self.assertEqual(copy.call_count, 1)
            self.assertEqual((output / "animations" / "image.png").read_bytes(), b"image")

    def test_rejects_external_svg_dependencies(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "figure.svg"
            source.write_text(
                '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.org/a.png"/></svg>',
                encoding="utf-8",
            )
            with self.assertRaisesRegex(RuntimeError, "Ressource externe"):
                build.copy_svg_dependencies(source, source, root, root, set())


if __name__ == "__main__":
    unittest.main()
