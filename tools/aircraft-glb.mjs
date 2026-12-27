// Writes the parts that tools/aircraft-prep.py made (/tmp/acprep/parts.json + parts.bin) as one small .glb:
// positions as 16-bit numbers, normals 8-bit, texture coordinates 16-bit (KHR_mesh_quantization), packed with
// meshopt (EXT_meshopt_compression, which the game's loader reads). Each part is a node placed at its pivot.
// Run by aircraft-prep.py: node tools/aircraft-glb.mjs out.glb /tmp/mo   (the folder that has the meshoptimizer package)
import fs from 'fs';
import path from 'path';
const [,, out, MO] = process.argv;
const { MeshoptEncoder: E } = await import(path.join(MO, 'node_modules/meshoptimizer/index.js'));
await E.ready;
const spec = JSON.parse(fs.readFileSync('/tmp/acprep/parts.json', 'utf8')), raw = fs.readFileSync('/tmp/acprep/parts.bin');
const f32 = ([o, n]) => new Float32Array(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + n));
const u32 = ([o, n]) => new Uint32Array(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + n));
const comp = []; let compLen = 0, fbLen = 0; const views = [], accs = [], meshes = [], nodes = [];
const view = (data, stride, count, mode) => {
  const enc = mode === 'TRIANGLES' ? E.encodeIndexBuffer(data, count, stride) : E.encodeVertexBuffer(data, count, stride);
  while (compLen % 4) { comp.push(new Uint8Array(1)); compLen++; }
  const v = { buffer: 1, byteOffset: fbLen, byteLength: data.byteLength, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: compLen, byteLength: enc.length, byteStride: stride, count, mode } } };
  if (mode !== 'TRIANGLES') v.byteStride = stride; else v.target = 34963;
  comp.push(enc); compLen += enc.length; fbLen += data.byteLength; while (fbLen % 4) fbLen++;
  views.push(v); return views.length - 1;
};
for (const p of spec) {
  let pos = f32(p.pos), nrm = f32(p.nrm), uv = f32(p.uv), idx = u32(p.idx); const n = p.count;
  // vertex order that packs well
  const [remap, unique] = E.reorderMesh(idx, true, true);
  const re = (a, k) => { const o = new Float32Array(unique * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) o[remap[i] * k + c] = a[i * k + c]; return o; };
  pos = re(pos, 3); nrm = re(nrm, 3); uv = re(uv, 2);
  let s = 0; for (const v of pos) s = Math.max(s, Math.abs(v)); s = s || 1;
  const P = new Int16Array(unique * 4), N = new Int8Array(unique * 4), U = new Uint16Array(unique * 2);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < unique; i++) for (let c = 0; c < 3; c++) {
    const q = Math.round(pos[i * 3 + c] / s * 32767); P[i * 4 + c] = q; mn[c] = Math.min(mn[c], q / 32767); mx[c] = Math.max(mx[c], q / 32767);
    N[i * 4 + c] = Math.round(nrm[i * 3 + c] * 127);
  }
  for (let i = 0; i < unique * 2; i++) U[i] = Math.round(Math.min(1, Math.max(0, uv[i])) * 65535);
  const I = new Uint16Array(idx);
  const a0 = accs.push({ bufferView: view(new Uint8Array(P.buffer), 8, unique, 'ATTRIBUTES'), componentType: 5122, normalized: true, count: unique, type: 'VEC3', min: mn, max: mx }) - 1;
  const a1 = accs.push({ bufferView: view(new Uint8Array(N.buffer), 4, unique, 'ATTRIBUTES'), componentType: 5120, normalized: true, count: unique, type: 'VEC3' }) - 1;
  const a2 = accs.push({ bufferView: view(new Uint8Array(U.buffer), 4, unique, 'ATTRIBUTES'), componentType: 5123, normalized: true, count: unique, type: 'VEC2' }) - 1;
  const a3 = accs.push({ bufferView: view(I, 2, I.length, 'TRIANGLES'), componentType: 5123, count: I.length, type: 'SCALAR' }) - 1;
  meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: a0, NORMAL: a1, TEXCOORD_0: a2 }, indices: a3, material: 0 }] });
  nodes.push({ name: p.name, mesh: meshes.length - 1, translation: p.pivot, scale: [s, s, s] });
}
while (compLen % 4) { comp.push(new Uint8Array(1)); compLen++; }
const gltf = {
  asset: { version: '2.0', generator: 'aircraft-glb' }, extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'],
  scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes,
  materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.55 } }],
  accessors: accs, bufferViews: views, buffers: [{ byteLength: compLen }, { byteLength: fbLen, extensions: { EXT_meshopt_compression: { fallback: true } } }],
};
let js = Buffer.from(JSON.stringify(gltf)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
const bin = Buffer.concat(comp.map(c => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
const head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.write(type, 4); return b; };
fs.writeFileSync(out, Buffer.concat([head, ch(js.length, 'JSON'), js, ch(bin.length, 'BIN\0'), bin]));
