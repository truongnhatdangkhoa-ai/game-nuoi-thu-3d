// The other children ("người chơi AI") on the home island, the fun island, the fishing island and the farm, each one
// made from the Meshy girl or boy (a different size and a light tint of colour each), and some with a pet
// (a Meshy hamster or corgi) trotting after them. They walk about, stop to chat with each other, sit on the
// benches, take turns on the rocking horse when the player is not on it, and fish from the piers and the bank.
// The snow island has its own thirty children (snowkids.js).
// Phones: each child is one skinned model, so only those near the camera are drawn and moved (about a dozen at
// a time, the islands are far apart), and the far ones are moved every other frame. 'low' quality has fewer.
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { HOME, PARK, FISH, FARM, islandU, walkable, blocked, zoneAt, swimAt, BENCHES, NAV_BOUNDS } from './island.js';
import { FISH_SPOTS_AT, FISH_SPOTS } from './fishisle.js';
import { PARK_SPOTS } from './park.js';
import { FARM_SPOTS } from './farmisle.js';
import { PLAYER_MODELS, PET_MODELS } from './models.js';
import { CharAnim, rodGrip, ringGrip } from './char.js';
import { DogAnim } from './dog.js';
import { makeNav } from './nav.js';
import { FX } from './fishisle.js';
import { PZ } from './park.js';
import { SX } from './snowisle.js';

const PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
// how many on each island: children, and how many of them have a pet with them
export const CROWD = {
  home: { isl: HOME, kids: 8, pets: 4 }, park: { isl: PARK, kids: 10, pets: 4 }, fish: { isl: FISH, kids: 6, pets: 2 },
  farm: { isl: FARM, kids: 6, pets: 2 },
};
export const CROWD_LOW = { home: [5, 2], park: [6, 2], fish: [3, 1], farm: [3, 1] };
const _dp = new THREE.Vector3(), _dq = new THREE.Quaternion(), _dv = new THREE.Vector3(), _de = new THREE.Euler();
const SHOW = 46, NEAR = 22;                  // drawn within this many metres of the camera's centre; moved every frame within NEAR
const TINTS = [0xffffff, 0xffe2e2, 0xdfeeff, 0xe4ffdc, 0xfff1cf, 0xeee0ff, 0xffe6f4, 0xdcfaf6];
const PET_TINTS = [0xffffff, 0xfff0dc, 0xf2e6da, 0xffe8e8, 0xe8e2d8];

// open ground to walk to on an island (world coordinates)
function spotsOn(id, isl) {
  const out = [];
  for (let x = isl.x - isl.r; x <= isl.x + isl.r; x += 1.8) for (let z = isl.z - isl.r; z <= isl.z + isl.r; z += 1.8) {
    if (islandU(isl, x, z) > 0.8) continue;
    const zn = zoneAt(x, z); if ((zn ? zn.id : 'home') !== id) continue;
    if (!walkable(x, z) || blocked(x, z, 0.8) || swimAt(x, z)) continue;
    out.push([x, z]);
  }
  return out;
}
// bench seats: two a bench, facing the way the bench faces
function seatsOf(list) {
  const out = [];
  for (const b of list) for (const s of [-0.42, 0.42]) out.push({ x: b.x + Math.cos(b.ry) * s, z: b.z - Math.sin(b.ry) * s, face: b.ry, y: 0.56, busy: null });
  return out;
}

export class Crowd {
  constructor(stage, nav, low) {
    this.st = stage; this.nav = nav; this.low = !!low;
    this.group = new THREE.Group(); this.group.name = 'crowd';
    this.kids = []; this.pets = []; this.t = 0; this.frame = 0;
    this.spots = {}; for (const [id, c] of Object.entries(CROWD)) this.spots[id] = spotsOn(id, c.isl);
    const bench = l => l.filter(p => /^bench/.test(p.k));
    this.seats = { home: seatsOf(BENCHES), park: seatsOf(bench(PARK_SPOTS)), fish: seatsOf(bench(FISH_SPOTS)), farm: seatsOf(bench(FARM_SPOTS)) };
    this.fishSpots = FISH_SPOTS_AT.map(s => ({ ...s, busy: null }));
    this.ready = null;
  }
  // the models: parsed once, then copied for each child and pet
  async load(parse, loadTex) {
    // their own map of where they can walk: like the player's, but they keep out of the water
    this.nav = makeNav(NAV_BOUNDS, (x, z) => !walkable(x, z) || blocked(x, z, 0.35) || swimAt(x, z));
    const get = async M => {
      if (!M || !M.data) return null;
      const gltf = await parse(M.data); const tex = M.texture ? await loadTex(M.texture) : null;
      // the crowd is seen from further off: its colour pictures at 1024 px save memory on phones
      const im = tex && tex.image;
      if (im && im.width > 1024 && typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0, 1024, 1024); tex.image = c; tex.needsUpdate = true; }
      gltf.scene.traverse(o => { if (o.isMesh) { if (tex) o.material.map = tex; o.material.needsUpdate = true; } });
      return gltf;
    };
    const src = { girl: await get(PLAYER_MODELS.girl), boy: await get(PLAYER_MODELS.boy), hamster: await get(PET_MODELS.hamster), corgi: await get(PET_MODELS.corgi) };
    if (!src.girl && !src.boy) return;
    this.src = src;
    let n = 0;
    for (const [id, c] of Object.entries(CROWD)) {
      const [nk, np] = this.low ? CROWD_LOW[id] : [c.kids, c.pets];
      for (let i = 0; i < nk; i++) {
        const kind = (n++ % 2 === 0 ? 'girl' : 'boy'), g = src[kind] || src.girl || src.boy;
        const kid = this.makeKid(g, kind, id, i);
        if (i < np) { const pk = (i % 2 ? 'corgi' : 'hamster'), pg = src[pk] || src.hamster || src.corgi; if (pg) kid.pet = this.makePet(pg, pk, kid); }
      }
    }
  }
  copy(gltf, height, tint) {
    const model = skClone(gltf.scene);
    model.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(tint); o.castShadow = !this.low; o.receiveShadow = false; o.frustumCulled = false; } });
    model.updateMatrixWorld(true);
    model.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); o.boundingBox = null; } });
    const box = new THREE.Box3().setFromObject(model), sz = box.getSize(new THREE.Vector3());
    model.scale.setScalar(height / (sz.y || 1)); model.updateMatrixWorld(true);
    model.position.y -= new THREE.Box3().setFromObject(model).min.y;
    return model;
  }
  makeKid(gltf, kind, isl, i) {
    const h = rnd(1.42, 1.72), obj = new THREE.Group(), model = this.copy(gltf, h, pick(TINTS)); obj.add(model); this.group.add(obj);
    const anim = new CharAnim(model, gltf.animations, { handIn: (PLAYER_MODELS[kind] || {}).handIn });
    const [x, z] = pick(this.spots[isl]);
    const k = { obj, model, anim, kind, h, isl, x, z, face: rnd(-PI, PI), state: 'idle', t: rnd(0, 4), wait: rnd(2, 6), path: [], speed: rnd(1.05, 1.45), v: 0, moved: 0, seat: null, spot: null, mate: null, rod: null, skip: i % 2 };
    obj.position.set(x, this.st.standAt(x, z), z);
    this.kids.push(k); return k;
  }
  // a child at the wheel of one of the other cars (aicars.js): sits on the seat marker, hands on the wheel
  addDriver(seat, wheel, i) {
    const src = this.src; if (!src) return null;
    const kind = i % 2 ? 'girl' : 'boy', g = src[kind] || src.girl || src.boy;
    const k = this.makeKid(g, kind, 'home', 100 + i);
    k.state = 'drive'; k.seatM = seat; k.wheel = wheel; k.skip = 0;
    return k;
  }
  makePet(gltf, kind, owner) {
    const obj = new THREE.Group(), model = this.copy(gltf, kind === 'corgi' ? rnd(0.62, 0.78) : rnd(0.6, 0.72), pick(PET_TINTS)); obj.add(model); this.group.add(obj);
    const anim = kind === 'corgi' ? new DogAnim(model, gltf.animations) : new CharAnim(model, gltf.animations, { pet: true });
    const p = { obj, model, anim, kind, owner, x: owner.x - 1, z: owner.z, face: owner.face, v: 0, moved: 0, play: 0, ft: 0, side: Math.random() < 0.5 ? -1 : 1 };
    obj.position.set(p.x, this.st.standAt(p.x, p.z), p.z);
    this.pets.push(p); return p;
  }

  // ---- what each child does next ----
  plan(k) {
    const r = Math.random(), seats = this.seats[k.isl];
    k.t = 0; k.path = []; k.mate = null;
    const horse = this.st.horses;
    if (k.isl === 'home' && horse && r < 0.14 && horse.npcFree()) { horse.npc = k; k.state = 'toHorse'; const e = horse.npcEntry(); return this.go(k, e[0], e[1]); }
    if (k.isl === 'fish' && r < 0.5) {
      const s = this.fishSpots.filter(s => !s.busy && !this.nearPlayer(s.x, s.z, 2));
      if (s.length) { const sp = pick(s); sp.busy = k; k.spot = sp; k.state = 'toFish'; return this.go(k, sp.x, sp.z); }
    }
    if (seats.length && r < 0.32) {
      const s = seats.filter(s => !s.busy);
      if (s.length) { const st = pick(s); st.busy = k; k.seat = st; k.state = 'toSeat'; return this.go(k, st.x + Math.sin(st.face) * 0.7, st.z + Math.cos(st.face) * 0.7); }
    }
    if (r < 0.55) {
      // chat with someone standing about nearby
      const m = this.kids.find(o => o !== k && o.isl === k.isl && o.state === 'idle' && Math.hypot(o.x - k.x, o.z - k.z) < 14);
      if (m) { const a = Math.atan2(m.x - k.x, m.z - k.z); k.state = 'toChat'; k.mate = m; m.state = 'wait'; m.t = 0; return this.go(k, m.x - Math.sin(a) * 1.1, m.z - Math.cos(a) * 1.1); }
    }
    const [x, z] = pick(this.spots[k.isl]); k.state = 'walk'; this.go(k, x, z);
  }
  go(k, x, z) { const p = this.nav ? this.nav.path(k.x, k.z, x, z) : null; k.path = p && p.length ? p.slice() : [[x, z]]; }
  nearPlayer(x, z, r) { const p = this.st.player; return !!(p && Math.hypot(p.position.x - x, p.position.z - z) < r); }
  // along the path; true once there
  walk(k, dt) {
    if (!k.path.length) { k.v = 0; return true; }
    const [tx, tz] = k.path[0], dx = tx - k.x, dz = tz - k.z, d = Math.hypot(dx, dz);
    if (d < 0.25) { k.path.shift(); return !k.path.length; }
    k.v = Math.min(k.speed, k.v + dt * 3);
    const s = Math.min(d, k.v * dt); k.x += dx / d * s; k.z += dz / d * s; k.moved += s;
    k.face = lerpA(k.face, Math.atan2(dx, dz), Math.min(1, dt * 7));
    return false;
  }
  leaveSpot(k) {
    if (k.seat) { k.seat.busy = null; k.seat = null; }
    if (k.spot) { k.spot.busy = null; k.spot = null; }
    if (this.st.horses && this.st.horses.npc === k) this.st.horses.npc = null;
    if (k.rod) k.rod.visible = false;
  }

  update(dt) {
    if (!this.kids.length) return;
    this.t += dt; this.frame++;
    const cam = this.st.leadObj().position, horse = this.st.horses;
    const playerOnHorse = !!(this.st.rides && this.st.rides.on && this.st.rides.on.r.id === 'horse');
    for (const k of this.kids) {
      k.t += dt; k.moved = 0;
      let pose = null, fishing = null, rock = 0, y = null, walking = false;
      switch (k.state) {
        case 'idle': k.v = 0; if (k.t > k.wait) { k.wait = rnd(2, 7); this.plan(k); } break;
        case 'wait': k.v = 0; if (k.t > 6) { k.state = 'idle'; k.t = 0; } break;
        case 'walk': walking = true; if (this.walk(k, dt)) { k.state = 'idle'; k.t = 0; } break;
        case 'toChat': walking = true;
          if (this.walk(k, dt)) { k.state = 'chat'; k.t = 0; k.wait = rnd(6, 11); if (k.mate) { k.mate.state = 'chat'; k.mate.t = 0; k.mate.wait = k.wait; k.mate.mate = k; } }
          else if (k.t > 20) { k.state = 'idle'; k.t = 0; if (k.mate) k.mate.state = 'idle'; } break;
        case 'chat': k.v = 0;
          if (k.mate) k.face = lerpA(k.face, Math.atan2(k.mate.x - k.x, k.mate.z - k.z), Math.min(1, dt * 4));
          if (k.t > k.wait) { k.state = 'idle'; k.t = 0; k.wait = rnd(1, 4); k.mate = null; } break;
        case 'toSeat': walking = true;
          if (this.walk(k, dt)) { k.state = 'sit'; k.t = 0; k.wait = rnd(8, 18); }
          else if (k.t > 30) { this.leaveSpot(k); k.state = 'idle'; k.t = 0; } break;
        case 'sit': { const s = k.seat; k.v = 0; k.x = s.x; k.z = s.z; k.face = s.face; pose = 'chair'; y = s.y - 0.5 + this.st.standAt(s.x, s.z);
          if (k.t > k.wait) { this.leaveSpot(k); k.x += Math.sin(k.face) * 0.7; k.z += Math.cos(k.face) * 0.7; k.state = 'idle'; k.t = 0; } break; }
        case 'toHorse': walking = true;
          if (playerOnHorse || horse.npc !== k) { this.leaveSpot(k); k.state = 'idle'; k.t = 0; }
          else if (this.walk(k, dt)) { k.state = 'horse'; k.t = 0; k.wait = rnd(8, 14); } break;
        case 'horse':
          if (playerOnHorse || horse.npc !== k || k.t > k.wait) { this.leaveSpot(k); const e = horse.npcEntry(); k.x = e[0]; k.z = e[1]; k.state = 'idle'; k.t = 0; k.wait = rnd(2, 5); break; }
          pose = 'horse'; rock = horse.tip(false); break;
        case 'toFish': walking = true;
          if (this.walk(k, dt)) { k.state = 'fish'; k.t = 0; k.wait = rnd(14, 30); }
          else if (k.t > 40) { this.leaveSpot(k); k.state = 'idle'; k.t = 0; } break;
        case 'fish': { const s = k.spot; k.v = 0; k.x = s.x; k.z = s.z; k.face = lerpA(k.face, s.face, Math.min(1, dt * 4)); if (s.y != null) y = s.y;
          fishing = (k.t % 9) > 7.5 ? 'reel' : (k.t % 9) > 6.8 ? 'bite' : 'cast';
          if (k.t > k.wait || this.nearPlayer(s.x, s.z, 1.2)) { this.leaveSpot(k); k.state = 'idle'; k.t = 0; } break; }
        case 'drive': { const m = k.seatM; m.getWorldPosition(_dp); m.getWorldQuaternion(_dq);
          _dp.addScaledVector(_dv.set(0, 1, 0).applyQuaternion(_dq), -0.5 * k.h / 1.6);
          k.x = _dp.x; k.z = _dp.z; y = _dp.y; k.face = _de.setFromQuaternion(_dq, 'YXZ').y; k.v = 0; pose = 'drive'; break; }
      }
      // place them
      const on = k.state === 'horse';
      if (on) { horse.npcSeat(k.obj); }
      else { k.obj.position.set(k.x, y != null ? y : this.st.standAt(k.x, k.z), k.z); k.obj.rotation.set(0, k.face, 0); }
      const d = Math.hypot(k.obj.position.x - cam.x, k.obj.position.z - cam.z), show = k.state === 'drive' ? !!(k.seatM.parent && k.seatM.parent.parent && k.seatM.parent.parent.visible) : d < SHOW;
      k.obj.visible = show;
      if (show) {
        k.walkAmt = (k.walkAmt || 0) + ((walking && k.v > 0.05 ? 1 : 0) - (k.walkAmt || 0)) * Math.min(1, dt * 8);
        k.acc = (k.acc || 0) + dt; k.accMoved = (k.accMoved || 0) + k.moved;
        this.rod(k, fishing);
        if (d < NEAR || (this.frame + k.skip) % 2 === 0) {
          const hold = k.anim.hold, grip = !hold || d > NEAR * 1.5 ? null : fishing ? rodGrip(k.rod, 'y', 0.04, 0.04 + hold.gap) : pose === 'drive' ? ringGrip(k.wheel, k.wheel.userData.r) : null;
          k.anim.update({ t: this.t, dt: k.acc, moved: k.accMoved, speed: k.v, walk: k.walkAmt, pose, fishing, rock, grip });
          k.acc = 0; k.accMoved = 0;
        }
      }
    }
    for (const p of this.pets) this.stepPet(p, dt, cam);
  }
  // the fishing rod in the child's hands while it fishes: held in front of its tummy, pointing out and up
  // (the child's hands are closed on its handle by CharAnim's grip)
  rod(k, fishing) {
    if (!fishing) { if (k.rod) k.rod.visible = false; return; }
    if (!k.rod) {
      const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.7 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 1.5, 6), m); pole.position.y = 0.75; g.add(pole);
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.8 })); grip.position.y = 0.22; g.add(grip);
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0xeeeeee })); line.rotation.x = PI * 0.62; line.position.set(0, 1.2, 0.5); g.add(line);
      k.obj.add(g); k.rod = g;
    }
    const r = k.rod, h = k.anim.hold || { x: -0.06, y: 0.8 * k.h / 1.75, z: 0.22 }; r.visible = true;
    // the rod's butt sits 4 cm behind the right hand
    r.position.set(h.x, h.y, h.z);
    r.rotation.set(0.95 + (fishing === 'bite' ? Math.sin(this.t * 16) * 0.06 : fishing === 'reel' ? -0.25 : 0), 0, 0);
  }
  // a pet trots after its child, sits by it when it stops, and plays now and then
  stepPet(p, dt, cam) {
    const o = p.owner; p.moved = 0;
    const sat = o.state === 'sit' || o.state === 'horse' || o.state === 'fish';
    const ox = o.obj.position.x, oz = o.obj.position.z;
    const tx = ox - Math.sin(o.face) * 0.9 + Math.cos(o.face) * 0.7 * p.side, tz = oz - Math.cos(o.face) * 0.9 - Math.sin(o.face) * 0.7 * p.side;
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > 8) { p.x = tx; p.z = tz; p.v = 0; }
    else if (d > 0.45) {
      const want = Math.min(3.2, Math.max(1, d * 1.6));
      p.v += (want - p.v) * Math.min(1, dt * 4);
      const s = Math.min(d, p.v * dt); p.x += dx / d * s; p.z += dz / d * s; p.moved = s;
      p.face = lerpA(p.face, Math.atan2(dx, dz), Math.min(1, dt * 8));
    } else { p.v *= Math.max(0, 1 - dt * 6); p.face = lerpA(p.face, Math.atan2(ox - p.x, oz - p.z), Math.min(1, dt * 2)); }
    // play while the child chats or stands about
    if (p.play <= 0 && p.v < 0.1 && (o.state === 'chat' || o.state === 'idle') && Math.random() < dt * 0.08) { p.play = rnd(2, 4); p.ft = 0; }
    p.play -= dt; p.ft += dt;
    p.obj.position.set(p.x, this.st.standAt(p.x, p.z), p.z); p.obj.rotation.set(0, p.face, 0);
    const dd = Math.hypot(p.x - cam.x, p.z - cam.z), show = dd < SHOW; p.obj.visible = show;
    if (!show) return;
    p.acc = (p.acc || 0) + dt; p.accMoved = (p.accMoved || 0) + p.moved;
    p.walkAmt = (p.walkAmt || 0) + ((p.v > 0.15 ? 1 : 0) - (p.walkAmt || 0)) * Math.min(1, dt * 8);
    if (dd < NEAR || (this.frame + 1) % 2 === 0) {
      const kind = p.play > 0 ? 'play' : null;
      p.anim.update({ t: this.t, dt: p.acc, moved: p.accMoved, speed: p.v, walk: p.walkAmt, pose: null, swim: false, kind, ft: p.ft, sleeping: false, sad: false, happy: true });
      p.acc = 0; p.accMoved = 0;
    }
    void sat;
  }
}
