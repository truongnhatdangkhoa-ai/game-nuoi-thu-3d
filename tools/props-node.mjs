// Fills PROP_FILES for node tools: the .glb bytes and each colour picture as raw RGBA (decoded with Python's PIL).
import fs from 'fs';
import { execFileSync } from 'child_process';
import { PROP_FILES, PROP_KINDS } from '../src/props.js';
import { FLYER_FILES } from '../src/butterflies.js';
import { FISH_FILES, FISH_KINDS } from '../src/fish3d.js';
import { PET_MODELS, PLAYER_MODELS, SCENE_MODELS } from '../src/models.js';
const mdir = new URL('../assets/models/', import.meta.url).pathname;
const dir = new URL('../assets/props/', import.meta.url).pathname, fdir = new URL('../assets/flyers/', import.meta.url).pathname;
const rgba = (file, size) => new Uint8Array(execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nsys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').resize((${size},${size})).tobytes())`, file], { maxBuffer: 1 << 26 }));
export function fillPropFiles(texSize = 256) {
  for (const k of PROP_KINDS) PROP_FILES[k] = { data: new Uint8Array(fs.readFileSync(dir + k + '.glb')), tex: { rgba: rgba(dir + k + '.jpg', texSize), size: texSize } };
  const fidir = new URL('../assets/fish/', import.meta.url).pathname;
  for (const k of FISH_KINDS) FISH_FILES[k] = { data: new Uint8Array(fs.readFileSync(fidir + k + '.glb')), tex: { rgba: rgba(fidir + k + '.jpg', 256), size: 256 } };
  for (let i = 1; i <= 5; i++) FLYER_FILES['bf' + i] = { data: new Uint8Array(fs.readFileSync(fdir + `bf${i}.glb`)), tex: { rgba: rgba(fdir + `bf${i}.jpg`, 256), size: 256 } };
  const model = (m, id) => Object.assign(m, { data: new Uint8Array(fs.readFileSync(mdir + id + '.glb')), texture: { rgba: rgba(mdir + id + '.jpg', 1024), size: 1024 } });
  for (const id of Object.keys(PLAYER_MODELS)) model(PLAYER_MODELS[id], id + '-anim');
  model(SCENE_MODELS.horse, 'rocking-horse');
  model(SCENE_MODELS.car, 'car');
  model(SCENE_MODELS.boat, 'boat');
  model(SCENE_MODELS.train, 'train');
  for (const id of ['jet', 'plane', 'heli']) model(SCENE_MODELS[id], id);
  for (const id of Object.keys(PET_MODELS)) { const f = fs.existsSync(mdir + id + '-anim.glb') ? id + '-anim' : id; if (fs.existsSync(mdir + f + '.glb')) model(PET_MODELS[id], f); }
}
