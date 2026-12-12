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
};

// Credits for the models in use, for the settings screen.
export const MODEL_CREDITS = Object.values(PET_MODELS).map(m => m.credit).filter(Boolean);
