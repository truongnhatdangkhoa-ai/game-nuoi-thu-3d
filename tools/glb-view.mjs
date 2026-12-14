// Renders a .glb from several sides, with its texture, for checking a model offline.
// Run: xvfb-run -a -s "-screen 0 4096x2400x24" node tools/glb-view.mjs model.glb tex.rgba texSize out.png
import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeRenderer } from './glr.mjs';
import { PNG } from 'pngjs';
globalThis.self ??= globalThis;
globalThis.ProgressEvent ??= class extends Event { constructor(t, o = {}) { super(t); Object.assign(this, o); } };
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); } };
export async function loadGlb(file, rawTex, size) {
  const buf = fs.readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const orig = console.error; console.error = () => {};
  const gltf = await new Promise((res, rej) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(ab, '', res, rej));
  console.error = orig;
  if (rawTex) {
    const t = new THREE.DataTexture(new Uint8Array(fs.readFileSync(rawTex)), size, size, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    gltf.scene.traverse(o => { if (o.isMesh) { o.material.map = t; if (process.env.FLAT) { o.material.metalness = 0; o.material.roughness = 0.85; o.material.side = THREE.DoubleSide; } o.material.needsUpdate = true; } });
  }
  return gltf;
}
export function lightScene() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 5); scene.add(d);
  return scene;
}
if (process.argv[1].endsWith('glb-view.mjs')) {
  const [,, file, raw, size, out] = process.argv;
  const gltf = await loadGlb(file, raw, +size);
  const R = makeRenderer(THREE, 400, 400, 2);
  const scene = lightScene(); scene.add(gltf.scene);
  const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3()), h = box.getSize(new THREE.Vector3()).y;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const views = [[0, 0], [Math.PI / 2, 0], [Math.PI, 0], [-Math.PI / 2, 0]];
  const sheet = new PNG({ width: 1600, height: 400 });
  views.forEach(([a], i) => {
    cam.position.set(c.x + Math.sin(a) * h * 2.2, c.y + h * 0.15, c.z + Math.cos(a) * h * 2.2); cam.lookAt(c);
    const p = PNG.sync.read(R.png(scene, cam));
    PNG.bitblt(p, sheet, 0, 0, 400, 400, i * 400, 0);
  });
  fs.writeFileSync(out, PNG.sync.write(sheet));
  R.dispose();
}
