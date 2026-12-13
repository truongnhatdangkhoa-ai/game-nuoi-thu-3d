// Extra scenery placed around the map: Meshy community models (CC0), see PROP_MODELS in models.js.
// Each row: [kind, x, z, turn (radians, 0 = front faces +z), size, blocking radius (0 = the pet walks past it), over blocked ground (1 = allowed, for tools/decor-check.mjs)].
// These have no built-in shape: if a model can't load, the spot just stays empty.
import { nearPond as P, bank } from './pond.js';
const PIER = bank(-2.4, 1.1);
const T = (x, z, px, pz) => Math.atan2(px - x, pz - z); // turn to face a point
export const DECOR = [
  // HOME GARDEN: the cottage, the pet's bed and bowls, a dog house and a puppy
  ['mailbox', -2.6, -2.6, 0.55, 1, 0.3],
  ['doghouse', -8.8, -1.2, T(-8.8, -1.2, 0, 0), 1, 0.9],
  ['pup', -7.2, -0.3, T(-7.2, -0.3, 0, 0), 1, 0.35],
  ['petbed', -9.6, 0.8, 0.3, 1, 0],
  ['bowl', 2.0, -3.8, 0, 1, 0],
  ['bowl2', 1.2, -4.4, 0.6, 1, 0],
  ['snowman', 2.8, -5.0, T(2.8, -5, 0, 0), 1, 0.55],
  ['dog', -4.0, 5.6, T(-4, 5.6, 0, 0), 1, 0.4],
  ['cat', 5.4, -0.6, T(5.4, -0.6, 0, 0), 1, 0.3],
  ['well2', -11.6, -1.0, 0.8, 1, 0.65],
  ['stump', -12.6, -5.6, 0.4, 1, 0.6],
  ['stump', 9.2, 12.6, 2.0, 0.8, 0.5],
  ['flowerbush', -3.6, 7.2, 0.3, 1, 0.65],
  ['flowerbush', 7.8, -2.4, 1.7, 0.9, 0.6],
  ['flowerbush', 6.6, 9.6, 4.0, 1, 0.65],
  ['picnic', 6.0, 6.6, 0.4, 1, 1.0],
  ['lamp', 6.2, 4.8, 0, 1, 0.25],
  ['lamp', 10.6, 6.2, 0, 1, 0.25],
  ['lamp', -6.6, 6.8, 0, 1, 0.25],
  ['lamp', 2.2, 9.0, 0, 1, 0.25],
  ['lamp', -1.8, 12.6, 0, 1, 0.25],
  ['bridge', 9.5, -5.1, 0.55, 1, 0, 1],
  ['cave', -19.5, -6.5, 0.5, 1, 2.2],
  ['bear', -8.6, 13.4, 0.9, 1, 0.45],
  // FARM: crops, tools, a windmill, and a farmhouse with animals to the south
  ['sunflower', 19.6, 0.8, 0.2, 1, 0.3], ['sunflower', 15.4, 0.8, 1.1, 1.1, 0.3], ['sunflower', 16.8, 0.9, 2.3, 0.95, 0.3], ['sunflower', 18.2, 0.8, 0.7, 1.05, 0.3],
  ['pumpkin', 14.3, 10.9, 0.2, 1, 0], ['pumpkin', 15.7, 11.4, 1.3, 0.8, 0], ['pumpkin', 16.9, 10.6, 2.6, 1.1, 0],
  ['cabbage', 13.7, 11.8, 0, 1, 0], ['cabbage', 17.6, 11.6, 1, 0.9, 0],
  ['carrot', 21.9, 10.0, 0.4, 1, 0.35],
  ['carrotrock', 24.6, 6.4, 3.6, 1, 0.6],
  ['wcan', 13.4, 9.7, 2.2, 1, 0],
  ['barrow', 11.4, 8.2, 1.0, 1, 0.55],
  ['windmill', 11.6, -10.0, 0.6, 1, 1.6],
  ['farmhouse', 19.6, 18.8, Math.PI, 1, 2.4],
  ['well', 23.6, 15.0, -1.2, 1, 0.9],
  ['coop', 14.2, 17.4, Math.PI - 0.3, 1, 1.2],
  ['fence', 16.0, 13.9, 0, 1, 0], ['fence', 19.3, 13.9, 0, 1, 0],
  ['calf', 21.2, 15.2, 2.6, 1, 0.5], ['sheep', 17.6, 15.4, 0.6, 1, 0.45], ['lamb', 18.8, 15.4, -0.4, 1, 0.35],
  ['hen', 15.2, 15.2, 1.0, 1, 0.25], ['chick', 15.8, 15.6, 2.0, 1, 0], ['chick', 14.8, 15.8, -0.5, 1, 0],
  // POND: lily pads, ducks, a rowboat, a little pier, the fishing spot by the dock
  ['lily', ...P(-19.2, 5.6), 0, 1, 0], ['lily', ...P(-15.8, 9.6), 2, 0.8, 0], ['lily', ...P(-20.8, 8.6), 4, 0.9, 0],
  ['duck', ...P(-18.6, 7.9), 1.0, 1, 0], ['duck', ...P(-17.7, 8.7), 2.2, 0.85, 0],
  // the rowing boat waits by the south-east shore of the pond (the stage moves it while the pet rows)
  ['boat', ...P(-15.0, 10.5), -2.77, 1, 0, 1],
  ['pier', PIER.x, PIER.z, -2.25, 1, 0],
  ['rod', ...P(-10.9, 5.6), 0.3, 1, 0.15],
  ['fish', ...P(-10.6, 9.4), 0.9, 1, 0],
  ['mailbox2', -19.4, 15.0, -1.3, 1, 0.4],
  // SOUTH MEADOW: a playground
  ['playset', -9.6, 18.0, 0.4, 1, 1.6],
  // PARK: food carts, ticket booth at the gate, decorations
  ['ticket', -2.8, 26.8, Math.PI, 1, 0.9],
  ['ferris', 3.6, 26.8, Math.PI - 0.4, 0.8, 0.8],
  ['icecream', -9.4, 32.8, T(-9.4, 32.8, 0, 36.5), 1, 1.2],
  ['cotton', 9.6, 32.6, T(9.6, 32.6, 0, 36.5), 1, 1.1],
  ['cupcake', -3.0, 33.8, 0.5, 1, 0.55],
  ['bear', 3.2, 33.6, T(3.2, 33.6, 0, 36.5), 1, 0.45],
  ['teacup', -12.4, 43.6, 0.3, 1, 1.6],
  ['unicorn', 18.0, 60.6, 0.2, 1, 1.8],
  // SOUTH: bumper cars, coaster car on show, the pool deck
  // bumper cars on their floor (they drive about, so they block nothing)
  ['bumper', 3.0, 49.8, 0.6, 1, 0], ['bumper', 5.0, 51.6, 2.4, 1, 0], ['bumper', 3.2, 53.4, -0.8, 1, 0],
  ['coastercar', -13.6, 48.4, 0, 1, 0.9],
  ['lifeguard', 7.3, 52.2, Math.PI / 2, 1, 0.8],
  ['diving', 18.6, 56.2, -Math.PI / 2, 1, 0.5],
  ['ringfloat', 8.2, 48.6, 0, 1, 0],
  ['palm', 7.2, 56.6, 0.3, 1, 0.4], ['palm', 22.6, 56.2, 2.1, 1.1, 0.4],
  ['waterslide', 6.0, 60.6, T(6, 60.6, 15, 51.5), 1, 2.0],
];
