// Offline WebGL renderer: headless-gl (run under xvfb-run) + three r160 -> PNG
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const createGL = require('gl');
const { PNG } = require('pngjs');

export function makeRenderer(THREE, w, h, ss = 2) {
  const W = w * ss, H = h * ss;
  const gl = createGL(W, H, { preserveDrawingBuffer: true, antialias: false, alpha: true });
  const canvas = { width: W, height: H, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
  const r = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, premultipliedAlpha: false });
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return {
    r, gl,
    png(scene, camera, transparent) {
      if (transparent) r.setClearColor(0x000000, 0); else r.setClearColor(0x000000, 1);
      r.render(scene, camera);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const out = new PNG({ width: w, height: h });
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
          const sy = H - 1 - (y * ss + j), sx = x * ss + i, k = (sy * W + sx) * 4;
          const a = px[k + 3];
          R += px[k] * a; G += px[k + 1] * a; B += px[k + 2] * a; A += a;
        }
        const o = (y * w + x) * 4, n = ss * ss;
        out.data[o] = A ? R / A : 0; out.data[o + 1] = A ? G / A : 0; out.data[o + 2] = A ? B / A : 0;
        out.data[o + 3] = transparent ? A / n : 255;
      }
      return PNG.sync.write(out);
    },
    dispose() { const e = gl.getExtension('STACKGL_destroy_context'); e && e.destroy(); }
  };
}
