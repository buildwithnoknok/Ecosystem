// Bundles main.js -> app.js (three.js + JSCAD + app, no CDN at runtime).   SPDX-License-Identifier: MIT
//   node build.mjs          one minified build (npm run build)
//   node build.mjs --dev    watching dev server on http://localhost:8000 (npm run dev)
// nodePaths: main.js imports ../keycaps/keycap.js (the LED Button keycap source, one home for the configurator and
// the keycap STLs). That file sits outside this folder, so its require('@jscad/modeling') is resolved from here.
import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const opts = { entryPoints: [here + 'main.js'], bundle: true, format: 'esm', outfile: here + 'app.js',
  nodePaths: [here + 'node_modules'], logLevel: 'info' };
if (process.argv.includes('--dev')) {
  const ctx = await esbuild.context(opts);
  await ctx.watch(); await ctx.serve({ servedir: here, port: 8000 });
} else await esbuild.build({ ...opts, minify: true });
