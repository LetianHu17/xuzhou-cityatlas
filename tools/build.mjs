import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
const assets = [
  '.nojekyll',
  'index.html',
  'sandtable.html',
  'style.css',
  'sandtable.css',
  'planner.css',
  'data.js',
  'planner.js',
  'sandtable-engine.js',
  'app.js',
  'sandtable.js',
  'planner-ui.js',
  'runtime-config.js',
  'yunlong-lake.jpg',
  'credits.txt',
  'vendor',
  'data'
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of assets) {
  await cp(path.join(root, name), path.join(out, name), { recursive: true });
}

const runtimeConfig = {
  amapJsKey: process.env.AMAP_JS_KEY || '',
  amapProxyUrl: process.env.AMAP_PROXY_URL || '',
  amapSecurityJsCode: ''
};
await writeFile(
  path.join(out, 'runtime-config.js'),
  `window.XZ_ATLAS_CONFIG = ${JSON.stringify(runtimeConfig)};\n`
);
console.log(`Built Xuzhou City Atlas -> ${out}`);
