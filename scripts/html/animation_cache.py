"""Cache des animations SVG, indexé par le contenu des pages du DVI qui les produit.

dvisvgm ne lit que le DVI, les polices et les fichiers qu'il référence : l'empreinte d'une page
change donc exactement quand son SVG peut changer, sans liste de dépendances à maintenir.
"""

import hashlib
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

ALGORITHM = b"animation-cache-1"
FONT_SUFFIXES = {".otf", ".ttf", ".pfb", ".afm", ".tfm", ".vf", ".enc", ".map"}
TOOLS = (["dvisvgm", "--version"], ["gs", "--version"], ["mutool", "-v"], ["lualatex", "--version"])


def split_dvi(data):
    """Retourne (parties communes, contenu de chaque page) sans les éléments variables du DVI."""
    if len(data) < 30 or data[0] != 247:
        raise RuntimeError("Fichier DVI invalide.")
    end = len(data)
    while data[end - 1] == 223:
        end -= 1
    post_post = end - 6
    if data[post_post] != 249:
        raise RuntimeError("Postambule DVI introuvable.")
    post = struct.unpack(">I", data[post_post + 1:post_post + 5])[0]
    if data[post] != 248:
        raise RuntimeError("Postambule DVI invalide.")
    # Sont exclus le commentaire du préambule (date de compilation) et la taille maximale des pages.
    shared = data[1:14] + data[post + 29:post_post]
    offsets = []
    page = struct.unpack(">i", data[post + 1:post + 5])[0]
    while page != -1:
        if data[page] != 139:
            raise RuntimeError("Page DVI invalide.")
        offsets.append(page)
        page = struct.unpack(">i", data[page + 41:page + 45])[0]
    offsets.reverse()
    ends = offsets[1:] + [post]
    # Le pointeur vers la page précédente (fin du bop) dépend des autres pages : il est exclu.
    return shared, [data[start + 45:stop] for start, stop in zip(offsets, ends)]


def recorded_inputs(recorder, work):
    outputs, inputs = set(), []
    for line in recorder.read_text(encoding="utf-8", errors="replace").splitlines():
        kind, _, name = line.partition(" ")
        if kind == "OUTPUT":
            outputs.add(name)
        elif kind == "INPUT":
            inputs.append(name)
    files = {}
    root = work.resolve()
    for name in inputs:
        if name in outputs:
            continue
        path = Path(name)
        path = (work / path).resolve()
        if path.is_file() and root in path.parents:
            files[path] = hashlib.sha256(path.read_bytes()).digest()
    return files


def tool_versions(env):
    versions = []
    for command in TOOLS:
        try:
            result = subprocess.run(command, env=env, capture_output=True, text=True, timeout=60)
            versions.append(" ".join(command) + "\n" + (result.stdout + result.stderr).strip())
        except (OSError, subprocess.SubprocessError):
            versions.append(" ".join(command) + "\nabsent")
    return "\n".join(versions).encode()


def page_keys(dvi, recorder, work, env):
    shared, pages = split_dvi(dvi.read_bytes())
    inputs = recorded_inputs(recorder, work)
    fonts = sorted((str(path.relative_to(work.resolve())), digest)
                   for path, digest in inputs.items() if path.suffix.lower() in FONT_SUFFIXES)
    common = hashlib.sha256(ALGORITHM + tool_versions(env) + shared)
    for name, digest in fonts:
        common.update(name.encode() + digest)
    keys = []
    for page in pages:
        digest = common.copy()
        digest.update(page)
        # Un fichier lu par TeX n'influence le SVG que s'il est cité dans la page (images incluses).
        for path, content in sorted(inputs.items()):
            if path.suffix.lower() not in FONT_SUFFIXES and path.name.encode() in page:
                digest.update(path.name.encode() + content)
        keys.append(digest.hexdigest())
    return keys


class AnimationCache:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True)
        self.marker = self.directory.with_name(self.directory.name + ".modifie")
        self.marker.unlink(missing_ok=True)

    def path(self, key):
        return self.directory / f"{key}.svg"

    def get(self, key, destination):
        source = self.path(key)
        if not source.is_file() or source.stat().st_size == 0:
            return False
        shutil.copyfile(source, destination)
        return True

    def put(self, key, source):
        with tempfile.NamedTemporaryFile(dir=self.directory, prefix=".partiel-", delete=False) as target:
            temporary = Path(target.name)
        try:
            shutil.copyfile(source, temporary)
            temporary.replace(self.path(key))
        finally:
            temporary.unlink(missing_ok=True)
        self.marker.write_text("modifié\n", encoding="utf-8")

    def prune(self, keys):
        keep = {f"{key}.svg" for key in keys}
        for path in self.directory.iterdir():
            if path.name not in keep:
                path.unlink()
                self.marker.write_text("modifié\n", encoding="utf-8")
