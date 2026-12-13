// Triangle count per farm piece (for keeping the farm light on phones).
import fs from 'fs';
import * as THREE from 'three';
import { makeRenderer } from './glr.mjs';
import { PROP_MODELS } from '../src/models.js';
globalThis.self ??= globalThis;
const dir = new URL('../assets/models/', import.meta.url).pathname;
for (const k in PROP_MODELS) { const f = dir + k + '.glb'; if (fs.existsSync(f)) PROP_MODELS[k].data = new Uint8Array(fs.readFileSync(f)); }
const { Stage } = await import('../src/scene3d.js');
const R = makeRenderer(THREE, 64, 64, 1);
const oe = console.error; console.error = () => {}; const owarn = console.warn; console.warn = () => {};
const st = new Stage(R.r, { crowd: false }); await st.propsReady; await new Promise(r => setTimeout(r, 50));
console.error = oe; console.warn = owarn;
const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
const rows = [];
st.farm.group.traverse(o => { if (!o.isMesh) return; const n = o.isInstancedMesh ? o.count : 1, t = tri(o.geometry); rows.push([o.isInstancedMesh ? 'inst' : 'mesh', n, t, t * n, o.material.name || o.material.color?.getHexString(), o.castShadow]); });
rows.sort((a, b) => b[3] - a[3]);
let sum = 0; for (const r of rows) sum += r[3];
console.log('total', sum, 'meshes', rows.length);
for (const r of rows.slice(0, 25)) console.log(r.join('\t'));
for (const k of st.farm.kinds) { const o = st.propModels[k]; if (o) console.log(k, o.userData.src.reduce((s, p) => s + tri(p.geometry), 0)); }
R.dispose();
