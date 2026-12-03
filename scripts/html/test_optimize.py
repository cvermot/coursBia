import contextlib
import io
import json
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET
import zlib

import optimize


def png_chunk(kind, data):
    return (struct.pack(">I", len(data)) + kind + data
            + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff))


def png_bytes(animated=False):
    header = png_chunk(b"IHDR", struct.pack(">IIBBBBB", 64, 64, 8, 6, 0, 0, 0))
    pixels = b"".join(b"\0" + b"\x20\x60\xa0\x80" * 64 for _ in range(64))
    animation = png_chunk(b"acTL", struct.pack(">II", 1, 0)) if animated else b""
    return (b"\x89PNG\r\n\x1a\n" + header + animation
            + png_chunk(b"tEXt", b"Comment\0Illustration")
            + png_chunk(b"IDAT", zlib.compress(pixels, 0)) + png_chunk(b"IEND", b""))


class OptimizeTests(unittest.TestCase):
    def test_retains_original_when_output_grows_or_fails(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "image.jpg"
            original = b"\xff\xd8\xfforiginal"
            path.write_bytes(original)
            path.chmod(0o644)

            def transform(command, **kwargs):
                Path(command[command.index("-outfile") + 1]).write_bytes(b"larger than original")

            with patch("optimize.subprocess.run", side_effect=transform):
                self.assertEqual(optimize.optimize_file(path, "raster"), (len(original), len(original)))
            self.assertEqual(path.read_bytes(), original)
            with patch("optimize.subprocess.run", side_effect=subprocess.CalledProcessError(1, "jpegtran")):
                with self.assertRaises(subprocess.CalledProcessError):
                    optimize.optimize_file(path, "raster")
            self.assertEqual(path.read_bytes(), original)
            self.assertEqual(list(path.parent.iterdir()), [path])

    def test_animated_png_is_not_modified(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "animated.png"
            data = png_bytes(animated=True)
            path.write_bytes(data)
            with patch("optimize.subprocess.run") as run:
                self.assertEqual(optimize.optimize_file(path, "raster"), (len(data), len(data)))
                run.assert_not_called()
            self.assertEqual(path.read_bytes(), data)

    def test_detects_actual_image_format_instead_of_extension(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "image.png"
            path.write_bytes(b"\xff\xd8\xffjpeg")
            self.assertEqual(optimize.image_type(path), "jpeg")
            path.write_bytes(b"not an image")
            with self.assertRaisesRegex(RuntimeError, "Format d'image inconnu"):
                optimize.image_type(path)

    @unittest.skipUnless(shutil.which("optipng"), "OptiPNG est nécessaire")
    def test_png_is_recompressed_and_metadata_is_retained(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "image.png"
            path.write_bytes(png_bytes())
            path.chmod(0o644)
            before, after = optimize.optimize_file(path, "raster")
            self.assertLess(after, before)
            self.assertIn(b"Comment\0Illustration", path.read_bytes())
            self.assertEqual(path.stat().st_mode & 0o777, 0o644)

    @unittest.skipUnless(shutil.which("node") and (optimize.HERE / "node_modules/.bin/svgo").is_file(),
                         "SVGO est nécessaire")
    def test_svg_batches_preserve_ids_references_and_script(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, result = root / "in.svg", root / "out.svg"
            groups = []
            for number in range(4):
                paths = "".join(
                    "<path d='M0 0 L123.456 789.123 C55 66 77 88 99 100 Z' fill='red'/>"
                    for _ in range(12))
                groups.append(f"<defs>\n<g class='xform' id='_obj{number}'>{paths}</g>\n</defs>\n")
            text = ("<svg xmlns='http://www.w3.org/2000/svg' "
                    "xmlns:xlink='http://www.w3.org/1999/xlink'>\n"
                    + "".join(groups)
                    + "<script><![CDATA[var message = 'unchanged';]]></script>\n</svg>")
            source.write_text(text, encoding="utf-8")
            with patch("optimize.MAX_BATCH", 1900):
                optimize.optimize_svg(source, result)
            tree = ET.parse(result).getroot()
            ns = "{http://www.w3.org/2000/svg}"
            href = "{http://www.w3.org/1999/xlink}href"
            ids = [node.get("id") for node in tree.iter() if node.get("id")]
            self.assertEqual(len(ids), len(set(ids)))
            for number in range(4):
                self.assertIn(f"_obj{number}", ids)
            self.assertGreaterEqual(sum(value.startswith("bia-reuse-") for value in ids), 2)
            refs = [node.get(href)[1:] for node in tree.iter(ns + "use") if node.get(href)]
            self.assertTrue(refs)
            self.assertTrue(set(refs) <= set(ids))
            self.assertIn("var message = 'unchanged';", tree.find(ns + "script").text)
            self.assertLess(result.stat().st_size, source.stat().st_size)
            unmerged = root / "unmerged.svg"
            with patch("optimize.MAX_BATCH", 1900), patch("optimize.MERGE_BATCH", 1):
                optimize.optimize_svg(source, unmerged)
            self.assertLess(result.stat().st_size, unmerged.stat().st_size)

    def test_rejects_conflicting_ids_and_styles(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp) / "in.svg"
            result = Path(temp) / "out.svg"
            source.write_text("<svg><path id='bia-reuse-0-0'/></svg>", encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "Identifiant SVGO"):
                optimize.optimize_svg(source, result)
            source.write_text("<svg>\n<style>path { fill:red }</style>\n</svg>", encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "Feuille de style"):
                optimize.optimize_svg(source, result)

    def test_directory_reports_every_file_and_total(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "a.jpg").write_bytes(b"1234")
            (root / "b.jpeg").write_bytes(b"12345")
            with patch("optimize.optimize_file", side_effect=[(4, 2), (5, 5)]):
                with contextlib.redirect_stdout(io.StringIO()) as output:
                    result = optimize.optimize_directory(root, "raster")
            self.assertEqual(result, {"before": 9, "after": 7, "files": 2})
            self.assertIn("a.jpg : 4 → 2 octets (50.00 %)", output.getvalue())
            self.assertIn("Total raster (2 fichiers) : 9 → 7 octets (22.22 %)", output.getvalue())

    def test_summary_includes_unmodified_archive_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for kind, before, after in (("svg", 30, 10), ("raster", 20, 15)):
                (root / f"{kind}.json").write_text(json.dumps(
                    {"before": before, "after": after, "files": 1}), encoding="utf-8")
            html = root / "html"
            html.mkdir()
            (html / "fichier").write_bytes(b"x" * 100)
            with patch.object(sys, "argv", ["optimize.py", "total", str(root), "--html", str(html)]):
                with contextlib.redirect_stdout(io.StringIO()) as output:
                    optimize.main()
            self.assertIn("Total optimisé (2 fichiers) : 50 → 25 octets (50.00 %)", output.getvalue())
            self.assertIn("Total archive (1 fichiers) : 125 → 100 octets (20.00 %)", output.getvalue())


if __name__ == "__main__":
    unittest.main()
