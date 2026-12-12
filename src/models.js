// Hand-made 3D models (.glb) for the pets. A model replaces the built-in pet of the same id.
// Put the file in assets/models/, add an entry here and set its data (and texture) in assets.js. The model is scaled to the right height
// automatically and should face +Z. If it has an animation named "idle" it plays.
// A "rig" block ties parts of a still model to bones so the game can move them (see rig.js);
// its numbers are in the model's own units. Without one, the game bobs and hops the whole model.
export const PET_MODELS = {
  // Made by the player in Meshy (meshy.ai), CC BY 4.0. Reduced to about 20k triangles for phones.
  hamster: {
    data: null, texture: null, // filled in by assets.js: the .glb bytes and its colour picture
    credit: 'Mô hình Hamster tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.95,
      body: [0, -0.85, 0],
      head: [0, -0.08, 0.02], neck: [-0.22, -0.02], headCenter: [0, 0.33, 0],
      ears: { at: [0.51, 0.66, -0.15], pivot: [0.38, 0.55, -0.12], r0: 0.15, r1: 0.24, h0: 0.5, h1: 0.6 },
      arms: { shoulder: [0.4, -0.16, 0.15], paw: [0.17, -0.32, 0.5], r0: 0.085, r1: 0.13, zMin: 0.1, yMax: -0.02 },
      legs: { hip: [0.28, -0.74, 0.02], y0: -0.86, y1: -0.74, x0: 0.06, x1: 0.16, zBack: -0.3 },
      tail: { at: [0, -0.62, -0.62], pivot: [0, -0.6, -0.5], r0: 0.1, r1: 0.17 },
      whiskers: { root: [0.17, 0.24, 0.56], ends: [[0.7, 0.33, 0.47], [0.74, 0.24, 0.47], [0.69, 0.15, 0.47]], r: 0.0045, color: 0xa88468 },
    },
  },
  // Made by the player in Meshy (meshy.ai), CC BY 4.0. Reduced to about 15k triangles for phones.
  bunny: {
    data: null, texture: null,
    credit: 'Mô hình Thỏ tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.95, gait: 'hop',
      body: [0, -0.85, 0],
      head: [0, -0.25, 0.05], neck: [-0.32, -0.18], headCenter: [0, 0.15, 0.1],
      ears: { pivot: [0.3, 0.52, -0.05], y0: 0.48, y1: 0.58, x0: 0.15, x1: 0.24 },
      arms: { shoulder: [0.24, -0.33, 0.22], paw: [0.15, -0.48, 0.4], r0: 0.09, r1: 0.13, zMin: 0.26, yMax: -0.26 },
      legs: { hip: [0.22, -0.72, 0.0], y0: -0.86, y1: -0.74, x0: 0.05, x1: 0.14, zBack: -0.4 },
      tail: { at: [0, -0.5, -0.6], pivot: [0, -0.48, -0.45], r0: 0.16, r1: 0.24 },
      whiskers: { root: [0.1, -0.04, 0.6], ends: [[0.6, 0.02, 0.47], [0.63, -0.05, 0.47], [0.59, -0.12, 0.47]], r: 0.004, color: 0xcfc3c7 },
    },
  },
};

// Scenery from Meshy's free community library (CC0), reduced for phones. Each one replaces the built-in shape of the same
// kind everywhere on the map (see spots in world.js). height is how tall it stands for a size-1 spot, in world units,
// matching the built-in shape it replaces.
export const PROP_MODELS = {
  tree: { data: null, texture: null, height: 4.3, sink: 0.03, credit: 'Mô hình Cây tròn của boyspider92 trong thư viện cộng đồng Meshy, giấy phép CC0' },
  mushroom: { data: null, texture: null, height: 0.62, sink: 0.01, credit: 'Mô hình Nấm đỏ trong thư viện cộng đồng Meshy, giấy phép CC0' },
};

// Credits for the models in use, for the settings screen.
export const MODEL_CREDITS = [...Object.values(PET_MODELS), ...Object.values(PROP_MODELS)].map(m => m.credit).filter(Boolean);
