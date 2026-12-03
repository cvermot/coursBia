from pathlib import Path
import struct
import tempfile
import unittest

import animation_cache


def dvi(pages, comment=b"TeX output 2026", font=b"\x00font"):
    data = bytearray(b"\xf7\x02" + struct.pack(">III", 25400000, 473628672, 1000))
    data += bytes([len(comment)]) + comment
    offsets, previous = [], -1
    for content in pages:
        offsets.append(len(data))
        data += b"\x8b" + b"\0" * 40 + struct.pack(">i", previous) + content + b"\x8c"
        previous = offsets[-1]
    post = len(data)
    data += b"\xf8" + struct.pack(">i", previous) + struct.pack(">III", 25400000, 473628672, 1000)
    data += struct.pack(">IIHH", len(pages) * 7, 99, 1, len(pages)) + font
    data += b"\xf9" + struct.pack(">I", post) + b"\x02" + b"\xdf" * 4
    return bytes(data)


class AnimationCacheTests(unittest.TestCase):
    def test_pages_ignore_date_and_other_pages_but_not_content_or_fonts(self):
        shared, pages = animation_cache.split_dvi(dvi([b"un", b"deux"]))
        self.assertEqual(pages, [b"un\x8c", b"deux\x8c"])
        other_shared, other = animation_cache.split_dvi(dvi([b"un", b"autre!"], comment=b"autre date"))
        self.assertEqual((other_shared, other[0]), (shared, pages[0]))
        self.assertNotEqual(other[1], pages[1])
        self.assertNotEqual(animation_cache.split_dvi(dvi([b"un"], font=b"\x00autre"))[0], shared)

    def test_keys_follow_referenced_files_and_fonts(self):
        with tempfile.TemporaryDirectory() as temp:
            work = Path(temp)
            image, font = work / "image.png", work / "police.otf"
            image.write_bytes(b"1")
            font.write_bytes(b"A")
            recorder = work / "animations.fls"
            recorder.write_text("INPUT image.png\nINPUT police.otf\nOUTPUT animations.dvi\n", encoding="utf-8")
            target = work / "animations.dvi"
            target.write_bytes(dvi([b"a image.png b", b"sans image"]))

            def keys():
                return animation_cache.page_keys(target, recorder, work, {})

            first = keys()
            self.assertEqual(first, keys())
            image.write_bytes(b"2")
            changed = keys()
            self.assertNotEqual(changed[0], first[0])
            self.assertEqual(changed[1], first[1])
            font.write_bytes(b"B")
            self.assertTrue(all(a != b for a, b in zip(keys(), changed)))

    def test_cache_stores_reuses_and_prunes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, destination = root / "source.svg", root / "destination.svg"
            source.write_text("<svg/>", encoding="utf-8")
            cache = animation_cache.AnimationCache(root / "cache")
            self.assertFalse(cache.get("a", destination))
            cache.put("a", source)
            cache.put("b", source)
            self.assertTrue(cache.marker.exists())
            self.assertTrue(cache.get("a", destination))
            self.assertEqual(destination.read_text(encoding="utf-8"), "<svg/>")
            cache.prune(["a"])
            self.assertEqual([path.name for path in cache.path("a").parent.iterdir()], ["a.svg"])
            self.assertFalse(animation_cache.AnimationCache(root / "cache").marker.exists())


if __name__ == "__main__":
    unittest.main()
