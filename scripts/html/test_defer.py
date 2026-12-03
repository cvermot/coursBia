import contextlib
import io
from pathlib import Path
import tempfile
import unittest

import defer


class DeferTests(unittest.TestCase):
    def test_only_animations_above_threshold_are_deferred(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "animations").mkdir()
            (root / "animations/animation-1.svg").write_bytes(b"x" * 100)
            (root / "animations/animation-2.svg").write_bytes(b"x" * 5000)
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
            self.assertIn("data-animation='animations/animation-2.svg' data-taille='5000'", text)
            self.assertIn('style="aspect-ratio: 3 / 2; --animation-width: 20rem"', text)
            self.assertIn("(0,0 Mo)", text)
            self.assertIn("animation-1.svg : 0,0 Mo (chargement automatique)", output.getvalue())
            self.assertIn("1 animation(s) différée(s) sur 2", output.getvalue())

    def test_threshold_zero_defers_everything_and_missing_file_fails(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "index.html").write_text("<object data='animations/a.svg'></object>", encoding="utf-8")
            with self.assertRaises(FileNotFoundError):
                defer.defer_animations(root, 0)
            (root / "animations").mkdir()
            (root / "animations/a.svg").write_bytes(b"x")
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(defer.defer_animations(root, 0), ["animations/a.svg"])


if __name__ == "__main__":
    unittest.main()
