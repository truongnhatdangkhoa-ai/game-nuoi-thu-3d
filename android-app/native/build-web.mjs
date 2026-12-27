// Gom game vào thư mục www/ để Capacitor đóng vào app Android: trang mở đầu (index.html), game đi kèm (app.html, lấy
// từ ../dist/index.html) và phần tự cập nhật (update.js). Chạy sau `npm run build` ở thư mục gốc.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), app = path.resolve(here, '..'), root = path.resolve(app, '..');
const out = path.join(app, 'www');
const update = JSON.parse(fs.readFileSync(path.join(root, 'dist/update.json'), 'utf8'));
const native = Number(fs.readFileSync(path.join(here, 'NATIVE_VERSION'), 'utf8').trim());
const source = process.env.UPDATE_SOURCE || 'https://truongnhatdangkhoa-ai.github.io/game-nuoi-thu-3d/';
const build = { web: update.web, sha256: update.sha256, native, source };
const web = { web: update.web, sha256: update.sha256, native: update.native };

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const inj = `<script>window.__NT_BUILD=${JSON.stringify(build)};window.__NT_WEB=${JSON.stringify(web)};</script><script src="update.js"></script>`;
const game = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
if (!/<head[^>]*>/i.test(game)) throw new Error('dist/index.html has no <head>');
fs.writeFileSync(path.join(out, 'app.html'), game.replace(/<head[^>]*>/i, m => m + inj));
fs.copyFileSync(path.join(here, 'update.js'), path.join(out, 'update.js'));
fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(here, 'shell.html'), 'utf8').replace('__BUILD__', JSON.stringify(build)));
console.log('www/ xong:', JSON.stringify(build));
