"""Make an offline reference and project shelf from this checkout, without the desktop runtime."""
import base64
import json
import math
from pathlib import Path
import re
import struct
import sys
import zlib
from PIL import Image


def b64(data):
    return base64.b64encode(data).decode('ascii')


def thumbnail(raw):
    def chunk(tag, value):
        return struct.pack('>I', len(value)) + tag + value + struct.pack('>I', zlib.crc32(tag + value))

    size = math.isqrt(len(raw) // 4)
    if not size or size * size * 4 != len(raw) or size > 1024:
        return b''
    row = size * 4
    pixels = b''.join(b'\0' + raw[i:i+row] for i in range(0, len(raw), row))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(pixels)) + chunk(b'IEND', b''))


def project(path, root):
    raw = path.read_bytes()
    png = path.with_suffix('.png')
    preview = png.read_bytes() if png.is_file() else b''
    if raw.startswith(b'PXCX'):
        offset = int.from_bytes(raw[4:8], 'little')
        if raw[8:12] == b'THMB' and not preview:
            preview = thumbnail(zlib.decompress(raw[16:offset]))
        raw = raw[offset:]
    if raw.startswith(b'x'):
        raw = zlib.decompress(raw)
    data = json.loads(raw.rstrip(b'\0').decode('utf-8-sig'))
    assert isinstance(data['nodes'], list), path
    return dict(title=path.stem, section=path.relative_to(root).parts[0],
                collection=path.suffix == '.pxcc', size=len(data['nodes']),
                image='data:image/png;base64,' + b64(preview) if preview else '',
                body=b64(zlib.compress(json.dumps(data, separators=(',', ':'), allow_nan=False).encode())))


def catalog(root):
    # Extract labels only. No scripts, shaders or executable plugin code.
    scripts = {p.stem.lower(): p for p in (root/'scripts').glob('*/*.gml')}
    base = root/'datasrc/Nodes/Internal'
    for f in sorted(base.rglob('info.json')):
        if '__Unused' in f.parts:
            continue
        text = f.read_text('utf-8-sig', errors='replace')
        try:
            info = json.loads(re.sub(r',\s*([}\]])', r'\1', text))
        except ValueError:
            info = dict(re.findall(r'"(name|baseNode|tooltip)"\s*:\s*"([^"]+)"', text))
        key = f.parent.name
        script = scripts.get(key.lower()) or scripts.get(str(info.get('baseNode')).lower())
        ports = {}
        if script:
            for line in script.read_text('utf-8-sig', errors='replace').splitlines():
                match = re.match(r'\s*newInput\(\s*(\d+),\s*nodeValue_(\w+)\(\s*(?:"([^"]*)")?', line, re.I)
                if match:
                    index, kind, label = match.groups()
                    ports[index] = [label or kind, kind]
        yield dict(key=key, title=info.get('name') or key, desc=info.get('tooltip') or '',
                   category=f.relative_to(base).parts[0], ports=ports)


def images(root):
    # Resolve only explicitly bundled files. Never follow paths in project data.
    result = {}
    files = ['Assets/corners/corner06_1.png', 'Assets/frames/frame_01.png',
             'Assets/shapes/circle basic/circle_04.png', 'Assets/pixel.png',
             'Welcome files/Getting started/100 Nodes/arrowRight.png']
    for name in files:
        with Image.open(root/'datasrc'/name) as im:
            result[Path(name).name] = [*im.size, b64(im.convert('RGBA').tobytes())]
    return result


def build(root):
    examples = []
    for name, ext in [('Welcome files', '*.pxc'), ('Collections', '*.pxcc')]:
        base = root/'datasrc'/name
        examples.extend(project(p, base) for p in sorted(base.rglob(ext)))
    nodes = list(catalog(root))
    print(len(examples), 'example graphs and', len(nodes), 'desktop descriptors')
    return 'globalThis.PCArchive=' + json.dumps(dict(nodes=nodes, examples=examples, images=images(root)), separators=(',', ':')) + ';\n'


if __name__ == '__main__':
    target = Path(sys.argv[1])
    root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[1]
    target.write_text(build(root), encoding='utf-8')
