import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import build


class HtmlBuildTests(unittest.TestCase):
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
                '<svg xmlns="http://www.w3.org/2000/svg"><image href="image.png"/></svg>',
                encoding="utf-8",
            )
            (work / "image.png").write_bytes(b"image")
            target = output / "animations" / "figure.svg"
            build.copy_svg_dependencies(work / "figure.svg", target, work, output, set())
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
