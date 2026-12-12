// The shapes of the big rides in the south: the roller coaster (a closed loop) and the water slide.
import * as THREE from 'three';
import { Turtle } from './track.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
export const COASTER_START = { p: V(-23.5, 1.3, 49), f: V(0, 0, 1) };
export function coasterTrack() {
  const s = COASTER_START, t = new Turtle(s.p, s.f);
  t.mark('station').run(6)
    .mark('lift').run(11, 11.5)           // the lift hill
    .mark('top').turn(PI / 2, 3, -0.5)    // over the top, heading east
    .run(7, -10.6)                        // the big drop
    .mark('loop1').loop(4.6, -2.4)          // vertical loop
    .run(4.5)
    .mark('cork').corkscrew(7, 1, 1.7)    // corkscrew
    .turn(PI / 2, 3, 4)                   // climbing curve, heading north
    .twist(6, 1)                          // a full twist
    .mark('spiral').turn(PI * 2.5, 2.6, -3.5) // spiral down, heading west
    .run(2)
    .mark('loop2').loop(3.6, 1.8)         // second loop
    .run(3)
    .twist(6, -1)                         // twist the other way
    .mark('helix').turn(PI * 4, 3.5, 4.8)  // two turns of a climbing helix
    .turn(-PI / 2, 2.5, -0.6)
    .turn(PI / 2, 2.5, -3.0)
    .mark('home').joinTo(s.p, s.f);
  const tr = t.build(true); tr.marks = Object.fromEntries(t.marks.map(([k, i]) => [k, tr.D[i]]));
  return tr;
}

// The pool, and the water slide that winds down from its tower into the pool's south end.
export const POOL = { x: 15, z: 51.5, w: 12, d: 7, water: 0.28, rim: 0.4 };
export const SLIDE_START = { p: V(22.5, 13, 70), f: V(-1, 0, 0) };
export function slideTrack() {
  const s = SLIDE_START, t = new Turtle(s.p, s.f, 0.2);
  t.run(1.5)
    .mark('spiral1').turn(-PI * 4, 2.6, -5.2, 0.45)  // two tight turns down beside the tower
    .run(3, -0.6)
    .mark('wiggle').turn(-PI / 3, 3, -0.6, 0.5)      // side to side, heading west
    .turn(PI * 2 / 3, 3, -0.8, 0.5)
    .turn(-PI / 3, 3, -0.6, 0.5)
    .mark('spiral2').turn(-PI * 3, 2.6, -3.9, 0.5)   // one and a half turns more
    .turn(PI / 2, 3, -0.3, 0.4)                      // heading north to the pool
    .mark('splash');
  t.run(Math.max(2, t.p.z - (POOL.z + POOL.d / 2) + 0.8), -(t.p.y - POOL.water - 0.12));
  return t.build(false);
}
