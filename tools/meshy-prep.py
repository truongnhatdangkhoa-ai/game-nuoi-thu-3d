# Makes a character's game files from a Meshy export (rigged with the Mixamo skeleton, animations in one file):
#   assets/models/NAME.glb    the skinned mesh, skeleton and the animation clips, with no pictures in it
#   assets/models/NAME.jpg    the colour texture (2048 px, kept sharp)
#   assets/models/NAME-n.jpg  the normal map (2048 px)
# The metal/roughness picture is left out (the game uses one roughness). Animation tracks that never
# change (scale, and the bones' fixed offsets) are dropped, so the file stays small.
# A plain model with no skeleton (the rocking horse) works too: just the mesh and its pictures.
# Run: python3 tools/meshy-prep.py path/to/Meshy_..._animate.glb girl-anim   (add --double-sided for thin parts seen from both sides, as the hamster's ears)
import json, struct, io, sys, os
import numpy as np
from PIL import Image

src, name = sys.argv[1], sys.argv[2]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'models')
b = open(src, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
DT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32, 5122: np.int16, 5120: np.int8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = np.dtype(DT[a['componentType']]); n = NC[a['type']]
    assert not bv.get('byteStride') or bv['byteStride'] == dt.itemsize * n, 'interleaved data'
    off = bin0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(b, dtype=dt, count=a['count'] * n, offset=off).reshape(a['count'], n)

# ---- the pictures ----
mat = j['materials'][0]
def img_of(tex_index):
    im = j['images'][j['textures'][tex_index]['source']]; bv = j['bufferViews'][im['bufferView']]; o = bin0 + bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(b[o:o + bv['byteLength']])).convert('RGB')
img_of(mat['pbrMetallicRoughness']['baseColorTexture']['index']).save(os.path.join(out, name + '.jpg'), quality=90, subsampling=0, optimize=True)
if 'normalTexture' in mat:
    img_of(mat['normalTexture']['index']).save(os.path.join(out, name + '-n.jpg'), quality=88, optimize=True)

# ---- the new file: copy only what is used, each accessor into a buffer view of its own ----
blob = bytearray(); views = []; accs = []
def put(arr, a_src, target=None):
    while len(blob) % 4: blob.append(0)
    data = np.ascontiguousarray(arr).tobytes()
    v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)}
    if target: v['target'] = target
    views.append(v); blob.extend(data)
    a = {k: a_src[k] for k in ('componentType', 'type', 'normalized') if k in a_src}
    a['bufferView'] = len(views) - 1; a['count'] = int(arr.shape[0])
    if a_src['type'] in ('VEC3', 'SCALAR', 'VEC2', 'VEC4') and arr.dtype == np.float32 and a_src.get('min') is not None:
        a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    elif 'min' in a_src: a['min'] = a_src['min']; a['max'] = a_src['max']
    accs.append(a); return len(accs) - 1
def copy(i, target=None): return put(acc(i), j['accessors'][i], target)

prim = j['meshes'][0]['primitives'][0]
nprim = {'attributes': {k: copy(v, 34962) for k, v in prim['attributes'].items()}, 'indices': copy(prim['indices'], 34963), 'material': 0, 'mode': prim.get('mode', 4)}
skins = []
if j.get('skins'): skin = dict(j['skins'][0]); skin['inverseBindMatrices'] = copy(skin['inverseBindMatrices']); skins = [skin]
anims = []
for an in j.get('animations', []):
    samplers, channels = [], []
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; nd = j['nodes'][c['target']['node']]; p = c['target']['path']
        val = acc(s['output']); t = acc(s['input'])
        rest = np.array(nd.get(p, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[p]), dtype=np.float32)
        const = (val.max(0) - val.min(0)).max() < 1e-5
        if p == 'scale' and const and np.abs(val[0] - 1).max() < 1e-4: continue
        if const and np.abs(val[0] - rest).max() < 1e-5: continue
        if const and p == 'translation':
            # a fixed offset that differs from the rest pose: becomes the node's own rest value
            nd['translation'] = val[0].tolist(); continue
        samplers.append({'input': copy(s['input']), 'output': copy(s['output']), 'interpolation': s.get('interpolation', 'LINEAR')})
        channels.append({'sampler': len(samplers) - 1, 'target': c['target']})
    anims.append({'name': an['name'], 'samplers': samplers, 'channels': channels})
    print(an['name'], len(channels), 'tracks kept of', len(an['channels']))

nj = {
    'asset': {'version': '2.0', 'generator': 'meshy-prep.py'},
    'scene': 0, 'scenes': j['scenes'], 'nodes': j['nodes'],
    'meshes': [{'name': name, 'primitives': [nprim]}], **({'skins': skins, 'animations': anims} if skins else {}),
    'materials': [{'name': name, 'doubleSided': '--double-sided' in sys.argv, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.62}}],
    'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
}
js = json.dumps(nj, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
while len(blob) % 4: blob.append(0)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
open(os.path.join(out, name + '.glb'), 'wb').write(glb)
for f in (name + '.glb', name + '.jpg', name + '-n.jpg'):
  if os.path.exists(os.path.join(out, f)): print(f, os.path.getsize(os.path.join(out, f)) // 1024, 'KB')
