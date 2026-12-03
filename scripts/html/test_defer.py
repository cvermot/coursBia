import contextlib
import io
from pathlib import Path
import tempfile
import unittest
import xml.etree.ElementTree as ET

import defer


ANIMATION = """<svg xmlns="http://www.w3.org/2000/svg"
 xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10">
 <defs><path id="shared" d="M0 0h1"/><path id="unused" d="M0 0h9"/>
 <g id="first"><use xlink:href="#shared"/><image xlink:href="image.png"/></g>
 <g id="second"><path d="M0 0h5"/></g></defs>
 <g class="ocg" id="_2.0"><use xlink:href="#first"/></g>
 <g class="ocg" id="_2.1" visibility="hidden"><use xlink:href="#second"/></g>
 <defs><script>doSomething()</script></defs>
 </svg>"""


class DeferTests(unittest.TestCase):
    def test_only_animations_above_threshold_are_deferred(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "animations").mkdir()
            (root / "animations/animation-1.svg").write_bytes(b"x" * 100)
            (root / "animations/animation-2.svg").write_text(ANIMATION + " " * 5000, encoding="utf-8")
            (root / "animations/image.png").write_bytes(b"png content")
            page = root / "index.html"
            page.write_text(
                "<div class='animateinline'><object data='animations/animation-1.svg' "
                "type='image/svg+xml' style=\"aspect-ratio: 2 / 1\">Animation indisponible</object></div>"
                "<div class='animateinline'><object data='animations/animation-2.svg' "
                "type='image/svg+xml' style=\"aspect-ratio: 3 / 2; --animation-width: 20rem\">"
                "Animation indisponible</object></div>", encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()) as output:
                self.assertEqual(defer.defer_animations(root, 1000), ["animations/animation-2.svg"])
            text = page.read_text(encoding="utf-8")
            self.assertIn("<object data='animations/animation-1.svg'", text)
            self.assertNotIn("animation-2.svg' type", text)
            self.assertIn("data-animation='animations/animation-2.svg' data-taille=", text)
            self.assertIn("src='animations/animation-2-apercu.svg'", text)
            self.assertIn('style="aspect-ratio: 3 / 2; --animation-width: 20rem"', text)
            self.assertIn("(0,0 Mo)", text)
            self.assertIn("animation-1.svg : 0,0 Mo (chargement automatique)", output.getvalue())
            self.assertIn("1 animation(s) différée(s) sur 2", output.getvalue())
            self.assertFalse((root / "animations/animation-1-apercu.svg").exists())
            preview = ET.parse(root / "animations/animation-2-apercu.svg").getroot()
            serialized = ET.tostring(preview, encoding="unicode")
            self.assertIn('id="_2.0"', serialized)
            self.assertIn('id="first"', serialized)
            self.assertIn('id="shared"', serialized)
            self.assertIn("data:image/png;base64,cG5nIGNvbnRlbnQ=", serialized)
            for absent in ('id="_2.1"', 'id="second"', 'id="unused"', "doSomething"):
                self.assertNotIn(absent, serialized)

    def test_threshold_zero_defers_everything_and_missing_file_fails(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "index.html").write_text("<object data='animations/a.svg'></object>", encoding="utf-8")
            with self.assertRaises(FileNotFoundError):
                defer.defer_animations(root, 0)
            (root / "animations").mkdir()
            (root / "animations/a.svg").write_text(ANIMATION, encoding="utf-8")
            (root / "animations/image.png").write_bytes(b"png content")
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(defer.defer_animations(root, 0), ["animations/a.svg"])

    def test_invalid_animation_fails_explicitly(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "animation.svg"
            path.write_text('<svg xmlns="http://www.w3.org/2000/svg"/>', encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Première image"):
                defer.make_preview(path)

    def test_missing_definition_fails_explicitly(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "animation.svg"
            path.write_text(ANIMATION.replace('id="shared"', 'id="other"'), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Définitions SVG manquantes.*shared"):
                defer.make_preview(path)


if __name__ == "__main__":
    unittest.main()
