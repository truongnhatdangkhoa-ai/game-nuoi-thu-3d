# Makes the game files for the three aircraft from the player's Meshy exports (one mesh each, about 700,000 triangles):
#   assets/models/NAME.glb  the model cut down for phones (about 9,000 triangles), in parts that move on their own
#                           (the propeller, the main rotor, the wheels), each part's origin at its pivot
#   assets/models/NAME.jpg  the colour texture (512 px)
# Needs the meshoptimizer npm package in a scratch folder (npm i meshoptimizer in $MO, default /tmp/mo).
# Run: python3 tools/aircraft-prep.py Meshy_..._jet.glb jet   (or plane, heli)
import sys, os, io, json, struct, subprocess, numpy as np
from PIL import Image
src, name = sys.argv[1], sys.argv[2]
TRIS = int(os.environ.get('TRIS', 9000)); MO = os.environ.get('MO', '/tmp/mo')
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '..', 'assets', 'models')
b = open(src, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); b0 = 20 + jl + 8
DT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; dt = np.dtype(DT[a['componentType']]); n = NC[a['type']]
    return np.frombuffer(b, dtype=dt, count=a['count'] * n, offset=b0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)
pr = j['meshes'][0]['primitives'][0]
P = acc(pr['attributes']['POSITION']).astype(np.float32); UV = acc(pr['attributes']['TEXCOORD_0']).astype(np.float32); I = acc(pr['indices']).astype(np.uint32).ravel()
# the texture
m = j['materials'][0]; im = j['images'][j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv = j['bufferViews'][im['bufferView']]
o = b0 + bv.get('byteOffset', 0)
Image.open(io.BytesIO(b[o:o + bv['byteLength']])).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(out, name + '.jpg'), quality=84, optimize=True)
# cut down (the texture's seams kept)
os.makedirs('/tmp/acprep', exist_ok=True)
P.tofile('/tmp/acprep/pos.bin'); UV.tofile('/tmp/acprep/uv.bin'); I.tofile('/tmp/acprep/idx.bin')
js = f"""import fs from 'fs'; import {{ MeshoptSimplifier as S }} from 'meshoptimizer'; await S.ready; S.useExperimentalFeatures = true;
const r = f => fs.readFileSync('/tmp/acprep/' + f);
const pos = new Float32Array(r('pos.bin').buffer.slice(0)), uv = new Float32Array(r('uv.bin').buffer.slice(0)), idx = new Uint32Array(r('idx.bin').buffer.slice(0));
const [o, e] = S.simplifyWithAttributes(idx, pos, 3, uv, 2, [0.5, 0.5], null, {TRIS * 3}, {os.environ.get('ERR', '0.08')}, []);
fs.writeFileSync('/tmp/acprep/out.bin', Buffer.from(o.buffer, o.byteOffset, o.byteLength)); console.log('error', e.toFixed(4));"""
open(os.path.join(MO, 'acprep.mjs'), 'w').write(js)
print(subprocess.run(['node', 'acprep.mjs'], cwd=MO, capture_output=True, text=True, check=True).stdout.strip())
J = np.fromfile('/tmp/acprep/out.bin', dtype=np.uint32).reshape(-1, 3)
used = np.unique(J); re = np.full(len(P), -1); re[used] = np.arange(len(used)); P, UV, T = P[used], UV[used], re[J]
# smooth normals, the same on both sides of a texture seam
key = np.round(P * 4000).astype(np.int64); _, w = np.unique(key, axis=0, return_inverse=True); w = w.ravel()
fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); Nw = np.zeros((w.max() + 1, 3))
for k in range(3): np.add.at(Nw, w[T[:, k]], fn)
N = Nw[w]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
# the moving parts: a test on each triangle's corners, and the pivot
V = P[T]; C = V.mean(1)
def ring(cx, cy, cz, r, hw): return lambda: (np.hypot(V[:, :, 0] - cx, V[:, :, 1] - cy).max(1) < r) & (np.abs(V[:, :, 2] - cz).max(1) < hw)
PARTS = {
  'plane': [('prop', lambda: V[:, :, 0].max(1) < -0.585, (-0.62, 0.0435, 0.002)),
            ('wheelR', ring(-0.253, -0.251, 0.305, 0.108, 0.06), (-0.253, -0.251, 0.305)),
            ('wheelL', ring(-0.2435, -0.25, -0.3035, 0.108, 0.06), (-0.2435, -0.25, -0.3035))],
  'heli': [('rotor', lambda: V[:, :, 1].min(1) > 0.33, (-0.1709, 0.40, 0.0173))],
  'jet': [],
}[name]
# the windows: triangles whose texture is light sky blue at all three corners and the middle (drawn see-through)
tex = np.asarray(Image.open(os.path.join(out, name + '.jpg')).convert('RGB'), np.float32) / 255
def texAt(uv): x = np.clip((uv[..., 0] % 1) * 511, 0, 511).astype(int); y = np.clip((uv[..., 1] % 1) * 511, 0, 511).astype(int); return tex[y, x]
def isGlass(c):
    mx, mn = c.max(-1), c.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
    return (c[..., 2] >= c[..., 1] - 0.03) & (c[..., 1] > c[..., 0] + 0.08) & (c[..., 0] > 0.2) & (sat < 0.78) & (c[..., 2] > 0.48)
U3 = UV[T]; votes = isGlass(texAt(U3)).sum(1) + isGlass(texAt(U3.mean(1)))
# where the canopy or the windscreen is: there two of the four samples are enough (the glass has shine and the seat
# painted on it); elsewhere (side windows) all four
REGION = {'jet': lambda c: (c[:, 0] > -0.5) & (c[:, 0] < 0.08) & (c[:, 1] > 0.06) & (np.abs(c[:, 2]) < 0.16),
          'heli': lambda c: (c[:, 0] < -0.35) & (c[:, 1] > -0.2) & (c[:, 1] < 0.3),
          'plane': lambda c: np.zeros(len(c), bool)}[name](P[T].mean(1))
g = (votes >= np.where(REGION, 2, 4)) & (name != 'plane')
left = np.ones(len(T), bool); parts = []
for pn, test, piv in PARTS:
    s = test() & left; left &= ~s; parts.append((pn, s, np.array(piv, np.float32)))
if os.environ.get('GLASS', '1') == '1': s = g & left; left &= ~s; parts.append(('glass', s, np.zeros(3, np.float32)))
parts.insert(0, ('body', left, np.zeros(3, np.float32)))
spec = []; blob = bytearray()
for pn, s, piv in parts:
    tt = T[s]; u = np.unique(tt); r2 = np.full(len(P), -1); r2[u] = np.arange(len(u))
    item = {'name': pn, 'pivot': piv.tolist(), 'count': len(u), 'tris': len(tt)}
    for k, arr in (('pos', (P[u] - piv).astype(np.float32)), ('nrm', N[u].astype(np.float32)), ('uv', UV[u].astype(np.float32)), ('idx', r2[tt].astype(np.uint32).ravel())):
        item[k] = [len(blob), arr.nbytes]; blob += arr.tobytes()
    spec.append(item); print(pn, len(tt), 'triangles')
open('/tmp/acprep/parts.bin', 'wb').write(blob); json.dump(spec, open('/tmp/acprep/parts.json', 'w'))
subprocess.run(['node', os.path.join(here, 'aircraft-glb.mjs'), os.path.join(out, name + '.glb'), MO], check=True)
print(name, os.path.getsize(os.path.join(out, name + '.glb')), 'bytes,', os.path.getsize(os.path.join(out, name + '.jpg')), 'bytes texture')
