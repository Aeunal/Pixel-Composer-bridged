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
        if not row['outputMapped']:
            # A partial frame has no error score against a sprite sheet.
            row['mae'] = None
            continue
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
    args=sys.argv[1:]
    # Keep the unmodified cover scores in the report. For the plane winding
    # correction accept only a byte-identical frame from the earlier engine
    # using the mathematically equivalent quaternion, never a looser MAE cap.
    reference=None
    if '--plane-reference' in args:
        i=args.index('--plane-reference')
        reference=Path(args[i+1])
        del args[i:i+2]
    folders = [f for f in args if f != '--check']
    batches = [compare(folder) for folder in folders]
    if not batches:
        raise SystemExit('Provide at least one directory written by render-samples.cjs')
    if any(len(batch) != len(batches[0]) for batch in batches):
        raise ValueError('Different sample counts')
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
            scores.append(f"{other['mae']:.2f}" if other['outputMapped'] else 'unscored')
        print(row['title'], row['frame'], *scores, sep=',')
    print('Mean for shared outputs ('+str(len(selected[0]))+'),,',
          ','.join(f'{sum(nums)/len(nums):.2f}' for nums in selected if nums),sep='')

    if check:
        def matches_plane(row):
            if reference is None or (row['title'],row['frame'])!=('Sci-fi Hex Hole',24):
                return False
            target=Path(folders[-1])/(str(row['id'])+'.rgba')
            actual=target.read_bytes()
            return len(actual)==64*64*4 and actual==(reference/'0.rgba').read_bytes()

        # With a baseline, compare the last pair before rounding the CSV.
        if len(batches) > 1:
            for old, new in zip(batches[-2], batches[-1]):
                if old['outputMapped'] and (not new['outputMapped'] or new['mae'] > old['mae']):
                    if new['outputMapped'] and matches_plane(new):
                        print('Frame 24 cover error increased. Verified corrected plane against the previous quaternion render.')
                        continue
                    raise SystemExit(f"{old['title']} regressed from {old['mae']:.6f} to {new['mae']:.6f}")
        ceilings = {
            'Box Explode 3D': 16, 'Castle': 16, 'Cogwheels': 9, 'Cyber Frame': 17.4,
            'Grass Block': 11.3, 'Magic Circle': 7, 'Ornate circle': 5.4,
            'Random Shape Processor': 19.6, 'Sci-fi Hex Hole': 38, 'Spiral': 7,
            'Star Collapse': 8.4, 'Tree': 11.1, 'Wavy Spiral': 7.2, 'Wood Floor': 10
        }
        current = {row['title']: row for row in batches[-1]}
        for title, limit in ceilings.items():
            row = current[title]
            if not row['outputMapped'] or (row['mae'] > limit and not matches_plane(row)):
                raise SystemExit(f"{title} changed. Inspect the graph and visual difference (MAE {row['mae']:.2f}).")
