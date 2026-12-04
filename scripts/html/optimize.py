#!/usr/bin/env python3
"""Recompression sans perte des ressources de l'archive HTML."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import stat
import struct
import subprocess
import tempfile


HERE = Path(__file__).resolve().parent
REUSE_ID = re.compile(rb"""\bid\s*=\s*['"]reuse-\d+['"]""")
GENERATED_ID = re.compile(rb"""\bid\s*=\s*['"]bia-reuse-\d+-\d+['"]""")
XFORM = re.compile(rb"""<defs>\s*<g\s+class=['"]xform['"]""")
PATH_ID = re.compile(rb"""<path\b[^>]*\bid\s*=""")
MAX_BATCH = 8 * 1024 * 1024
MERGE_BATCH = 48 * 1024 * 1024


def has_reuse_ids(path):
    with path.open("rb") as source:
        previous = b""
        while chunk := source.read(1024 * 1024):
            data = previous + chunk
            if REUSE_ID.search(data) or GENERATED_ID.search(data):
                return True
            previous = data[-128:]
    return False


def run_svgo(content, temp, prefix):
    """Applique reusePaths à des définitions et renomme les identifiants créés par SVGO."""
    source, target = temp / "entree.svg", temp / "sortie.svg"
    source.write_bytes(
        b'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">'
        + content + b"</svg>")
    environment = {**os.environ, "NODE_OPTIONS": "--max-old-space-size=6144"}
    subprocess.run([str(HERE / "node_modules/.bin/svgo"), "--config", str(HERE / "svgo.config.cjs"),
                    "--input", str(source), "--output", str(target)],
                   check=True, stdout=subprocess.DEVNULL, env=environment)
    match = re.fullmatch(rb"<svg\b[^>]*>(.*)</svg>\s*", target.read_bytes(), re.DOTALL)
    if not match:
        raise RuntimeError("Sortie SVGO invalide")
    content = re.sub(rb'(?<=id=")reuse-(\d+)(?=")', prefix + rb"\1", match.group(1))
    return re.sub(rb'(?<=#)reuse-(\d+)(?=")', prefix + rb"\1", content)


class Parts:
    """Morceaux d'un SVG stockés sur disque : texte conservé tel quel ou définitions optimisées."""

    def __init__(self, directory):
        self.directory = directory
        self.items = []

    def add(self, kind, data):
        if kind == "raw" and self.items and self.items[-1][0] == "raw":
            with self.items[-1][1].open("ab") as target:
                target.write(data)
            return
        path = self.directory / f"partie-{len(self.items)}"
        path.write_bytes(data)
        self.items.append((kind, path))


def optimize_svg(source, destination):
    if has_reuse_ids(source):
        raise RuntimeError(f"Identifiant SVGO déjà présent : {source}")
    with tempfile.TemporaryDirectory(prefix="svgo-") as temp:
        temp = Path(temp)
        (temp / "etape1").mkdir()
        (temp / "etape2").mkdir()
        first = Parts(temp / "etape1")
        batch = []
        batch_size = 0
        batch_number = 0

        def flush():
            nonlocal batch_size, batch_number
            if not batch:
                return
            prefix = f"bia-reuse-{batch_number}-".encode()
            first.add("defs", run_svgo(b"".join(batch), temp, prefix) + b"\n")
            batch.clear()
            batch_size = 0
            batch_number += 1

        with source.open("rb") as original:
            for line in original:
                if b"<style" in line or b"<?xml-stylesheet" in line:
                    raise RuntimeError(f"Feuille de style SVG non prise en charge : {source}")
                if line.strip() != b"<defs>":
                    if line.strip():
                        flush()
                    first.add("raw", line)
                    continue
                block = bytearray(line)
                for part in original:
                    block.extend(part)
                    if b"<style" in part or b"<?xml-stylesheet" in part:
                        raise RuntimeError(f"Feuille de style SVG non prise en charge : {source}")
                    if part.strip() == b"</defs>":
                        break
                else:
                    raise RuntimeError(f"Définitions SVG non terminées : {source}")
                if XFORM.match(block):
                    if PATH_ID.search(block):
                        raise RuntimeError(f"Identifiant de chemin dans une image SVG : {source}")
                    if batch and batch_size + len(block) > MAX_BATCH:
                        flush()
                    batch.append(bytes(block))
                    batch_size += len(block)
                else:
                    flush()
                    first.add("raw", bytes(block))
            flush()
        if batch_number == 0:
            raise RuntimeError(f"Aucune image d'animation SVG reconnue : {source}")

        # Les lots de la première étape sont petits pour limiter la mémoire, mais ils ne partagent
        # pas leurs chemins : une seconde passe, sur des lots déjà réduits, supprime ces doublons.
        second = Parts(temp / "etape2")
        group = []
        group_size = 0
        group_number = 0

        def merge():
            nonlocal group_size, group_number
            if len(group) == 1:
                second.add("defs", group[0].read_bytes())
            elif group:
                prefix = f"bia-reuse-m{group_number}-".encode()
                second.add("defs", run_svgo(b"".join(path.read_bytes() for path in group), temp, prefix) + b"\n")
                group_number += 1
            group.clear()
            group_size = 0

        for kind, path in first.items:
            if kind != "defs":
                merge()
                second.add(kind, path.read_bytes())
                continue
            if group and group_size + path.stat().st_size > MERGE_BATCH:
                merge()
            group.append(path)
            group_size += path.stat().st_size
        merge()
        with destination.open("wb") as result:
            for _, path in second.items:
                with path.open("rb") as part:
                    shutil.copyfileobj(part, result)


def is_animated_png(path):
    with path.open("rb") as source:
        if source.read(8) != b"\x89PNG\r\n\x1a\n":
            raise RuntimeError(f"PNG invalide : {path}")
        while header := source.read(8):
            if len(header) != 8:
                raise RuntimeError(f"PNG tronqué : {path}")
            length, kind = struct.unpack(">I4s", header)
            if kind == b"acTL":
                return True
            if kind == b"IEND":
                return False
            source.seek(length + 4, os.SEEK_CUR)
    raise RuntimeError(f"PNG incomplet : {path}")


def image_type(path):
    with path.open("rb") as image:
        signature = image.read(8)
    if signature == b"\x89PNG\r\n\x1a\n":
        return "png"
    if signature.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    raise RuntimeError(f"Format d'image inconnu : {path}")


def optimize_file(path, kind):
    before = path.stat().st_size
    raster_type = image_type(path) if kind == "raster" else None
    if raster_type == "png" and is_animated_png(path):
        print(f"PNG animé conservé sans modification : {path}", flush=True)
        return before, before
    with tempfile.NamedTemporaryFile(prefix=".optimisation-", suffix=path.suffix,
                                     dir=path.parent, delete=False) as output:
        temporary = Path(output.name)
    try:
        if kind == "svg":
            optimize_svg(path, temporary)
        elif raster_type == "png":
            command = ["optipng", "-quiet", "-o2", "-force", "-clobber",
                       "-out", str(temporary), str(path)]
        else:
            command = ["jpegtran", "-copy", "all", "-optimize", "-outfile",
                       str(temporary), str(path)]
        if kind != "svg":
            subprocess.run(command, check=True, stdout=subprocess.DEVNULL)
        after = temporary.stat().st_size
        if after == 0:
            raise RuntimeError(f"Fichier optimisé vide : {path}")
        if after < before:
            os.chmod(temporary, stat.S_IMODE(path.stat().st_mode))
            os.replace(temporary, path)
        else:
            after = before
        return before, after
    finally:
        temporary.unlink(missing_ok=True)


def format_result(before, after):
    percent = 100 * (before - after) / before if before else 0
    return f"{before:,} → {after:,} octets ({percent:.2f} %)"


def optimize_directory(root, kind):
    if not root.is_dir():
        raise FileNotFoundError(f"Répertoire HTML introuvable : {root}")
    if kind == "svg":
        paths = sorted((root / "animations").glob("*.svg"))
    else:
        paths = sorted(p for p in root.rglob("*")
                       if p.is_file() and p.suffix.lower() in {".png", ".jpg", ".jpeg"})
    total_before = total_after = 0
    for path in paths:
        before, after = optimize_file(path, kind)
        total_before += before
        total_after += after
        print(f"{path.relative_to(root)} : {format_result(before, after)}", flush=True)
    print(f"Total {kind} ({len(paths)} fichiers) : {format_result(total_before, total_after)}",
          flush=True)
    return {"before": total_before, "after": total_after, "files": len(paths)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kind", choices=("svg", "raster", "total"))
    parser.add_argument("path", type=Path, help="Répertoire HTML, ou répertoire des rapports pour total")
    parser.add_argument("--report", type=Path)
    parser.add_argument("--html", type=Path, help="Répertoire HTML pour le bilan global")
    args = parser.parse_args()
    if args.kind == "total":
        reports = [json.loads((args.path / f"{kind}.json").read_text(encoding="utf-8"))
                   for kind in ("svg", "raster")]
        before = sum(report["before"] for report in reports)
        after = sum(report["after"] for report in reports)
        print(f"Total optimisé ({sum(report['files'] for report in reports)} fichiers) : "
              f"{format_result(before, after)}")
        if args.html:
            if not args.html.is_dir():
                parser.error(f"Répertoire HTML introuvable : {args.html}")
            files = [path for path in args.html.rglob("*") if path.is_file()]
            total_after = sum(path.stat().st_size for path in files)
            print(f"Total archive ({len(files)} fichiers) : "
                  f"{format_result(total_after + before - after, total_after)}")
    else:
        result = optimize_directory(args.path, args.kind)
        if args.report:
            args.report.write_text(json.dumps(result), encoding="utf-8")


if __name__ == "__main__":
    main()
