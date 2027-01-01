#!/bin/sh
# bundle src/ into game.js (uses esbuild + three from ../ready-games/bolt-dash/node_modules)
cd "$(dirname "$0")" && node --input-type=module -e "import('../ready-games/bolt-dash/node_modules/esbuild/lib/main.js').then(({build})=>build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'game.js', target: 'es2020', alias: { 'three/addons': 'three/examples/jsm' }, nodePaths: ['../ready-games/bolt-dash/node_modules'], logLevel: 'warning' }))"
