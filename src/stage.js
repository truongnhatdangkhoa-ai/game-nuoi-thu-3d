// Live 3D stage: the home island, its sea and sky, the pet, how it walks and the camera that follows it.
import * as THREE from 'three';
import { buildIsland, HOME, WATER_Y, BRIDGES, walkable, blocked, standY, swimAt, onBridge, islandU, PROP_SPOTS, PARK, FISH, SNOW, FARM, zoneAt, NAV_BOUNDS } from './island.js';
import { buildFarmIsle, FarmCtl, FARM_SPOTS } from './farmisle.js';
import { buildFishIsle, FISH_SPOTS, FK, FX, FZ } from './fishisle.js';
import { buildSnowIsle, SK, SX, SZ } from './snowisle.js';
import { FishMod, SnowMod } from './islerides.js';
import { SkiMode } from './skimode.js';
import { SnowKids } from './snowkids.js';
import { buildPark, fitRideModels, PARK_SPOTS, PK, PX, PZ } from './park.js';
import { Rides } from './rides.js';
import { buildTrainLine, TrainMod } from './train.js';
import { HorseMod } from './horse.js';
import { AICars } from './aicars.js';
import { CarMod } from './car.js';
import { BoatMod } from './boat.js';
import { buildAirport } from './airport.js';
import { AirMod } from './aircraft.js';
import { buildRoads } from './roads.js';
const BOAT_ON = true; // the motorboat at its jetty
import { havePropFiles, loadPropModels, placeProps, propsLod, PROP_FLOW } from './props.js';
import { haveFishFiles, loadFishModels, lakeLook, SeaFish, FISH_KINDS } from './fish3d.js';
import { Harbor, DOCKS, DOCK_W, HEAD_D } from './harbor.js';
import { FLYER_FILES, loadButterflies, makeFlight, stepFlight } from './butterflies.js';
import { buildPet, PETS } from './pets.js';
import { mergeStatic, occPatch, OCC, makeTextures, FALLBACK, buildProps } from './util3d.js';
import { makeNav } from './nav.js';
import { PET_MODELS, PLAYER_MODELS } from './models.js';
import { rigModel, poseRig } from './rig.js';
import { CharAnim, rodGrip, ringGrip } from './char.js';
import { DogAnim } from './dog.js';
import { Crowd } from './crowd.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// The pet is built in "pet units" (about 3.2 tall); PET_SCALE makes it about 1.15 tall next to a 2-unit door.
export const PET_SCALE = 0.36;
export const START = new THREE.Vector3(0, 0, 5.0);
const HORIZON = 0xc4e8ff;

// ---------- sky: a gradient dome and soft clouds ----------
function buildSky() {
  const g = new THREE.Group(); g.name = 'sky';
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4fb0f5) }, mid: { value: new THREE.Color(0x8fd0ff) }, bot: { value: new THREE.Color(HORIZON) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, h)) : mix(bot, mid, smoothstep(-0.02, 0.18, h)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
  }));
  dome.renderOrder = -10; g.add(dome);
  return g;
}
function buildClouds(low) {
  const g = new THREE.Group(); g.name = 'clouds';
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdbeeff, emissiveIntensity: 0.45, roughness: 1, flatShading: false });
  const geo = new THREE.SphereGeometry(1, 16, 10);
  let s = 11; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const n = low ? 10 : 16;
  for (let i = 0; i < n; i++) {
    const c = new THREE.Group(), a = i / n * Math.PI * 2 + R() * 0.3, r = 120 + R() * 110;
    c.position.set(Math.cos(a) * r, 34 + R() * 26, Math.sin(a) * r);
    const k = 5 + R() * 6;
    for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(geo, m); b.position.set((j - 2) * k * 0.55 + (R() - 0.5) * k * 0.3, (j === 2 ? 0.45 : j % 2 ? 0.2 : 0) * k, (R() - 0.5) * k * 0.4); b.scale.set(k * (0.7 + R() * 0.3), k * (0.55 + R() * 0.25), k * 0.6); c.add(b); }
    c.userData.speed = 0.4 + R() * 0.6;
    g.add(c);
  }
  return g;
}

// ---------- the sea: shallow turquoise round each island, foam on the beach line, deep blue further out ----------
function buildWater(islands, holes = []) {
  const N = 8, isl = islands.slice(0, N);
  const uni = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uCount: { value: isl.length }, uHole: { value: [0, 1].map(i => holes[i] ? new THREE.Vector4(...holes[i]) : new THREE.Vector4(0, 0, 0, 0)) },
    uIsl: { value: isl.map(i => new THREE.Vector4(i.x, i.z, i.r, i.seed)).concat(Array.from({ length: N - isl.length }, () => new THREE.Vector4(0, 0, 0, 0))) },
    deep: { value: new THREE.Color(0x2d8fd6) }, mid: { value: new THREE.Color(0x3fc0e8) }, shallow: { value: new THREE.Color(0x8ff0e6) },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW;
#include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime; uniform int uCount; uniform vec4 uIsl[${N}]; uniform vec3 deep; uniform vec3 mid; uniform vec3 shallow; uniform vec4 uHole[2]; varying vec3 vW;

#include <fog_pars_fragment>
      float wob(float a, float s){ return 1.0 + 0.06*sin(3.0*a+0.4+s) + 0.04*sin(5.0*a+1.3+s*2.1) + 0.025*sin(7.0*a+2.1+s*3.7); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        for (int i = 0; i < 2; i++) { vec4 H = uHole[i]; if (H.z > 0.0) { vec2 q = (vW.xz - H.xy) / H.zw; if (dot(q, q) < 1.0) discard; } }
        float u = 99.0;
        for (int i = 0; i < ${N}; i++) { if (i >= uCount) break; vec4 I = uIsl[i]; vec2 d = vW.xz - I.xy; float a = atan(d.y, d.x); u = min(u, length(d) / (I.z * wob(a, I.w))); }
        float n = noise(vW.xz * 0.35 + vec2(uTime*0.15, uTime*0.1)) * 0.6 + noise(vW.xz * 1.1 - vec2(uTime*0.2, 0.0)) * 0.4;
        vec3 c = mix(shallow, mid, smoothstep(1.12, 1.45, u + (n-0.5)*0.04));
        c = mix(c, deep, smoothstep(1.4, 2.4, u));
        // little sparkles of light on the waves
        float sp = smoothstep(0.84, 0.96, noise(vW.xz * 0.9 + vec2(uTime*0.3, -uTime*0.2)) * 0.5 + noise(vW.xz * 1.9 - vec2(uTime*0.25, uTime*0.35)) * 0.5);
        c += vec3(0.1) * sp * (1.0 - smoothstep(1.2, 3.0, u) * 0.5);
        // foam: a soft white band along the beach that comes and goes
        float wave = 1.13 + 0.025 * sin(uTime * 1.3 + n * 4.0);
        float foam = smoothstep(0.035, 0.0, abs(u - wave)) * (0.55 + 0.45 * n);
        foam += smoothstep(1.18, 1.1, u) * 0.35;
        c = mix(c, vec3(1.0), clamp(foam, 0.0, 0.85));
        float alpha = mix(0.78, 0.97, smoothstep(1.05, 1.5, u));
        gl_FragColor = vec4(c, alpha);

#include <colorspace_fragment>
#include <fog_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 1, 1), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = WATER_Y; m.name = 'water'; m.renderOrder = 1;
  return m;
}

// little things that live on the island: butterflies and falling petals
function buildFlyers(scene, low, models) {
  const list = [];
  const wingGeo = new THREE.CircleGeometry(0.16, 12); wingGeo.scale(1, 1.3, 1); wingGeo.translate(0.15, 0, 0);
  const cols = [0xffd23f, 0xff8fb3, 0x8cc8ff, 0xffffff, 0xb48cff, 0xff9a4a];
  for (let i = 0; i < (models ? 0 : low ? 4 : 8); i++) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide, roughness: 0.6 });
    const l = new THREE.Mesh(wingGeo, m), r = new THREE.Mesh(wingGeo, m); r.scale.x = -1;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.14, 4, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a30 }));
    body.rotation.x = Math.PI / 2; g.add(l, r, body);
    l.rotation.x = r.rotation.x = -Math.PI / 2;
    g.userData = { l, r, cx: -14 + (i * 7.3) % 28, cz: -12 + (i * 11.7) % 26, ph: i * 1.7, rad: 2 + (i % 3) };
    scene.add(g); list.push(g);
  }
  const petals = [];
  const pm = new THREE.MeshStandardMaterial({ color: 0xffb6d3, side: THREE.DoubleSide, roughness: 0.7 });
  const pg = new THREE.CircleGeometry(0.06, 6); pg.scale(1, 0.6, 1);
  for (let i = 0; i < (low ? 30 : 70); i++) { const p = new THREE.Mesh(pg, pm); p.userData = { ph: Math.random() * 10, sp: 0.4 + Math.random() * 0.4 }; scene.add(p); petals.push(p); }
  return { list, petals };
}

export class Stage {
  constructor(renderer, opts = {}) {
    this.r = renderer; this.low = !!opts.low;
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.Fog(HORIZON, 90, 380);
    scene.background = new THREE.Color(HORIZON);
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 900);
    // light: soft sky fill and a warm sun from the front left
    this.hemi = new THREE.HemisphereLight(0xe4f4ff, 0xb2d890, 1.3); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff1d8, 2.7);
    sun.castShadow = true; const ms = this.low ? 1024 : 2048; sun.shadow.mapSize.set(ms, ms);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 90 });
    scene.add(sun, sun.target);
    // the island and what is round it
    const useProps = !opts.noProps && havePropFiles();
    this.island = buildIsland(THREE, { low: this.low, modelProps: useProps });
    scene.add(this.island);
    const ud = this.island.userData;
    this.anim = ud.anim; this.signs = ud.signs; this.chimney = ud.chimney;
    // the amusement island across the south bridge
    this.park = buildPark(THREE, { low: this.low }); scene.add(this.park);
    this.anim = this.anim.concat(this.park.userData.anim);
    // the fishing island (west) and the snow island (east)
    this.fishIsle = buildFishIsle(THREE, { low: this.low }); scene.add(this.fishIsle);
    this.snowIsle = buildSnowIsle(THREE, { low: this.low }); scene.add(this.snowIsle);
    // the farm island (north): the vegetable field, the orchard and the barn (farmisle.js)
    this.farmIsle = buildFarmIsle(THREE, { low: this.low }); scene.add(this.farmIsle);
    this.anim = this.anim.concat(this.fishIsle.userData.anim, this.snowIsle.userData.anim, this.farmIsle.userData.anim);
    this.isles = [this.park, this.fishIsle, this.snowIsle, this.farmIsle];
    // the shuttle train that goes round all the islands (train.js); not in isles, as it has no ground to walk on
    // the ring roads and the road bridges (roads.js)
    this.roads = buildRoads({ low: this.low }); scene.add(this.roads);
    this.trainLine = buildTrainLine({ low: this.low }); scene.add(this.trainLine);
    // the airport on the sea south-west of the home island (airport.js), and its aeroplanes (aircraft.js)
    this.airport = buildAirport({ low: this.low }); scene.add(this.airport);
    this.anim = this.anim.concat(this.airport.userData.anim || []);
    this.sky = buildSky(); scene.add(this.sky);
    this.clouds = buildClouds(this.low); scene.add(this.clouds);
    this.water = buildWater([HOME, PARK, FISH, SNOW, FARM, ...ud.FAR], [[FX + FK.lake.x, FZ + FK.lake.z, FK.lake.rx * 1.02, FK.lake.rz * 1.02]]); scene.add(this.water);
    const flyModels = !opts.noProps && !!FLYER_FILES.bf1;
    this.flyers = buildFlyers(scene, this.low, flyModels);
    this.bflies = [];
    this.drawGroups = mergeStatic(this.island, [ud.live]) + this.isles.reduce((n, g) => n + mergeStatic(g, [g.userData.live]), 0) + mergeStatic(this.trainLine, [this.trainLine.userData.live]);
    // the pet and its things
    this.tex = makeTextures();
    this.props = buildProps();
    this.pen = new THREE.Group(); this.pen.position.copy(START); this.pen.scale.setScalar(PET_SCALE); scene.add(this.pen);
    for (const k of ['bowl', 'ball', 'tub', 'dumb']) { this.props[k].visible = false; this.pen.add(this.props[k]); }
    this.props.egg.visible = false; scene.add(this.props.egg);
    this.props.egg.position.set(START.x + 1.0, 0, START.z + 0.3); this.props.egg.scale.setScalar(PET_SCALE);
    this.petRoot = new THREE.Group(); this.pen.add(this.petRoot);
    this.petRoot.add(this.props.aura);
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, depthWrite: false }));
    this.marker.rotation.x = -Math.PI / 2; this.marker.visible = false; scene.add(this.marker);
    this.particles = []; this.fx = null; this.mood = 'ok'; this.sleeping = false;
    this.nextBlink = 2; this.blinkT = -1; this.mixer = null; this.loader = null; this.rig = null;
    this.raycaster = new THREE.Raycaster();
    // walking: the stick, held keys, or a tapped spot reached by a path
    this.walk = { move: new THREE.Vector2(), keys: new Set(), target: null, path: [], arrive: null, speed: 3.4, moving: false, face: 0, idle: 0, stuck: 0, run: 0, v: 0, acc: 0, turn: 0, dist: 0 };
    // the girl the player walks about with; the pet follows her (a second walk state for the pet)
    this.pwalk = { v: 0, turn: 0, face: 0, dist: 0, moving: false, go: false, idle: 0, acc: 0, far: 0 };
    this.hero = PLAYER_MODELS[opts.hero] ? opts.hero : 'girl';
    if (!opts.noPlayer && PLAYER_MODELS[this.hero].data) {
      this.player = new THREE.Group(); this.player.position.set(START.x - 0.8, 0, START.z + 1.2); scene.add(this.player);
      this.playerBody = new THREE.Group(); this.player.add(this.playerBody);
      this.playerReady = this.loadPlayer();
      this.walk.speed = PLAYER_SPEED; this.pph = 0; this.pdist = 0;
    }
    this.nav = makeNav(NAV_BOUNDS, (x, z) => !walkable(x, z) || blocked(x, z, 0.3));
    // the children who play on the snow island (snowball fights, the lift and the run)
    this.kids = new SnowKids(this, this.nav); scene.add(this.kids.group); this.throwT = 0;
    // the other children and their pets on the home, fun and fishing islands (crowd.js), loaded after the player
    if (this.player && !opts.noCrowd) {
      this.crowd = new Crowd(this, this.nav, this.low); scene.add(this.crowd.group);
      const parse = src => new Promise((res, rej) => this.loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      this.crowdReady = this.playerReady.then(() => this.crowd.load(parse, t => loadTex(t))).catch(e => console.warn('Không tải được các bạn nhỏ', e));
    }
    // camera: turns round the pet (yaw), tilts (pitch) and moves in and out (dist)
    this.yaw = 0; this.yawT = 0; this.pitch = 0.64; this.pitchT = 0.64; this.dist = 9.5; this.distT = 9.5;
    this.camPiv = START.clone(); this.shadowE = 18;
    this.gateTold = new Set();
    this.t = 0;
    occPatch(this.island, [ud.live]);
    occPatch(this.park, [this.park.userData.ground, this.park.userData.pool.water]);
    occPatch(this.fishIsle, [this.fishIsle.userData.ground, this.fishIsle.userData.water]);
    occPatch(this.snowIsle, [this.snowIsle.userData.ground]);
    occPatch(this.farmIsle, [this.farmIsle.userData.ground]);
    this.farm = new FarmCtl(this, this.farmIsle);
    occPatch(this.trainLine, []);
    this.trainMod = new TrainMod(this, this.trainLine);
    // the rocking horses in the play corner by the plaza (horse.js)
    this.horses = new HorseMod(this, this.island);
    // the car east of the plaza (car.js)
    this.car = new CarMod(this, this.island);
    // the other children's cars on the ring roads, each with a child at the wheel once the crowd has loaded
    this.aicars = new AICars(this, this.low); scene.add(this.aicars.group);
    if (this.crowdReady) this.crowdReady.then(() => this.aicars.ready).then(() => this.aicars.seatDrivers(this.crowd));
    this.boat = BOAT_ON ? new BoatMod(this, this.scene) : null;
    this.air = this.player ? new AirMod(this, this.scene) : null;
    // docks round the islands with boats tied up, and ships sailing the open sea (harbor.js)
    this.harbor = new Harbor(this, this.scene);
    // the ski mode: its own valley and long run, drawn instead of the world while she skis (skimode.js)
    this.skiMode = new SkiMode(this); this.skiWorld = null; this.fxScene = null;
    if (this.player) this.rides = new Rides(this, this.park, [new FishMod(this, this.fishIsle), new SnowMod(this, this.snowIsle), this.skiMode, this.trainMod, this.horses, this.car, ...(this.boat ? [this.boat] : []), ...(this.air ? [this.air] : [])]);
    const fw = this.island.getObjectByName('fountainWater'); if (fw) occPatch(fw, []);
    this.occSkip = [this.pen, this.marker, this.props.egg];
    if (this.player) this.occSkip.push(this.player);
    this.makeSignText();
    this.propsReady = Promise.all([useProps ? this.loadProps() : null, flyModels ? this.loadFlyers() : null, haveFishFiles() ? this.loadFish() : null]);
  }

  // the scenery models: trees, benches, fountain, bushes, rocks, bridges (hand-built ones if they fail)
  async loadProps() {
    const ud = this.island.userData;
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const models = await loadPropModels(this.loader);
      const g = placeProps(models, PROP_SPOTS.concat(PARK_SPOTS, FISH_SPOTS, FARM_SPOTS), standY);
      fitRideModels(this.park, models); occPatch(this.park.userData.live, [this.park.userData.ground, this.park.userData.pool.water]);
      PROP_FLOW.c.value.set(FOUNTAIN.x, FOUNTAIN.z); this.fountainY = standY(FOUNTAIN.x, FOUNTAIN.z);
      ud.live.add(g); occPatch(g, []); this.propGroup = g;
    } catch (e) { console.warn('Không tải được cảnh vật', e); occPatch(ud.fallback(), []); }
  }
  // the Meshy fish: the lake's koi take their look, and schools swim in the sea off every beach and under the docks
  async loadFish() {
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const models = await loadFishModels(this.loader);
      lakeLook(this.fishIsle.userData.fishes, models);
      this.seaFish = new SeaFish(models, this.scene);
      DOCKS.forEach((D, i) => {
        const al = D.len * 0.6, si = (i % 2 ? 1 : -1) * (DOCK_W / 2 + 2.2);
        this.seaFish.addSchool({ x: D.x0 + D.dx * al - D.dz * si, z: D.z0 + D.dz * al + D.dx * si, r: 1.8, kind: FISH_KINDS[(i + 3) % FISH_KINDS.length], n: 6 });
      });
    } catch (e) { console.warn('Không tải được cá', e); }
  }
  // a fish's splash: a ring of drops thrown up from the water
  fishSplash(p) {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + Math.random() * 0.4, sp = 0.6 + Math.random() * 0.8; this.spawn('drop', p.clone(), new THREE.Vector3(Math.cos(a) * sp, 1.6 + Math.random() * 1.2, Math.sin(a) * sp), 0.6, 0.12 + Math.random() * 0.06, true); }
  }
  // little splashes where the fountain model's falls land: 3 falls into the pool, 6 spouts into the top bowl
  // (angles in degrees round the middle, read off the model as it stands)
  splashFountain(dt) {
    if (Math.random() > dt * (this.low ? 10 : 22)) return;
    const top = Math.random() < 0.5, list = top ? FALLS_TOP : FALLS_POOL;
    const a = (list[Math.floor(Math.random() * list.length)] + (Math.random() - 0.5) * 10) * Math.PI / 180;
    const r = top ? 0.6 + Math.random() * 0.08 : 1.05 + Math.random() * 0.15, y = this.fountainY + (top ? 1.34 : 0.55);
    const out = 0.25 + Math.random() * 0.35, side = (Math.random() - 0.5) * 0.5;
    const c = Math.cos(a), s = Math.sin(a);
    this.spawn('drop', new THREE.Vector3(FOUNTAIN.x + c * r, y, FOUNTAIN.z + s * r), new THREE.Vector3(c * out - s * side, 0.7 + Math.random() * 0.8, s * out + c * side), 0.45, 0.07 + Math.random() * 0.05, true);
  }
  // butterflies that visit the flowers
  async loadFlyers() {
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const list = await loadButterflies(this.loader, this.low ? 8 : 14);
      const spots = [];
      for (const p of PROP_SPOTS) if (p.k === 'hydrangea' || p.k === 'flowerbush') spots.push({ x: p.x, z: p.z, y: p.h * 0.88 });
      for (const b of BEDS) spots.push({ x: b.x, z: b.z, y: 0.5 });
      this.flySpots = spots;
      list.forEach((m, i) => { makeFlight(m, spots, i); this.scene.add(m); });
      this.bflies = list;
    } catch (e) {
      console.warn('Không tải được bướm', e);
      const old = buildFlyers(this.scene, this.low, false); this.flyers.list = old.list; old.petals.forEach(p => this.scene.remove(p));
    }
  }

  // words on the bridge signs (needs a page; skipped elsewhere)
  makeSignText() {
    if (typeof document === 'undefined') return;
    for (const s of [...this.isles, this.trainLine].flatMap(g => g.userData.signs.map(s => ({ ...s, g })))) {
      const c = document.createElement('canvas'), H = Math.round(512 * s.h / s.w); c.width = 512; c.height = Math.max(64, H);
      const x = c.getContext('2d'); if (!x) continue;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = s.dark ? '#6a3a1a' : s.sub ? '#e0457b' : '#ffffff'; x.font = `900 ${Math.round(c.height * (s.sub ? 0.5 : 0.62))}px Nunito, system-ui, sans-serif`;
      x.fillText(s.text, 256, c.height * (s.sub ? 0.36 : 0.52), 490);
      if (s.sub) { x.fillStyle = '#3a8fd0'; x.font = `800 ${Math.round(c.height * 0.26)}px Nunito, system-ui, sans-serif`; x.fillText(s.sub, 256, c.height * 0.78, 490); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
      m.position.set(s.x, s.y, s.z); m.rotation.y = s.ry; s.g.add(m);
    }
    for (const s of this.signs) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 168;
      const x = c.getContext('2d');
      x.fillStyle = '#7a4a28'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '800 60px Nunito, system-ui, sans-serif'; x.fillText(s.b.name, 256, 62);
      x.fillStyle = '#d94a3d'; x.font = '800 44px Nunito, system-ui, sans-serif'; x.fillText('Sắp mở', 256, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.59), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
      m.position.copy(s.at); m.rotation.y = Math.PI; s.group.add(m);
    }
  }

  // ---------- the pet ----------
  setPet(id, pet) {
    const v = PETS.find(p => p.id === id) || PETS[0];
    if (this.pet) this.petRoot.remove(this.pet);
    if (this.props.halo.parent) this.props.halo.parent.remove(this.props.halo);
    this.mixer = null; this.rig = null; this.petAnim = null; this.petId = v.id;
    this.pet = buildPet(THREE, v); this.petRoot.add(this.pet);
    this.pet.userData.wings.forEach(w => { w.userData.rz = w.rotation.z; });
    this.setStage(pet ? pet.stage : 1, v);
    const m = PET_MODELS[v.id], src = m && (typeof m === 'string' ? m : m.data || m.url);
    this.modelReady = src ? this.loadModel(v.id, src, m) : null;
  }
  setStage(stage, v = PETS.find(p => p.id === this.petId)) {
    this.stage = stage;
    this.petRoot.scale.setScalar(stage === 3 ? 1.22 : stage === 2 ? 1.1 : 1);
    this.props.aura.visible = stage >= 2;
    this.props.aura.userData.mat.color.set(stage === 3 ? 0xffd23f : v.acc);
    const head = this.pet.userData.head;
    if (stage >= 3 && head) { head.add(this.props.halo); this.props.halo.position.set(0, 1.45, -0.1); }
  }
  // A hand-made .glb model for this pet (bytes or a URL); the built-in pet stays if it fails.
  async loadModel(id, src, m) {
    const rigCfg = m.rig, texUrl = m.texture;
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const gltf = typeof src === 'string' ? await this.loader.loadAsync(src)
        : await new Promise((res, rej) => this.loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      if (this.petId !== id) return;
      const model = gltf.scene;
      if (texUrl) {
        const tex = await loadTex(texUrl), nrm = m.normal ? await loadTex(m.normal, true) : null;
        model.traverse(o => { if (o.isMesh) { o.material.map = tex; if (nrm) o.material.normalMap = nrm; o.material.needsUpdate = true; } });
        if (this.petId !== id) return;
      }
      // a model rigged in Meshy walks and runs with its own clips (char.js)
      const skinned = !!(gltf.animations && gltf.animations.some(a => /^walk/i.test(a.name))), quad = !!(m.quad && gltf.animations && gltf.animations.length);
      const rig = rigCfg && !quad && !(gltf.animations && gltf.animations.length) ? rigModel(THREE, model, rigCfg) : null;
      const box = modelBox(model), size = box.getSize(new THREE.Vector3());
      model.scale.setScalar(3.2 / (size.y || 1));
      model.position.y -= modelBox(model).min.y;
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const holder = new THREE.Group(); holder.add(model);
      holder.userData = { body: holder, head: null, eyes: [], wings: [], tail: null, legs: [], model: true };
      this.petRoot.remove(this.pet); this.pet = holder; this.petRoot.add(holder);
      this.rig = rig;
      if (skinned) this.petAnim = new CharAnim(model, gltf.animations, { pet: true });
      else if (quad) this.petAnim = new DogAnim(model, gltf.animations);
      else if (gltf.animations && gltf.animations.length) {
        this.mixer = new THREE.AnimationMixer(model);
        const clip = gltf.animations.find(a => /idle/i.test(a.name)) || gltf.animations[0];
        this.mixer.clipAction(clip).play();
      }
    } catch (e) { console.warn('Không tải được mô hình', id, e); if (this.onModelError) this.onModelError(id, e); }
  }
  // the girl's model: rigged the same way as the pets so her arms and legs move as she walks
  // the girl or the boy (Settings); a change of hero swaps the model and keeps everything else
  setHero(id) {
    if (!this.player || !PLAYER_MODELS[id] || id === this.hero) return;
    this.hero = id;
    if (this.heroModel) this.playerBody.remove(this.heroModel);
    this.heroModel = null; this.heroAnim = null; this.prig = null;
    this.playerReady = this.loadPlayer();
  }
  async loadPlayer() {
    const id = this.hero, M = PLAYER_MODELS[id];
    try {
      if (!this.loader) this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const src = M.data;
      const gltf = await new Promise((res, rej) => this.loader.parse(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '', res, rej));
      const model = gltf.scene;
      if (M.texture) {
        const tex = await loadTex(M.texture);
        const nrm = M.normal ? await loadTex(M.normal, true) : null;
        model.traverse(o => { if (o.isMesh) { o.material.map = tex; if (nrm) o.material.normalMap = nrm; o.material.needsUpdate = true; } });
      }
      if (this.hero !== id) return;
      // a model rigged in Meshy brings its own skeleton and clips; a still model gets the code rig
      const skinned = !!(gltf.animations && gltf.animations.length);
      if (!skinned && M.rig) this.prig = rigModel(THREE, model, M.rig);
      const box = modelBox(model), size = box.getSize(new THREE.Vector3());
      model.scale.setScalar(M.height / (size.y || 1));
      model.position.y -= modelBox(model).min.y;
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.playerBody.add(model); this.heroModel = model;
      // leg length in the world, from the hip to the ground, so each step covers the ground it should
      const sc = M.height / (size.y || 1);
      if (M.rig) this.pleg = (M.rig.legs.hip[1] - M.rig.ground) * sc;
      if (skinned) { this.heroAnim = new CharAnim(model, gltf.animations, { handIn: PLAYER_MODELS[this.hero].handIn }); this.pleg = this.heroAnim.restP.y * sc; }
    } catch (e) { console.warn('Không tải được nhân vật', e); }
  }
  // who the camera follows and the stick moves: the girl when there is one, else the pet
  leadObj() { return this.player || this.pen; }
  standAt(x, z) { return standY(x, z); }
  riding() { return !!(this.rides && this.rides.on); }
  // the ▲ ▼ buttons while she flies one of the aircraft: 'up', 'both' or null
  flyPad() { return this.air && this.rides ? this.air.pad(this.rides.on) : null; }
  rideHint() {
    const h = this.rides ? this.rides.hint() : null;
    if (h != null) return h;
    if (this.farm && this.player && !this.riding() && !this.swimming(this.player)) { const f = this.farm.hint(); if (f) return f; }
    if (this.kids && this.kids.canThrow()) return 'Ném tuyết';
    return null;
  }
  ridePress() {
    if (this.rides && this.rides.hint() != null) this.rides.press();
    else if (this.farm && this.player && !this.riding() && !this.swimming(this.player) && this.farm.hint()) this.farm.press();
    else if (this.kids && this.kids.canThrow()) this.kids.girlThrow();
  }
  // the game's farm as it is now (game.js farmView): what grows on each plot and the fruit left on each tree
  setFarm(view) { if (this.farm) this.farm.setView(view); }
  swimming(o) { return swimAt(o.position.x, o.position.z); }
  walkBusy() { return this.player ? !!(this.fx && this.fx.kind !== 'pat') : this.busy(); }
  setMood(m) { this.mood = m; this.sleeping = m === 'sleep'; }
  setEgg(egg, ready) { this.props.egg.visible = !!egg; this.eggReady = !!ready; if (egg) { const p = this.pen.position; this.props.egg.position.set(p.x + 0.9, standY(p.x + 0.9, p.z + 0.3), p.z + 0.3); } }
  busy() { return this.sleeping || (this.fx && this.fx.kind !== 'pat'); }

  play(kind) {
    const dur = { eat: 2.4, play: 2.6, bath: 2.6, train: 2.3, sleep: 1.0, pat: 0.8, evolve: 3.2, hatch: 2.2, level: 1.6, win: 2, lose: 1.5, egg: 1.5 }[kind] || 1.5;
    this.fx = { kind, t: 0, dur, emitted: 0 };
    if (kind !== 'pat') { const fw = this.player ? this.pwalk : this.walk; this.stopWalk(); this.petRoot.rotation.y = 0; this.pen.rotation.y = this.yaw; fw.face = this.yaw; fw.v = 0; fw.turn = 0; this.pen.updateMatrixWorld(); }
    const P = this.props, f = this.petRoot.position;
    P.bowl.visible = kind === 'eat'; P.ball.visible = kind === 'play'; P.tub.visible = kind === 'bath'; P.dumb.visible = kind === 'train';
    if (kind === 'eat') { P.bowl.position.set(f.x, 0, f.z + 1.35); P.bowl.userData.food.scale.setScalar(1); }
    if (kind === 'bath') P.tub.position.set(f.x, 0, f.z);
    if (kind === 'evolve' || kind === 'hatch' || kind === 'level') this.burst(kind === 'level' ? 'star' : 'sparkle', 26, 2.2);
    if (kind === 'pat') this.burst('heart', 3, 3.2);
  }
  spawn(kind, pos, vel, life = 1.4, size = 0.45, world = false) {
    const t = this.tex[kind];
    const mat = new THREE.SpriteMaterial(t ? { map: t, transparent: true, depthWrite: false } : { color: FALLBACK[kind], transparent: true, depthWrite: false });
    if (!world) { pos = this.pen.localToWorld(pos.clone()); vel = vel.clone().applyQuaternion(this.pen.quaternion).multiplyScalar(PET_SCALE); size *= PET_SCALE; }
    const s = new THREE.Sprite(mat); s.position.copy(pos); s.scale.setScalar(size);
    (this.fxScene || this.scene).add(s);
    this.particles.push({ s, vel, life, age: 0, size, g: world ? 1 : PET_SCALE, rise: kind === 'bubble' || kind === 'z' || kind === 'puff' || kind === 'dust' || kind === 'smoke' });
  }
  burst(kind, n, y = 1.8) {
    const c = this.petRoot.position;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.8 + Math.random() * 1.8;
      this.spawn(kind, new THREE.Vector3(c.x, y * this.petRoot.scale.y, c.z), new THREE.Vector3(Math.cos(a) * sp, 1 + Math.random() * 2, Math.sin(a) * sp), 1.2 + Math.random() * 0.6, 0.3 + Math.random() * 0.25);
    }
  }
  endFx(fx) {
    const P = this.props;
    P.bowl.visible = P.ball.visible = P.tub.visible = P.dumb.visible = false;
    if (['eat', 'play', 'bath', 'train', 'win', 'hatch'].includes(fx.kind)) this.burst('heart', 4, 3);
  }

  // ---------- screen and camera ----------
  resize(w, h) {
    this.r.setSize(w, h, false);
    const a = w / h, cam = this.camera;
    cam.aspect = a;
    // a tall phone screen sees less across, so it sits further back and looks a little more from above
    cam.fov = a >= 1.15 ? 40 : 52;
    this.tall = a < 1.15;
    cam.updateProjectionMatrix();
    this.placeCamera(0);
  }
  drag(dx, dy = 0) { this.yawT -= dx * 0.008; if (dy) this.pitchT = THREE.MathUtils.clamp(this.pitchT + dy * 0.005, 0.22, 1.38); }
  zoom(f) { this.distT = THREE.MathUtils.clamp(this.distT * f, 4.5, 46); }
  turn(rad) { this.yawT += rad; }
  // How far the camera can sit before a house or tree gets in the way (only matters when low).
  camRoom(piv, off) {
    const ox = off.x, oz = off.z, len2 = ox * ox + oz * oz; if (len2 < 1e-6) return 1;
    let f = 1;
    for (const b of BLOCK_BIG) {
      const r = b.r + 0.3, px = b.x - piv.x, pz = b.z - piv.z, t = (px * ox + pz * oz) / len2;
      if (t <= 0.08 || t > 1.1) continue;
      const cx = px - ox * t, cz = pz - oz * t;
      if (cx * cx + cz * cz < r * r) f = Math.min(f, Math.max(0.55, t - r / Math.sqrt(len2)));
    }
    return f;
  }
  placeCamera(dt) {
    const k = dt ? Math.min(1, dt * 7) : 1;
    this.yaw += (this.yawT - this.yaw) * k; this.pitch += (this.pitchT - this.pitch) * k; this.dist += (this.distT - this.dist) * k;
    const d = this.dist * (this.tall ? 1.35 : 1), h = Math.cos(this.pitch);
    const off = new THREE.Vector3(Math.sin(this.yaw) * h, Math.sin(this.pitch), Math.cos(this.yaw) * h).multiplyScalar(d);
    const room = this.pitch > 0.9 || this.camFree ? 1 : this.camRoom(this.camPiv, off);
    this.room = this.room == null || !dt ? room : this.room + (room - this.room) * Math.min(1, dt * (room < this.room ? 6 : 2));
    off.multiplyScalar(this.room);
    const cam = this.camera;
    cam.position.copy(this.camPiv).add(off);
    const gy = standY(cam.position.x, cam.position.z) + 0.8; if (cam.position.y < Math.max(0.6, gy)) cam.position.y = Math.max(0.6, gy);
    cam.lookAt(this.camPiv.x, this.camPiv.y + 0.75, this.camPiv.z);
    // the sun's shadow box grows with the view
    const e = THREE.MathUtils.clamp(d * 1.25, 15, 48);
    if (Math.abs(e - this.shadowE) > 0.5) { this.shadowE = e; Object.assign(this.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, far: 60 + e * 2 }); this.sun.shadow.camera.updateProjectionMatrix(); }
    this.sun.position.set(this.camPiv.x - 12, 22, this.camPiv.z + 12); this.sun.target.position.copy(this.camPiv); this.sun.target.updateMatrixWorld();
    this.sky.position.copy(cam.position);
  }

  // ---------- walking ----------
  setMove(x, y) { this.walk.move.set(x, y); if (x || y) this.stopWalk(); }
  setKey(k, down) { if (down) { this.walk.keys.add(k); this.stopWalk(); } else this.walk.keys.delete(k); }
  clearKeys() { this.walk.keys.clear(); this.walk.move.set(0, 0); }
  stopWalk() { const w = this.walk; w.target = null; w.path = []; w.arrive = null; this.marker.visible = false; }
  walkPath(x, z, arrive) {
    const p = this.leadObj().position, path = this.nav.path(p.x, p.z, x, z);
    if (!path) return false;
    const w = this.walk; w.path = path; w.target = w.path.shift(); w.arrive = arrive || null;
    // a tap close by is a walk, a spot further off a run (the stick walks when pushed a little, runs when pushed right out)
    let len = 0, px = p.x, pz = p.z; for (const q of [w.target, ...path]) { len += Math.hypot(q[0] - px, q[1] - pz); px = q[0]; pz = q[1]; }
    w.pace = len < WALK_UNDER ? WALK_PACE : 1;
    const end = path.length ? path[path.length - 1] : w.target;
    this.marker.position.set(end[0], standY(end[0], end[1]) + 0.04, end[1]); this.marker.visible = true;
    return true;
  }
  walkHome() { this.walkPath(START.x, START.z); }
  // A tap on the screen (nx, ny in -1..1): the pet, a bridge gate, or a spot to walk to.
  tapAt(nx, ny) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const gates = this.signs.map(s => s.group);
    const gh = this.raycaster.intersectObjects(gates, true)[0];
    if (gh) { const s = this.signs.find(s => { let o = gh.object; while (o) { if (o === s.group) return true; o = o.parent; } return false; }); if (s && this.onGate) { this.onGate(s.b); return 'gate'; } }
    if (this.riding()) {
      const r = this.rides.tapRiding(this.raycaster); if (r) return r;
      // fishing: a tap on the ground puts the rod away and walks there
      if (!this.rides.on.walkAway) return false;
      this.rides.leave();
    }
    // a tap on one of the children on the snow island throws a snowball at them
    if (this.kids && !this.walkBusy() && this.kids.tap(this.raycaster)) return 'throw';
    if (this.rides && !this.walkBusy()) { const r = this.rides.tapHit(this.raycaster); if (r) return r; }
    const hit = this.raycaster.intersectObjects([this.island.userData.ground, ...this.isles.map(g => g.userData.ground)], false)[0];
    let pt = hit && hit.point;
    if (!pt) { pt = new THREE.Vector3(); if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt)) return false; }
    if (this.walkBusy()) return false;
    if (this.rides) { const r = this.rides.tapGround(pt.x, pt.z); if (r) return r; }
    if (this.farm && this.player) { const r = this.farm.tapGround(pt.x, pt.z); if (r) return r; }
    return this.walkPath(pt.x, pt.z) ? 'walk' : false;
  }
  hitPet(nx, ny) {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    return this.raycaster.intersectObject(this.petRoot, true).length > 0;
  }
  headAnchor(v) { v.set(1.1, 3.9 * this.petRoot.scale.y, 0); return this.pen.localToWorld(v); }

  stepWalk(dt) {
    const w = this.walk, lead = this.leadObj(), pen = lead.position;
    let dx = 0, dz = 0, sp = 0;
    const busy = this.walkBusy();
    const k = w.keys, kf = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0), kr = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
    const fx = w.move.y + kf, rx = w.move.x + kr;
    if (busy) { if (w.target) this.stopWalk(); }
    else if (fx || rx) {
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      dx = -fx * sy + rx * cy; dz = -fx * cy - rx * sy;
      sp = Math.min(1, Math.hypot(fx, rx));
      if (sp < 0.12) sp = 0;
    } else if (w.target) {
      dx = w.target[0] - pen.x; dz = w.target[1] - pen.z;
      const d = Math.hypot(dx, dz), last = !w.path.length;
      if (d < (last ? 0.15 : 0.45)) {
        if (!last) { w.target = w.path.shift(); dx = w.target[0] - pen.x; dz = w.target[1] - pen.z; sp = 1; }
        else { dx = dz = 0; w.target = null; this.marker.visible = false; if (w.arrive) { const a = w.arrive; w.arrive = null; a(); } }
      } else sp = (last ? Math.min(1, 0.25 + d / 1.6) : 1) * (w.pace || 1); // eases in to the spot where it stops
    }
    // The pet turns toward where it wants to go at a natural rate, slows while it turns sharply,
    // and speeds up and slows down smoothly, so it never slides or spins on the spot.
    const want = Math.hypot(dx, dz) > 0.001 && sp > 0 ? Math.atan2(dx, dz) : null;
    let diff = 0;
    if (want !== null) {
      diff = Math.atan2(Math.sin(want - w.face), Math.cos(want - w.face));
      const rate = 7.5 - 2.5 * w.v, turn = Math.max(-rate * dt, Math.min(rate * dt, diff));
      w.face += turn; diff -= turn;
      w.dist += Math.abs(turn) * 0.32 * (1 - w.v); // turning on the spot takes little steps too
      w.turn += (turn / Math.max(dt, 1e-3) - w.turn) * Math.min(1, dt * 8);
    } else w.turn += (0 - w.turn) * Math.min(1, dt * 6);
    const align = want === null ? 0 : Math.max(0, Math.cos(diff)), goal = sp * align * align;
    const vOld = w.v;
    w.v += (goal - w.v) * (1 - Math.exp(-dt * (goal > w.v ? 5 : 8)));
    if (w.v < 0.004 && goal === 0) w.v = 0;
    w.acc += ((w.v - vOld) / Math.max(dt, 1e-3) - w.acc) * Math.min(1, dt * 6);
    if (w.v > 0.001) {
      const step = w.speed * w.v * dt * (this.player && this.swimming(lead) ? 0.6 : 1), hx = Math.sin(w.face), hz = Math.cos(w.face);
      let nx = pen.x + hx * step, nz = pen.z + hz * step;
      const ok = (x, z) => walkable(x, z) && !blocked(x, z, 0.28);
      if (!ok(nx, nz)) {
        // slide along whatever is in the way
        if (ok(nx, pen.z)) nz = pen.z; else if (ok(pen.x, nz)) nx = pen.x;
        else {
          let best = null;
          for (const a of [0.6, -0.6, 1.1, -1.1]) { const c = Math.cos(a), s = Math.sin(a), ddx = hx * c - hz * s, ddz = hx * s + hz * c, tx = pen.x + ddx * step * 0.8, tz = pen.z + ddz * step * 0.8; if (ok(tx, tz)) { best = [tx, tz]; break; } }
          if (best) { nx = best[0]; nz = best[1]; } else { nx = pen.x; nz = pen.z; }
        }
      }
      const moved = Math.hypot(nx - pen.x, nz - pen.z);
      if (w.target && w.v > 0.3 && Math.abs(diff) < 0.4 && moved < step * 0.2) { w.stuck += dt; if (w.stuck > 0.6) this.stopWalk(); } else w.stuck = 0;
      // a wall stops the feet as well as the body
      if (moved < step * 0.3) w.v *= Math.exp(-dt * 10);
      pen.x = nx; pen.z = nz; w.dist += moved;
      // reaching the closed gate of a bridge
      const br = onBridge(pen.x, pen.z);
      if (br && br.along > br.b.len - 2.2 && !this.gateTold.has(br.b.id)) { this.gateTold.add(br.b.id); if (this.onGate) this.onGate(br.b); }
      if (!br || br.along < br.b.len - 4) this.gateTold.clear();
    }
    w.moving = w.v > 0.04; w.run = w.v;
    if (w.moving || want !== null) w.idle = 0; else w.idle += dt;
    pen.y += (standY(pen.x, pen.z) - pen.y) * Math.min(1, dt * 12);
    if (this.player) {
      const fd = Math.atan2(Math.sin(w.face - lead.rotation.y), Math.cos(w.face - lead.rotation.y));
      lead.rotation.y += want !== null || w.moving ? fd : fd * Math.min(1, dt * 4);
    } else {
      const face = w.face - this.pen.rotation.y;
      const fd = Math.atan2(Math.sin(face - this.petRoot.rotation.y), Math.cos(face - this.petRoot.rotation.y));
      this.petRoot.rotation.y += want !== null || w.moving ? fd : fd * Math.min(1, dt * 4);
    }
    lead.updateMatrixWorld();
    this.camPiv.lerp(pen, 1 - Math.pow(0.02, dt));
    if (this.marker.visible) { const m = this.marker; m.userData.t = (m.userData.t || 0) + dt; const s = 1 + Math.sin(m.userData.t * 6) * 0.12; m.scale.set(s, s, s); }
  }

  // The pet keeps near the girl: it trots after her when she gets a little way off, stops a step
  // behind and to one side, and turns to look at her while she stands still.
  stepFollow(dt) {
    const f = this.pwalk, pen = this.pen.position, P = this.player.position, lead = this.walk;
    const ok = (x, z) => walkable(x, z) && !blocked(x, z, 0.28);
    const busy = this.busy();
    const fwx = Math.sin(lead.face), fwz = Math.cos(lead.face);
    let tx = P.x - fwx * 1.0 + fwz * 0.75, tz = P.z - fwz * 1.0 - fwx * 0.75;
    if (!ok(tx, tz)) { tx = P.x - fwx * 1.1; tz = P.z - fwz * 1.1; }
    if (!ok(tx, tz)) { tx = P.x; tz = P.z; }
    // the way she came: when something stands between them (the side of a platform she went up the stairs of), the
    // pet goes after her along her own footsteps, to the newest one it can reach straight
    const tr = this.trail || (this.trail = []), lt = tr[tr.length - 1];
    if (!lt || Math.hypot(P.x - lt.x, P.z - lt.z) > 0.4) { tr.push({ x: P.x, z: P.z }); if (tr.length > 60) tr.shift(); }
    const clear = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3); for (let k = 1; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; if (!ok(x, z)) return false; } return true; };
    f.wayT = (f.wayT || 0) - dt;
    if (f.wayT <= 0) {
      f.wayT = 0.25; f.way = null;
      if (Math.hypot(tx - pen.x, tz - pen.z) > 0.6 && !clear(pen.x, pen.z, tx, tz)) {
        for (let i = tr.length - 1; i >= 0; i -= 2) if (clear(pen.x, pen.z, tr[i].x, tr[i].z)) { f.way = tr[i]; break; }
      }
    }
    if (f.way) { tx = f.way.x; tz = f.way.z; }
    let dx = tx - pen.x, dz = tz - pen.z;
    const d = Math.hypot(dx, dz), toGirl = Math.hypot(P.x - pen.x, P.z - pen.z);
    // a long way behind (a gate, a jump of the camera): it catches up at once
    if (!busy && !this.sleeping && d > 9) { pen.x = tx; pen.z = tz; pen.y = standY(tx, tz); f.v = 0; this.camPiv.copy(P); return; }
    if (d > 0.9) f.go = true; else if (d < 0.3 || toGirl < 0.75) f.go = false;
    if (f.way && toGirl > 0.75) { f.go = true; if (d < 0.45) f.wayT = 0; }
    const sp = busy || this.sleeping || !f.go ? 0 : Math.min(1, 0.35 + d / 1.6);
    let want = null, diff = 0;
    if (sp > 0) want = Math.atan2(dx, dz);
    else if (!busy && !this.sleeping && toGirl > 0.4) want = Math.atan2(P.x - pen.x, P.z - pen.z);
    if (want !== null) {
      diff = Math.atan2(Math.sin(want - f.face), Math.cos(want - f.face));
      const rate = sp > 0 ? 7.5 - 2.5 * Math.min(1, f.v) : 3, turn = Math.max(-rate * dt, Math.min(rate * dt, diff));
      f.face += turn; diff -= turn;
      f.dist += Math.abs(turn) * 0.32 * (1 - Math.min(1, f.v));
      f.turn += (turn / Math.max(dt, 1e-3) - f.turn) * Math.min(1, dt * 8);
    } else f.turn += (0 - f.turn) * Math.min(1, dt * 6);
    const align = sp > 0 ? Math.max(0, Math.cos(diff)) : 0, goal = sp * align * align;
    const vOld = f.v;
    f.v += (goal - f.v) * (1 - Math.exp(-dt * (goal > f.v ? 5 : 8)));
    if (f.v < 0.004 && goal === 0) f.v = 0;
    f.acc += ((f.v - vOld) / Math.max(dt, 1e-3) - f.acc) * Math.min(1, dt * 6);
    if (f.v > 0.001) {
      const step = PET_FOLLOW_SPEED * f.v * dt * (this.swimming(this.pen) ? 0.6 : 1), hx = Math.sin(f.face), hz = Math.cos(f.face);
      let nx = pen.x + hx * step, nz = pen.z + hz * step;
      if (!ok(nx, nz)) { if (ok(nx, pen.z)) nz = pen.z; else if (ok(pen.x, nz)) nx = pen.x; else { nx = pen.x; nz = pen.z; } }
      const moved = Math.hypot(nx - pen.x, nz - pen.z);
      if (moved < step * 0.3) f.v *= Math.exp(-dt * 10);
      pen.x = nx; pen.z = nz; f.dist += moved;
    }
    f.moving = f.v > 0.04;
    pen.y += (standY(pen.x, pen.z) - pen.y) * Math.min(1, dt * 12);
    const face = f.face - this.pen.rotation.y;
    const fd = Math.atan2(Math.sin(face - this.petRoot.rotation.y), Math.cos(face - this.petRoot.rotation.y));
    this.petRoot.rotation.y += want !== null || f.moving ? fd : fd * Math.min(1, dt * 4);
    this.pen.updateMatrixWorld();
  }
  // the girl's arms and legs swing with the ground she covers
  animatePlayer(dt, t) {
    if (!this.prig && !this.heroAnim) return;
    const w = this.walk, amt = Math.min(1, w.v * 1.8 + Math.abs(w.turn) * 0.08), ease = amt * amt * (3 - 2 * amt);
    // longer steps the faster she goes; the step length follows the swing of the legs, so the feet don't slide
    const amp = 0.36 + 0.2 * w.v, stride = Math.max(0.5, 4 * (this.pleg || 0.55) * Math.sin(amp) * 0.92);
    const moved = w.dist - this.pdist; this.pdist = w.dist;
    this.pph += Math.max(0, Math.min(1, moved)) / stride * Math.PI * 2;
    // standing still, the feet come back together on the next step
    if (ease < 0.02) { const k = Math.round(this.pph / Math.PI) * Math.PI; this.pph += (k - this.pph) * Math.min(1, dt * 6); }
    const ph = this.pph;
    // highest as one foot passes the other, lowest with both feet down
    const up = (1 + Math.cos(ph * 2)) / 2;
    const b = this.playerBody, rp = this.rides && this.rides.poses(), ride = rp && rp.girl;
    const swim = !rp && this.swimming(this.player);
    // in the pool she lies on the water, kicking; on a ride she sits; on a lounger she lies back
    this.swimK = (this.swimK || 0) + ((swim ? 1 : 0) - (this.swimK || 0)) * Math.min(1, dt * 5);
    // leaning back against the lounger, turned about the hips
    if (ride) { const a = rp.lie ? -0.85 : 0; b.position.set(0, 0.5 - 0.5 * Math.cos(a), -0.5 * Math.sin(a)); b.rotation.set(a, 0, 0); }
    else if (this.swimK > 0.01) {
      const k = this.swimK;
      // the swimming clip already lies her down in the water; the made swim pose needs her tipped over
      if (this.heroAnim && this.heroAnim.has('swim')) { b.position.set(0, 0, 0); b.rotation.set(0, 0, Math.sin(t * 3.5) * 0.04 * k); }
      else { b.position.set(0, 0.1 * k + Math.sin(t * 3) * 0.02 * k, -0.75 * k); b.rotation.set(1.35 * k, 0, Math.sin(t * 3.5) * 0.08 * k); }
    }
    else {
      b.position.set(0, (up - 0.5) * 0.045 * ease + 0.02 * ease, 0);
      b.rotation.set((0.03 + 0.05 * w.v + Math.max(-0.04, Math.min(0.06, w.acc * 0.02))) * ease, 0,
        Math.sin(ph) * 0.03 * ease - Math.max(-0.12, Math.min(0.12, w.turn * w.v * 0.04)));
    }
    const throwK = !ride && !swim && this.throwT > 0 ? Math.min(1, this.throwT / 0.5) : null;
    if (this.heroAnim) {
      // the Meshy skeleton: the walk and run clips carry her own bob and sway, so the body stays still under them
      if (!ride && !(this.swimK > 0.01)) { b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); }
      const walking = !ride && !swim && throwK == null && !(rp && rp.fishing);
      // the fishing rod: her right hand near its butt, the left further up the handle
      const rod = rp && !ride && rp.rod, wheel = rp && ride === 'drive' && rp.wheel;
      // or the steering wheel of the car, both hands on its rim
      const grip = !this.heroAnim.hold ? null : rod ? rodGrip(rod, 'z', 0.04, 0.04 + this.heroAnim.hold.gap) : wheel ? ringGrip(wheel, wheel.userData.r) : null;
      this.heroAnim.update({ grip, t, dt, moved, speed: w.speed * w.v * (swim ? 0.6 : 1), walk: walking ? ease : 0, pose: ride || null, swim, fishing: rp && !ride ? rp.fishing : null, board: rp ? rp.board : null, rowPh: rp ? rp.rowPh : 0, rock: rp ? rp.rock : 0, throwK });
      return;
    }
    if (this.prig) poseRig(this.prig, { t, dt, throwK, walk: !ride && !swim && throwK == null && ease > 0.01, walkAmt: ease, walkPh: ph, stepAmp: amp, stepLift: 0.05 + 0.04 * w.v, twist: 0.1, hopAir: 0.7, turn: w.turn, climb: false, ride: ride || null, swim, rowPh: rp ? rp.rowPh : 0, board: rp ? rp.board : null, draw: 0, fishing: rp && !ride ? rp.fishing : null, kind: null, ft: 0, p: 0, sleeping: false, sad: false, happy: false });
  }

  // ---------- each frame ----------
  update(dt) {
    this.t += dt; const t = this.t;
    // in the ski mode only its valley moves; the islands wait as they are
    if (this.skiWorld) { this.skiWorld.frame(dt); if (this.mixer) this.mixer.update(dt); this.animatePet(dt, t); if (this.player) this.animatePlayer(dt, t); this.stepParticles(dt); return; }
    if (this.walk.keys.has('turnL')) this.yawT += dt * 2.2;
    if (this.walk.keys.has('turnR')) this.yawT -= dt * 2.2;
    // fishing: moving the stick puts the rod away
    if (this.riding() && this.rides.on.walkAway && this.rides.on.t > 0.6) { const w = this.walk, k = w.keys; if (w.move.length() > 0.3 || k.has('up') || k.has('down') || k.has('left') || k.has('right')) this.rides.leave(); }
    if (this.rides) this.rides.update(dt); else this.trainMod.update(dt, null);
    if (this.riding()) { this.marker.visible = false; this.camPiv.lerp(this.player.position, 1 - Math.pow(0.002, dt)); }
    else {
      this.stepWalk(dt);
      if (this.player) this.stepFollow(dt);
    }
    this.placeCamera(dt);
    for (const a of this.anim) a.update(t, dt);
    if (this.harbor) this.harbor.update(dt);
    if (this.seaFish) this.seaFish.update(this.camera.position, t, dt, (k, p) => this.fishSplash(p));
    this.water.material.uniforms.uTime.value = t;
    for (const c of this.clouds.children) { c.position.x += c.userData.speed * dt; if (c.position.x > 260) c.position.x -= 520; }
    this.stepFlyers(dt, t);
    // smoke from the chimney
    if (Math.random() < dt * 2.2) this.spawn('puff', this.chimney.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2)), new THREE.Vector3(0.25 + Math.random() * 0.15, 0.7, -0.1), 3.2, 0.6 + Math.random() * 0.4, true);
    // the fountain splashes
    PROP_FLOW.t.value = t;
    if (this.propGroup) { this.splashFountain(dt); propsLod(this.propGroup, this.camera.position); }
    else if (Math.random() < dt * 14) { const a = Math.random() * 6.28; this.spawn('drop', new THREE.Vector3(Math.cos(a) * 0.15, 3.3, 1.5 + Math.sin(a) * 0.15), new THREE.Vector3(Math.cos(a) * 0.9, 1.6 + Math.random(), Math.sin(a) * 0.9), 0.9, 0.12, true); }
    this.updateOcc();
    if (this.mixer) this.mixer.update(dt);
    this.animatePet(dt, t);
    if (this.player) this.animatePlayer(dt, t);
    if (this.kids) this.kids.update(dt);
    if (this.aicars) this.aicars.update(dt);
    if (this.crowd) this.crowd.update(dt);
    if (this.props.aura.visible) { this.props.aura.rotation.y += dt * 0.8; this.props.aura.userData.mat.opacity = 0.55 + Math.sin(t * 3) * 0.25; }
    if (this.props.egg.visible) {
      const e = this.props.egg;
      e.rotation.z = this.eggReady ? Math.sin(t * 14) * 0.12 * (Math.sin(t * 1.5) > 0.3 ? 1 : 0.15) : Math.sin(t * 1.2) * 0.03;
      if (this.eggReady && Math.random() < dt * 2) this.spawn('sparkle', e.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * PET_SCALE, 1.2 * PET_SCALE, 0.3 * PET_SCALE)), new THREE.Vector3(0, 0.2, 0), 1, 0.1, true);
    }
    if (this.stage >= 3 && Math.random() < dt * 1.5) { const c = this.petRoot.position; this.spawn('sparkle', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2.4, 0.5 + Math.random() * 2.5, c.z + (Math.random() - 0.5) * 1.5), new THREE.Vector3(0, 0.4, 0), 1.2, 0.18); }
    if (this.sleeping && Math.random() < dt * 0.9) { const c = this.petRoot.position; this.spawn('z', new THREE.Vector3(c.x + 0.6, 3.0 * this.petRoot.scale.y, c.z + 0.4), new THREE.Vector3(0.35, 0.55, 0), 2.2, 0.35); }
    this.stepParticles(dt);
  }
  stepParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.s.position.addScaledVector(p.vel, dt);
      p.vel.y -= (p.rise ? -0.2 : 1.4 / p.g * (p.g === 1 ? 3 : 1)) * dt * p.g;
      const k = p.age / p.life;
      p.s.material.opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
      p.s.scale.setScalar(p.size * (k < 0.15 ? k / 0.15 : 1) * (p.rise && p.g === 1 ? 1 + k * 1.5 : 1));
      if (p.age >= p.life) { p.s.removeFromParent(); p.s.material.dispose(); this.particles.splice(i, 1); }
    }
  }
  stepFlyers(dt, t) {
    const pet = this.pen.position;
    for (const m of this.bflies) stepFlight(m, Math.min(dt, 0.1), t, this.flySpots, pet);
    for (const g of this.flyers.list) {
      const u = g.userData, a = t * 0.35 + u.ph;
      const x = u.cx + Math.cos(a) * u.rad, z = u.cz + Math.sin(a * 1.3) * u.rad;
      const nx = u.cx + Math.cos(a + 0.05) * u.rad, nz = u.cz + Math.sin((a + 0.05) * 1.3) * u.rad;
      g.position.set(x, 1.2 + Math.sin(t * 2 + u.ph) * 0.4, z); g.rotation.y = Math.atan2(nx - x, nz - z);
      const f = Math.sin(t * 18 + u.ph) * 0.9; u.l.rotation.y = f; u.r.rotation.y = -f;
    }
    const trees = CHERRIES;
    this.flyers.petals.forEach((p, i) => {
      const u = p.userData, tr = trees[i % trees.length], life = 6, q = ((t * u.sp + u.ph) % life) / life;
      p.position.set(tr[0] + Math.sin(u.ph * 3 + t * 0.9) * 1.6 + q * 2.5, 3.6 * (1 - q) + 0.05, tr[1] + Math.cos(u.ph * 2 + t * 0.7) * 1.6);
      p.rotation.set(t * 2 + u.ph, t * 1.3, 0);
    });
  }

  animatePet(dt, t) {
    if (!this.pet) return;
    const ud = this.pet.userData, root = this.pet, body = ud.body;
    const fx = this.fx; let kind = null, p = 0;
    if (fx) { fx.t += dt; p = fx.t / fx.dur; kind = fx.kind; if (p >= 1) { this.endFx(fx); this.fx = null; kind = null; } }
    const sad = this.mood === 'sad', happy = this.mood === 'happy';
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
    const breath = this.sleeping ? Math.sin(t * 1.4) : Math.sin(t * 2.4);
    if (!ud.model) body.scale.set(1, 1 + breath * 0.018, 1); else body.position.y = Math.max(0, breath * 0.03);
    if (ud.head) { ud.head.rotation.set(sad ? 0.18 : 0, Math.sin(t * 0.5) * 0.12, Math.sin(t * 0.8) * 0.05); if (this.sleeping) ud.head.rotation.set(0.38, 0.25, 0.15); }
    if (ud.tail) ud.tail.rotation.set(0, Math.sin(t * (happy ? 7 : sad ? 1.6 : 4)) * (sad ? 0.08 : happy ? 0.4 : 0.25), Math.sin(t * 2) * 0.05);
    ud.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = w.userData.rz + s * (Math.sin(t * (this.sleeping ? 0.8 : 2.4)) * 0.08 + (happy ? 0.05 : 0)); });
    let eyeY = 1;
    if (this.sleeping) eyeY = 0.08;
    else {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) { this.blinkT = 0; this.nextBlink = 2 + Math.random() * 3.5; }
      if (this.blinkT >= 0) { this.blinkT += dt; const b = this.blinkT; eyeY = b < 0.07 ? 1 - (b / 0.07) * 0.9 : b < 0.14 ? 0.1 + ((b - 0.07) / 0.07) * 0.9 : 1; if (b >= 0.14) this.blinkT = -1; }
    }
    ud.eyes.forEach(e => e.scale.set(1, eyeY, 1));
    const c = this.petRoot.position;
    const emit = (every, fn) => { if (fx && fx.t - fx.emitted >= every) { fx.emitted = fx.t; fn(); } };
    if (kind === 'eat') {
      if (ud.head) ud.head.rotation.x = 0.35 + Math.abs(Math.sin(fx.t * 9)) * 0.25;
      root.position.z = 0.15;
      this.props.bowl.userData.food.scale.setScalar(Math.max(0.01, 1 - p));
      emit(0.22, () => this.spawn('crumb', new THREE.Vector3(c.x + (Math.random() - 0.5) * 0.6, 0.6, c.z + 1.3), new THREE.Vector3((Math.random() - 0.5), 1.2, 0.3), 0.6, 0.12));
    } else if (kind === 'play') {
      const hop = Math.abs(Math.sin(fx.t * Math.PI * 1.6));
      root.position.y = hop * 0.9; root.rotation.y = p > 0.55 ? (p - 0.55) / 0.45 * Math.PI * 2 : 0;
      const bt = fx.t * 2.4;
      this.props.ball.position.set(c.x + Math.sin(bt) * 1.8, 0.32 + Math.abs(Math.sin(bt * 2.2)) * 1.4, c.z + 1.2 + Math.cos(bt) * 0.5);
      this.props.ball.rotation.x += dt * 8;
      emit(0.35, () => this.spawn('note', new THREE.Vector3(c.x + (Math.random() - 0.5) * 1.5, 2.8, c.z), new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.8, 0), 1.2, 0.35));
    } else if (kind === 'bath') {
      root.rotation.y = Math.sin(fx.t * 12) * 0.18 * (1 - p); root.position.y = 0.12;
      emit(0.09, () => this.spawn('bubble', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 2, c.z + (Math.random() - 0.3) * 1.2), new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.5, 0), 1.6, 0.2 + Math.random() * 0.3));
      if (p > 0.8) emit(0.05, () => this.spawn('drop', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2, 2, c.z), new THREE.Vector3((Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 2), 0.8, 0.18));
    } else if (kind === 'train') {
      const hop = Math.abs(Math.sin(fx.t * Math.PI * 3));
      root.position.y = hop * 0.45; root.scale.set(1 + (1 - hop) * 0.06, 1 - (1 - hop) * 0.08, 1 + (1 - hop) * 0.06);
      this.props.dumb.position.set(c.x, 2.6 * this.petRoot.scale.y + Math.sin(fx.t * 9.4) * 0.35, c.z + 0.9);
      this.props.dumb.rotation.z = Math.sin(fx.t * 4) * 0.2;
      emit(0.3, () => this.spawn('star', new THREE.Vector3(c.x + (Math.random() - 0.5) * 2, 1.5, c.z + 0.5), new THREE.Vector3((Math.random() - 0.5) * 2, 2, 0), 0.9, 0.3));
    } else if (kind === 'pat') {
      root.position.y = Math.sin(p * Math.PI) * 0.35; root.scale.set(1 + Math.sin(p * Math.PI) * 0.05, 1 - Math.sin(p * Math.PI) * 0.03, 1);
    } else if (kind === 'evolve') {
      root.position.y = Math.sin(p * Math.PI) * 1.2; root.rotation.y = p * Math.PI * 4;
      emit(0.06, () => this.spawn('sparkle', new THREE.Vector3(c.x + (Math.random() - 0.5) * 3, Math.random() * 4, c.z + (Math.random() - 0.5) * 2), new THREE.Vector3(0, 1, 0), 1, 0.3));
    } else if (kind === 'hatch' || kind === 'level' || kind === 'win') {
      root.position.y = Math.abs(Math.sin(fx.t * Math.PI * 2)) * 0.6;
      if (kind === 'win') emit(0.15, () => this.spawn('star', new THREE.Vector3(c.x, 3, c.z), new THREE.Vector3((Math.random() - 0.5) * 3, 2, 0), 1, 0.35));
    } else if (kind === 'lose') {
      if (ud.head) ud.head.rotation.x = 0.4; root.rotation.y = Math.sin(fx.t * 3) * 0.2;
    }
    // walking: the steps follow the ground actually covered, so the feet never slide;
    // the body shifts its weight from foot to foot, leans into turns and tips forward as it sets off
    const w = this.player ? this.pwalk : this.walk, hop = this.rig ? this.rig.c.gait === 'hop' : false;
    const amt = kind ? 0 : Math.min(1, w.v * 1.6 + Math.abs(w.turn) * 0.08), ease = amt * amt * (3 - 2 * amt);
    const STRIDE = 1.45, HOP = 1.75, AIR = 0.7;
    const ph = w.dist / STRIDE * Math.PI * 2, q = (w.dist / HOP) % 1;
    const lean = Math.max(-0.16, Math.min(0.16, w.turn * w.v * 0.045));
    let hx = 0;
    (ud.legs || []).forEach(l => l.rotation.set(0, 0, 0));
    if (ease > 0.01 && !this.petAnim) {
      if (hop) {
        // a bunny hop: up and forward nose first, down front paws first, a soft squash on landing
        const air = q < AIR ? Math.sin(q / AIR * Math.PI) : 0, gq = q < AIR ? 0 : (q - AIR) / (1 - AIR), land = Math.sin(gq * Math.PI);
        root.position.y += air * 0.42 * ease;
        root.rotation.x += (q < AIR ? -0.16 + 0.34 * (q / AIR) : 0.18 * (1 - gq)) * ease;
        root.scale.set(1 + land * 0.04 * ease, 1 - land * 0.06 * ease + air * 0.03 * ease, 1 + land * 0.04 * ease);
      } else {
        // two small dips per stride, one as each foot takes the weight
        const bob = (1 + Math.cos(ph * 2)) / 2; // up as the feet pass, down with both feet planted
        root.position.y += bob * 0.07 * ease;
        root.rotation.z += Math.sin(ph) * 0.035 * ease;
        root.rotation.x += (0.05 + Math.max(-0.05, Math.min(0.08, w.acc * 0.03))) * ease;
        hx = -bob * 0.05 * ease; // the head stays steadier than the body
        const sw = Math.sin(ph) * 0.55 * ease, lift = l => Math.max(0, l);
        if (ud.legs && ud.legs.length === 4) {
          ud.legs[0].rotation.x = sw; ud.legs[3].rotation.x = sw;      // one diagonal pair
          ud.legs[2].rotation.x = -sw; ud.legs[1].rotation.x = -sw;    // and the other
          ud.legs.forEach((l, i) => { l.userData.y0 ??= l.position.y; l.position.y = l.userData.y0 + lift((i === 0 || i === 3 ? 1 : -1) * Math.cos(ph)) * 0.06 * ease; });
        }
      }
      root.rotation.z -= lean;
      ud.wings.forEach((wg, i) => { wg.rotation.z = wg.userData.rz + Math.sin(ph * 2) * 0.12 * ease * (i % 2 ? -1 : 1); });
    } else if (ud.legs) ud.legs.forEach(l => { if (l.userData.y0 !== undefined) l.position.y = l.userData.y0; });
    // the head looks into a turn before the body gets there
    if (ud.head && !kind && !this.sleeping) { ud.head.rotation.y += Math.max(-0.35, Math.min(0.35, w.turn * 0.09)); ud.head.rotation.x += hx; }
    const rp = this.rides && this.rides.poses(), pride = rp && rp.pet, pswim = !rp && !!this.player && this.swimming(this.pen);
    if (pswim) { root.rotation.x = 0.5; root.position.y = 0.2; }
    if (this.petAnim) {
      // the Meshy hamster: its walk and run clips at the pace of the ground covered, its care actions made with its paws
      const moved = Math.max(0, w.dist - (this.petDist ?? w.dist)); this.petDist = w.dist;
      this.petAnim.update({ t, dt, moved, speed: (this.player ? PET_FOLLOW_SPEED : w.speed) * w.v, walk: !pride && !kind && !pswim ? ease : 0, pose: pride || null, swim: pswim, kind, ft: fx ? fx.t : 0, sleeping: this.sleeping, sad, happy });
    }
    if (this.rig) poseRig(this.rig, { t, dt, walk: !pride && ease > 0.01, walkAmt: ease, walkPh: hop ? q * Math.PI : ph, hopAir: AIR, turn: w.turn, climb: false, ride: pride || null, swim: pswim, rowPh: 0, board: null, draw: 0, fishing: null, kind, ft: fx ? fx.t : 0, p: fx ? fx.t / fx.dur : 0, sleeping: this.sleeping, sad, happy });
    // a fairy hovers a little above the ground and drifts up and down
    if (this.rig && this.rig.c.hover) root.position.y += this.rig.c.hover * 1.4 + Math.sin(t * 2.2) * 0.12;
    if (!kind && happy && Math.random() < dt * 0.25) this.spawn('heart', new THREE.Vector3(c.x + (Math.random() - 0.5), 3.4 * this.petRoot.scale.y, c.z), new THREE.Vector3(0, 0.6, 0), 1.4, 0.32);
  }

  updateOcc() {
    const pet = (this.player || this.petRoot).getWorldPosition(OCC.uOccPet.value); pet.y += 0.5;
    const cam = OCC.uOccCam.value.copy(this.camera.position);
    const len = cam.distanceTo(pet);
    OCC.uOccTMax.value = len > 1.5 ? 1 - 0.85 / len : 0;
    OCC.uOccR.value = 1.3;
    OCC.uOccOn.value = 1;
  }
  render() { const w = this.skiWorld; this.r.render(w ? w.scene : this.scene, this.camera); }
}

// big things the camera should not sit inside
import { HOUSE, WINDMILL, GAZEBO, FOUNTAIN, TREES, BEDS } from './island.js';
const BLOCK_BIG = [{ x: HOUSE.x, z: HOUSE.z, r: 4.2 }, { x: WINDMILL.x, z: WINDMILL.z, r: 2.2 }, { x: GAZEBO.x, z: GAZEBO.z, r: 3.1 }, { x: FOUNTAIN.x, z: FOUNTAIN.z, r: 2.1 }, ...TREES.map(([x, z, k, s]) => ({ x, z, r: (k === 'palm' ? 0.5 : 1.4) * s }))];
BLOCK_BIG.push({ x: FX + FK.hut.x, z: FZ + FK.hut.z, r: 2.8 }, { x: SX + SK.lodge.x, z: SZ + SK.lodge.z, r: 4.2 }, { x: SX + SK.igloo.x, z: SZ + SK.igloo.z, r: 2.4 });
BLOCK_BIG.push({ x: PX + PK.carousel.x, z: PZ + PK.carousel.z, r: 3.3 }, { x: PX + PK.tower.x, z: PZ + PK.tower.z, r: 1.6 }, { x: PX + PK.teacups.x, z: PZ + PK.teacups.z, r: 2 });
const CHERRIES = TREES.filter(t => t[2] === 'cherry');

// a model's size as it stands: a skinned mesh keeps its box from the first time it is asked, and its bones
// may not have been placed yet then, so they are placed first and the box is worked out afresh
function modelBox(model) {
  model.updateMatrixWorld(true);
  model.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); o.boundingBox = null; } });
  return new THREE.Box3().setFromObject(model);
}
// a model's colour picture: a URL in the page, or { rgba, size } in node tools
async function loadTex(t, linear) {
  let tex;
  if (typeof t === 'string') { tex = await new THREE.TextureLoader().loadAsync(t); tex.flipY = false; }
  else { tex = new THREE.DataTexture(t.rgba, t.size, t.size, THREE.RGBAFormat); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; }
  tex.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// the girl walks at a child's pace; the pet keeps up with her
const PLAYER_SPEED = 2.6, PET_FOLLOW_SPEED = 3.2;
const WALK_UNDER = 7, WALK_PACE = 0.48; // a tap nearer than this many metres walks, at this part of full speed
const FALLS_POOL = [68, 178, 296], FALLS_TOP = [5, 80, 135, 175, 210, 285];

export function makeRenderer(canvas, low) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
  r.shadowMap.enabled = true;
  r.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.08;
  return r;
}
