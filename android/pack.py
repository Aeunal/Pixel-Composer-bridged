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
                types=sorted(set(n.get('type','') for n in data['nodes'])),
                image='data:image/png;base64,' + b64(preview) if preview else '',
                body=b64(zlib.compress(json.dumps(data, separators=(',', ':'), allow_nan=False).encode())))


# Only consume static constructor literals. Never evaluate GML or project text.
NUMBER = r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?'
SLOT = r'(?:(\w+)\s*\+\s*)?(\d+)'


def arguments(text):
    """Split the arguments following '(' without splitting vectors or menu items."""
    depth = start = 0
    out = []
    for m in re.finditer(r'"(?:[^"\\]|\\.)*"|//[^\n]*|/\*[\s\S]*?\*/|[()\[\]{},]', text):
        c = m[0]
        if c in ('(', '[', '{'):
            depth += 1
        elif c in (')', ']', '}'):
            if not depth:
                return out + [text[start:m.start()].strip()]
            depth -= 1
        elif c == ',' and not depth:
            out.append(text[start:m.start()].strip())
            start = m.end()
    return []


def literal(value):
    if value in ('true', 'false'):
        return value == 'true'
    if re.fullmatch(r'0b[01]{1,31}', value):
        return int(value, 2)
    if re.fullmatch(NUMBER, value) and math.isfinite(float(value)):
        return float(value)
    if re.fullmatch(r'\[[\d.,+\-\s]+\]', value):
        a = [literal(x.strip()) for x in value[1:-1].split(',')]
        if 1 <= len(a) <= 6 and None not in a:
            return a
    if re.fullmatch(r'"[^"\\\n]{0,128}"', value):
        return value[1:-1]


def metadata(kind, args):
    k = kind.lower()
    value = literal(args[1]) if len(args) > 1 else None
    meta = {} if value is None else {'default': value}
    data = args[2] if len(args) > 2 else ''
    if k in ('escroll', 'ebutton', 'enum', 'toggle', 'enum_scroll', 'enum_button', 'enum_string', 'estring'):
        menu = re.search(r'\[([^\]]+)\]', data)
        options = []
        if menu:
            items = arguments(menu[1]+')')
            for item in items:
                item = re.sub(r'//[^\n]*\n', '', item).strip()
                label = re.fullmatch(r'"([^"]*)"', item) or re.match(r'(?:new\s+)?scrollItem\(\s*"([^"]+)"', item, re.I)
                if label:
                    options.append(label[1])
                elif item == '-1' and k in ('enum_string','estring'):
                    continue
                elif item:
                    # Never shift indices by dropping an unresolved choice.
                    options = []
                    break
        if k == 'toggle' and re.search(r'array_create\(\s*4\s*,\s*THEME.inspector_channel', data):
            options = ['Red', 'Green', 'Blue', 'Alpha']
        icons = re.fullmatch(r'array_create\(\s*(\d+)\s*,[^()]+\)', data)
        if icons and 1 < int(icons[1]) <= 32:
            options = ['Icon '+str(i+1) for i in range(int(icons[1]))]
        if 1 < len(options) <= 128:
            meta['options'] = options
    if k in ('slider','islider','slirange','slider_range'):
        # NodeValue.setDisplay uses this slide interval. Numeric entry can
        # legitimately go outside the interval, e.g. Level with HDR values.
        bounds = re.search(r'(?:^|\brange\s*:\s*)(\[[^\]]+\])', data)
        a = literal(bounds[1]) if bounds else None
        if not data or (data.startswith('{') and 'range' not in data):
            a = [0,1,.01]
        if isinstance(a,list) and len(a) in (2,3) and a[0]<a[1]:
            step = a[2] if len(a)==3 else .01
            if step > 0:
                meta['bounds'] = [a[0],a[1],step]
    return meta


def visibility(source, slot, ports):
    # Translate only simple, unambiguous data aliases and boolean tests.
    # Unknown conditions leave controls available. No expression evaluator.
    aliases = {}
    for name, off, i in re.findall(r'\bvar\s+(\w+)\s*=\s*_data\[\s*'+SLOT+r'\s*\]\s*;',source):
        aliases.setdefault(name,set()).add(slot(off,i))
    rules = {}
    for off, i, expr in re.findall(r'\binputs\[\s*'+SLOT+r'\s*\]\.setVisible\(([^;\n]*)\)\s*;', source):
        index = slot(off,i)
        if index not in ports:
            continue
        terms = []
        pair = [x.strip() for x in expr.split(',')]
        if len(pair)==2 and pair[0]==pair[1]:
            expr = pair[0]
        for term in expr.split('||'):
            match = re.fullmatch(r'\s*(!?)\s*(\w+)\s*(?:(==|!=)\s*(-?\d+))?\s*',term)
            if not match:
                break
            neg, name, op, val = match.groups()
            ids = aliases.get(name,set())
            if len(ids)!=1 or (neg and op):
                break
            ref = next(iter(ids))
            if ref not in ports or ref==index:
                break
            terms.append([int(ref),op or ('!' if neg else '?'),int(val or 0)])
        else:
            rules.setdefault(index,[]).append(terms)
    for index, choices in rules.items():
        if len(choices)==1:
            if len(ports[index])==2:
                ports[index].append({})
            ports[index][2]['visibleIf'] = choices[0]


def descriptors(script, scripts, block=False, sections=None):
    ports = {}
    source = script.read_text('utf-8-sig', errors='replace')
    source = re.sub(r'"(?:[^"\\]|\\.)*"|//[^\n]*|/\*[\s\S]*?\*/',
                    lambda m: m[0] if m[0].startswith('"') else ' ', source)
    offsets = {'index':0} if block else {}
    if re.search(r':\s*Node_PB_Draw\s*\(',source,re.I) and 'node_pb_draw' in scripts:
        ports.update(descriptors(scripts['node_pb_draw'],scripts))
        offsets['pbi'] = len(ports)
    if re.search(r':\s*Node_Fn\s*\(',source,re.I) and 'node_fn' in scripts:
        ports.update(descriptors(scripts['node_fn'],scripts))
        offsets['inl'] = len(ports)
    if re.search(r':\s*_Node_Strand_Affector\s*\(',source,re.I):
        # scripts/_node_strand_affector, outside the CI node_* sparse checkout.
        ports.update({'0':['Strand','Strand'], '1':['Shape','EScroll',{'default':0,'options':['Point','Band']}],
                      '2':['Position','Vec2',{'default':[0,0]}], '3':['Range','Float',{'default':4}],
                      '4':['Direction','Rotation',{'default':0}], '5':['Falloff','Slider',{'default':.2,'bounds':[0,1,.01]}]})
        offsets['i'] = 6
    if re.search(r':\s*Node_Shader_Generator\s*\(',source,re.I):
        # See scripts/__node_shader_generator. Child classes start at port 1.
        ports['0'] = ['Dimension','Dimension']
    menus = dict(re.findall(r'([.\w]+)\s*=\s*(?:__enum_array_gen\(\s*)?(\[[^\]]{1,4096}\])',source))
    if re.search(r':\s*Node_3D_(Mesh|Object)\s*\(', source, re.I):
        ports.update({'0':['Position','Vec3',{'default':[0,0,0]}], '1':['Rotation','Quaternion'],
                      '2':['Scale','Vec3',{'default':[1,1,1]}], '3':['Anchor','Vec3',{'default':[0,0,0]}]})
        offsets.update(in_d3d=4,in_mesh=4)
    if script.stem.lower() == 'node_3d_camera_set' and 'node_3d_camera' in scripts:
        ports.update(descriptors(scripts['node_3d_camera'], scripts))
        offsets.update(in_d3d=4,in_cam=1+max(map(int,ports)))
    for name, key in re.findall(r'\bvar\s+(\w+)\s*=\s*(in_\w+)\s*;', source):
        if key in offsets:
            offsets[name] = offsets[key]

    def slot(offset, idx):
        if not offset or offset in offsets:
            return str(int(idx) + offsets.get(offset,0))

    if block:
        # The dynamic constructors append at array_length(inputs). Ignore
        # unrelated controls before and after their repeated block.
        source = re.sub(r'newInput\(\s*index\s*,', 'newInput(index+0,',source)
        source = re.sub(r'var\s+\w+\s*=\s*newInput', 'newInput',source)
    start = re.compile(r'^\s*newInput\(\s*'+SLOT+r'\s*,\s*nodeValue_(\w+)\(', re.I|re.M)
    for match in start.finditer(source):
        offset, idx, kind = match.groups()
        if block and offset!='index':
            continue
        index = slot(offset,idx)
        if index is None:
            continue
        args = arguments(source[match.end():match.end()+8192])
        label = literal(args[0].removeprefix('$').replace(' {_s}','')) if args else None
        if kind.lower() in ('ebutton','escroll') and len(args)>1 and args[1] in ('false','true'):
            args[1] = '1' if args[1]=='true' else '0'
        if len(args)>2 and kind.lower().startswith('e'):
            key = re.search(r'\bdata\s*:\s*([.\w]+)',args[2])
            ref = key[1] if key else args[2]
            if ref in menus:
                args[2] = menus[ref]
        meta = metadata(kind,args)
        # setMappable/setCurvable allocate additional sockets in NodeValue.
        chain = source[match.end():match.end()+4096].split(';',1)[0]
        for method, off, idx in re.findall(r'\.(addShift|addOffset|setMappableConst)\(\s*'+SLOT+r'\s*[,)]',chain):
            target = slot(off,idx)
            if target is not None:
                widget = {'addShift':['Shift','Slider',{'bounds':[-1,1,.01],'default':0}],
                          'addOffset':['Offset','Range',{'default':[0,0]}],
                          'setMappableConst':['Map','Surface']}[method]
                widget[0] = str(label or kind)+' '+widget[0]
                ports.setdefault(target,widget)
        for method, off, idx in re.findall(r'\.set(Mappable|Curvable)\(\s*'+SLOT+r'\s*[,)]',chain):
            target = slot(off,idx)
            if target is not None:
                suffix, widget = (' Map','Surface') if method=='Mappable' else (' Curve','Curve')
                ports.setdefault(target,[(str(label or kind)+suffix),widget])
                if method=='Mappable' and kind.lower()=='gradient':
                    ports.setdefault(str(int(target)+1),[str(label or kind)+' Map Range','GradientRange',{'default':[0,0,1,0]}])
        ports[index] = [label if isinstance(label,str) and label else kind,kind] + ([meta] if meta else [])
    if block:
        return ports
    for idx,label,kind in re.findall(r'newInput\(\s*(\d+)\s*,\s*nodeValue\(\s*"([^"]+)"\s*,\s*self\s*,\s*CONNECT_TYPE.input\s*,\s*VALUE_TYPE\.(\w+)',source):
        ports.setdefault(idx,[label,kind.capitalize()])
    for off, idx in re.findall(r'^\s*newActiveInput\(\s*'+SLOT+r'\s*[,)]', source, re.M):
        index = slot(off,idx)
        if index is not None:
            ports[index] = ['Active','Bool',{'default':True}]
    for mask, start in re.findall(r'__init_mask_modifier\(\s*(\d+)\s*,\s*(\d+)\s*\)',source):
        ports.setdefault(start,['Invert mask','Bool',{'default':False}])
        ports.setdefault(str(int(start)+1),['Mask feather','Slider',{'bounds':[0,32,.1],'default':0}])
    if sections is not None:
        # Only literal groups and constant slot offsets. Never evaluate GML.
        seen = set()
        for match in re.finditer(r'\binput_display_list\s*(?:=|,)\s*\[',source):
            group = None
            for entry in arguments(source[match.end():]):
                heading = re.fullmatch(r'\[\s*"([^"]+)"\s*,\s*(?:true|false)(?:\s*,\s*([^,\]]+))?\s*\]',entry)
                if heading:
                    group = [heading[1],[]]
                    sections.append(group)
                    entry = (heading[2] or '').strip()
                ref = re.fullmatch(SLOT,entry)
                if ref and group:
                    pos = slot(*ref.groups())
                    if pos in ports and pos not in seen:
                        group[1].append(int(pos))
                        seen.add(pos)
        sections[:] = [g for g in sections if g[1]]
    visibility(source,slot,ports)
    return ports


def catalog(root):
    # Old copies such as node_level_selector/node_level.gml must never
    # displace the actual constructor, regardless of directory iteration order.
    scripts = {p.stem.lower(): p for p in sorted((root/'scripts').glob('[nN]ode_*/*.gml'),
               key=lambda p: (p.parent.name.lower()==p.stem.lower(),str(p)))}
    for script in list(scripts.values()):
        # Some desktop menu IDs differ from the GML filename.
        header = script.read_text('utf-8-sig',errors='replace')[:8192]
        match = re.search(r'^\s*function\s+(Node_\w+)\(\s*_x\s*,\s*_y\b',header,re.M)
        if match:
            scripts.setdefault(match[1].lower(),script)
    base = root/'datasrc/Nodes/Internal'
    effects = descriptors(scripts['node_pb_draw'],scripts,True) if 'node_pb_draw' in scripts else {}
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
        sections = []
        ports = descriptors(script,scripts,sections=sections) if script else {}
        repeat = {}
        if key.lower()=='node_rigid_render':
            repeat = dict(repeatFrom=4,repeat={'0':['Object','Rigid']})
        elif effects and script and key.lower().startswith('node_pb_draw_') and '0' in ports:
            repeat = dict(repeatFrom=max(map(int,ports),default=-1)+1,repeat=effects)
        elif script and key.lower() in ('node_composite','node_normal_light','node_camera','node_path','node_path_3d','node_path_array','node_equation','node_3d_scene',
                                          'node_stack','node_path_smooth','node_path_l_system','node_array_add'):
            items = descriptors(script,scripts,True)
            if items and set(map(int,items))==set(range(len(items))):
                repeat = dict(repeatFrom=max(map(int,ports),default=-1)+1,repeat=items)
        yield dict(key=key, title=info.get('name') or key, desc=info.get('tooltip') or '',
                   category=f.relative_to(base).parts[0], ports=ports, sections=sections, **repeat)
    # Older projects still use this constructor even though it is absent
    # from the desktop Add menu. Mark their origin for catalog searches.
    for key in ('Node_Grid_Noise','Node_Iterate_Inline','Node_Feedback_Inline'):
        if key.lower() in scripts:
            sections = []
            yield dict(key=key,title=key[5:].replace('_',' '),category='Legacy',desc='',
                       legacy=True,ports=descriptors(scripts[key.lower()],scripts,sections=sections),sections=sections)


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
