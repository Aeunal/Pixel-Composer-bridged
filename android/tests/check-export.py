"""Strict native-size comparison with a separately exported desktop frame."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

from PIL import Image


def check(png, actual, size):
    with Image.open(png) as image:
        if image.format != 'PNG' or image.size != size or image.is_animated:
            raise SystemExit(f'Expected one {size[0]} x {size[1]} PNG. No resampling is allowed.')
        reference = image.convert('RGBA').tobytes()
    if len(reference) != len(actual):
        raise SystemExit('Invalid surface length')
    differing = 0
    peak = [0] * 4
    first = None
    for i in range(0, len(reference), 4):
        a, b = reference[i:i+4], actual[i:i+4]
        if a == b:
            continue
        if first is None:
            first = (i//4 % size[0], i//4 // size[0], tuple(a), tuple(b))
        differing += 1
        for c in range(4):
            peak[c] = max(peak[c], abs(a[c]-b[c]))
    print(f'{differing} of {len(reference)//4} pixels differ. Maximum RGBA deviations {peak}')
    if first:
        x,y,a,b = first
        raise SystemExit(f'First mismatch at ({x}, {y}), desktop {a}, mobile {b}')


if __name__ == '__main__':
    here = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('title', help='Bundled sample name')
    parser.add_argument('frame', type=int, help='Zero-based frame')
    parser.add_argument('png', type=Path, help='8-bit desktop PNG at native resolution')
    parser.add_argument('--assets', type=Path, default=here.parent/'assets')
    parser.add_argument('--node', type=int, help='Mobile node ID for a matching intermediate export')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        command = ['node', here/'render-samples.cjs', tmp, args.assets, args.title, str(args.frame)]
        if args.node is not None:
            command.append(str(args.node))
        subprocess.run(command, check=True)
        row, = json.loads((Path(tmp)/'samples.json').read_text())
        print(row['title'], 'frame', row['frame'], 'node', row['output'])
        check(args.png, (Path(tmp)/'0.rgba').read_bytes(), (row['width'], row['height']))
