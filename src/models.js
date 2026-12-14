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
  // The five below were made by the player in Meshy (meshy.ai), CC BY 4.0, and reduced for phones.
  // They stand on four legs (quad): each leg is a tube from its top to its foot.
  pinkcat: {
    data: null, texture: null,
    credit: 'Mô hình Mèo Hồng tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.95, body: [0, -0.4, -0.05],
      head: [-0.02, 0.18, 0.32], neck: [0.1, 0.26], headCenter: [0, 0.54, 0.43],
      ears: { L: [-0.46, 0.86, 0.42], R: [0.3, 0.87, 0.28], pivotL: [-0.36, 0.72, 0.4], pivotR: [0.22, 0.74, 0.3], r0: 0.12, r1: 0.2 },
      quad: { fl: [[-0.22, -0.32, 0.3], [-0.14, -0.88, 0.42]], fr: [[0.1, -0.3, 0.33], [0.11, -0.55, 0.76]], bl: [[-0.2, -0.34, -0.3], [-0.21, -0.9, -0.38]], br: [[0.15, -0.34, -0.33], [0.15, -0.9, -0.42]], r0: 0.1, r1: 0.16 },
      tail: { at: [0.38, -0.07, -0.75], pivot: [0.08, -0.12, -0.5], r0: 0.3, r1: 0.4, zMax: -0.42 },
    },
  },
  blackcat: {
    data: null, texture: null,
    credit: 'Mô hình Mèo Đen tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.95, body: [0, -0.4, -0.05],
      head: [-0.03, 0.12, 0.25], neck: [0.06, 0.22], headCenter: [-0.04, 0.5, 0.31],
      ears: { L: [-0.47, 0.86, 0.5], R: [0.34, 0.84, 0.11], pivotL: [-0.36, 0.7, 0.42], pivotR: [0.26, 0.7, 0.15], r0: 0.12, r1: 0.2 },
      quad: { fl: [[-0.2, -0.42, 0.33], [-0.22, -0.91, 0.44]], fr: [[0.1, -0.42, 0.28], [0.11, -0.9, 0.4]], bl: [[-0.22, -0.42, -0.36], [-0.23, -0.91, -0.34]], br: [[0.12, -0.42, -0.3], [0.1, -0.9, -0.23]], r0: 0.09, r1: 0.14 },
      tail: { at: [0.35, -0.4, -0.66], pivot: [0.08, -0.3, -0.45], r0: 0.28, r1: 0.4, zMax: -0.42 },
    },
  },
  fox: {
    data: null, texture: null,
    credit: 'Mô hình Cáo Pha Lê tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.88, body: [0, -0.35, 0.2],
      head: [0, -0.02, 0.42], neck: [-0.02, 0.18], headZ: 0.18, headCenter: [-0.01, 0.38, 0.55],
      ears: { L: [-0.15, 0.76, 0.76], R: [0.22, 0.6, 0.27], pivotL: [-0.1, 0.6, 0.66], pivotR: [0.16, 0.48, 0.34], r0: 0.09, r1: 0.15 },
      quad: { fl: [[-0.18, -0.35, 0.5], [-0.18, -0.84, 0.61]], fr: [[0.11, -0.35, 0.47], [0.15, -0.84, 0.55]], bl: [[-0.19, -0.35, -0.05], [-0.21, -0.84, -0.03]], br: [[0.13, -0.35, -0.12], [0.12, -0.84, -0.25]], r0: 0.08, r1: 0.13 },
      tail: { at: [0.01, 0.0, -0.68], pivot: [0, -0.25, -0.3], r0: 0.42, r1: 0.56, zMax: -0.24, amp: 0.6 },
    },
  },
  fire: {
    data: null, texture: null,
    credit: 'Mô hình Hỏa Hồ tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.41, body: [0, -0.12, 0],
      head: [0, 0.0, 0.14], neck: [-0.03, 0.06], headZ: -0.05, headCenter: [-0.03, 0.15, 0.12],
      ears: { L: [-0.13, 0.35, 0.06], R: [0.27, 0.33, 0.33], pivotL: [-0.08, 0.24, 0.08], pivotR: [0.18, 0.24, 0.24], r0: 0.07, r1: 0.12 },
      quad: { fl: [[-0.07, -0.17, 0.17], [-0.08, -0.39, 0.23]], fr: [[0.07, -0.17, 0.2], [0.1, -0.39, 0.27]], bl: [[-0.08, -0.17, -0.16], [-0.08, -0.39, -0.18]], br: [[0.09, -0.17, -0.1], [0.11, -0.39, -0.07]], r0: 0.045, r1: 0.07 },
      tail: { at: [-0.06, 0.0, -0.41], pivot: [0, -0.1, -0.22], r0: 0.2, r1: 0.27, zMax: -0.2, amp: 0.6 },
    },
  },
  // A fairy: hovers above the ground, and its wings beat
  spirit: {
    data: null, texture: null,
    credit: 'Mô hình Tinh Linh tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
    rig: {
      ground: -0.8, body: [-0.05, -0.4, 0],
      hover: 0.35, // how high it floats, in game units at home size
      head: [-0.1, 0.22, 0.05], neck: [0.2, 0.34], headCenter: [-0.14, 0.46, 0.07],
      ears: { L: [-0.25, 0.74, 0.23], R: [0.1, 0.7, 0.2], pivotL: [-0.2, 0.6, 0.15], pivotR: [0.04, 0.6, 0.15], r0: 0.08, r1: 0.14 },
      arms: { shoulder: [0.2, 0.12, 0.2], paw: [0.12, 0.1, 0.38], r0: 0.05, r1: 0.08, zMin: 0.14, yMax: 0.2 },
      legs: { hip: [0.1, -0.55, 0], y0: -0.66, y1: -0.52, x0: 0.02, x1: 0.08, zBack: -0.3 },
      wings: { cx: -0.05, x0: 0.34, x1: 0.44, pivotL: [-0.32, 0.15, -0.12], pivotR: [0.24, 0.15, -0.12], amp: 0.32 },
    },
  },
};

// The player's own character, who walks round the island with the pet following. Made by the player in
// Meshy (meshy.ai), CC BY 4.0. A still model in an A-pose: the code rig swings its legs and arms.
export const PLAYER_MODEL = {
  data: null, texture: null, height: 1.75,
  credit: 'Mô hình cô bé tạo bằng Meshy (meshy.ai), giấy phép CC BY 4.0',
  rig: {
    ground: -0.95, body: [0, -0.3, 0], armDrop: 0.22,
    head: [0, 0.1, 0.0], neck: [0.06, 0.17], headCenter: [0, 0.55, 0.0],
    // no ears or tail: the ear region sits far away so nothing is tied to it
    ears: { at: [4, 4, 4], pivot: [0.1, 0.6, 0], r0: 0.01, r1: 0.02, h0: 0, h1: 0.01 },
    arms: { shoulder: [0.17, 0.03, 0.06], paw: [0.46, -0.28, 0.11], r0: 0.065, r1: 0.1, zMin: -0.5, yMax: 0.12 },
    legs: { hip: [0.12, -0.36, 0.02], y0: -0.47, y1: -0.39, x0: 0.0, x1: 0.035, zBack: -0.5 },
  },
};

export const MODEL_CREDITS = [PLAYER_MODEL.credit, ...Object.values(PET_MODELS).map(m => m.credit)].filter(Boolean);
