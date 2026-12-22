"""Compare aligned mobile renders to the saved covers. Requires Pillow."""
from pathlib import Path
import json
import sys
from PIL import Image, ImageChops, ImageStat

def compare(folder):
    root = Path(folder)
    rows = json.loads((root/'samples.json').read_text())
    for row in rows:
        key = str(row['id'])
        desktop = Image.open(root/(key+'-desktop.png')).convert('RGBA')
        mobile = Image.frombytes('RGBA', (row['width'], row['height']), (root/(key+'.rgba')).read_bytes())
        mobile.save(root/(key+'.png'))
        def view(image):
            bg = Image.new('RGB', image.size, '#171525')
            bg.paste(image, mask=image.getchannel('A'))
            return bg.resize((64, 64), Image.Resampling.BOX)
        diff = ImageChops.difference(view(desktop), view(mobile))
        row['mae'] = sum(ImageStat.Stat(diff).mean)/3
    return rows

if __name__ == '__main__':
    # Bounds are regression alarms relative to this importer, not parity claims.
    # Exclude Smoke Explosion because its cover is a sheet of many frames.
    check = '--check' in sys.argv[1:]
    folders = [f for f in sys.argv[1:] if f != '--check']
    batches = [compare(folder) for folder in folders]
    if not batches:
        raise SystemExit('Provide at least one directory written by render-samples.cjs')
    selected = [[] for batch in batches]
    print('Sample,Frame,' + ','.join(folders))
    for i, row in enumerate(batches[0]):
        scores = []
        for batch, totals in zip(batches, selected):
            other = batch[i]
            if (row['title'],row['frame']) != (other['title'],other['frame']):
                raise ValueError('Different samples or frame indexes')
            if all(b[i]['outputMapped'] for b in batches):
                totals.append(other['mae'])
            scores.append(f"{other['mae']:.2f}")
        print(row['title'], row['frame'], *scores, sep=',')
    print('Mean for shared outputs ('+str(len(selected[0]))+'),,',
          ','.join(f'{sum(nums)/len(nums):.2f}' for nums in selected if nums),sep='')

    if check:
        ceilings = {
            'Box Explode 3D': 19, 'Castle': 26, 'Cogwheels': 9, 'Cyber Frame': 31,
            'Grass Block': 22, 'Magic Circle': 27, 'Ornate circle': 25,
            'Random Shape Processor': 43, 'Sci-fi Hex Hole': 66, 'Spiral': 23,
            'Star Collapse': 26, 'Tree': 28, 'Wavy Spiral': 35, 'Wood Floor': 14
        }
        current = {row['title']: row for row in batches[-1]}
        for title, limit in ceilings.items():
            row = current[title]
            if not row['outputMapped'] or row['mae'] > limit:
                raise SystemExit(f"{title} changed. Inspect the graph and visual difference (MAE {row['mae']:.2f}).")
