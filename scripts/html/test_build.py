import tempfile
import unittest
from pathlib import Path

import build


class HtmlBuildTests(unittest.TestCase):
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
