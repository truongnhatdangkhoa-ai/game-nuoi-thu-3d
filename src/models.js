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
// height: world units tall at scale 1. yaw: turns the model so its front faces +z. tint: vary the shade per copy.
export const PROP_MODELS = {
  tree: { data: null, texture: null, height: 4.3, sink: 0.03, tint: true, credit: 'Mô hình Cây tròn của boyspider92 trong thư viện cộng đồng Meshy, giấy phép CC0' },
  mushroom: { data: null, texture: null, height: 0.62, sink: 0.01, tint: true, credit: 'Mô hình Nấm đỏ trong thư viện cộng đồng Meshy, giấy phép CC0' },
  pine: { data: null, texture: null, height: 4.6, sink: 0.02, tint: true, credit: 'Mô hình Cây linh sam (Stylized Cartoon Fir Tree) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  pine2: { data: null, texture: null, height: 5.0, sink: 0.02, tint: true, credit: 'Mô hình Cây thông (Stylized pine tree) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  bush: { data: null, texture: null, height: 1.35, sink: 0.02, tint: true, credit: 'Mô hình Bụi cây hoa đỏ (Compact Stylized Forest Bush) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  bush2: { data: null, texture: null, height: 1.3, sink: 0.03, tint: true, credit: 'Mô hình Bụi hoa tròn trong thư viện cộng đồng Meshy, giấy phép CC0' },
  rock: { data: null, texture: null, height: 0.5, sink: 0.05, tint: true, credit: 'Mô hình Đống đá (Sunlit Stone Pile) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  rockflower: { data: null, texture: null, height: 1.3, sink: 0.03, tint: false, credit: 'Mô hình Cụm đá và hoa (Rock Garden Blooms) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  barn: { data: null, texture: null, height: 5.4, sink: 0, tint: false, credit: 'Mô hình Chuồng đỏ (Red Barn Haven) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  shed: { data: null, texture: null, height: 3.2, sink: 0, tint: false, credit: 'Mô hình Chuồng nhỏ (lowpoly cartoon barn) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  house: { data: null, texture: null, height: 4.4, sink: 0.01, tint: false, credit: 'Mô hình Nhà gỗ trong thư viện cộng đồng Meshy, giấy phép CC0' },
  cabin: { data: null, texture: null, height: 4.6, sink: 0.04, tint: false, credit: 'Mô hình Căn nhà nhỏ giữa rừng thông trong thư viện cộng đồng Meshy, giấy phép CC0' },
  bench: { data: null, texture: null, height: 1.3, sink: 0, yaw: -Math.PI / 2, tint: false, credit: 'Mô hình Ghế gỗ (Wooden Bench) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  bench2: { data: null, texture: null, height: 1.35, sink: 0, tint: false, credit: 'Mô hình Ghế gỗ rừng (Whimsical Woodland Bench) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  hay: { data: null, texture: null, height: 1.9, sink: 0.02, tint: false, credit: 'Mô hình Kiện rơm trong thư viện cộng đồng Meshy, giấy phép CC0' },
  scarecrow: { data: null, texture: null, height: 2.3, sink: 0, tint: false, credit: 'Mô hình Bù nhìn bí ngô (Pumpkin Patch Pal) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  stall: { data: null, texture: null, height: 2.5, sink: 0, tint: false, credit: 'Mô hình Quầy bánh (Stylized bakers Market Stall) trong thư viện cộng đồng Meshy, giấy phép CC0' },
  stall2: { data: null, texture: null, height: 2.6, sink: 0, tint: false, credit: 'Mô hình Quầy chợ làng (small village market) trong thư viện cộng đồng Meshy, giấy phép CC0' },
};

// Credits for the models in use, for the settings screen.
export const MODEL_CREDITS = [...Object.values(PET_MODELS), ...Object.values(PROP_MODELS)].map(m => m.credit).filter(Boolean);
