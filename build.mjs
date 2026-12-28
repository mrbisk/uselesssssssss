// Bundles the game into one file, dist/index.html, that opens with a double-click.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), html = readFileSync('index.html', 'utf8');
const tag = '<script type="module" src="./src/main.js"></script>'; if (!html.includes(tag)) throw new Error('script tag missing from index.html');
mkdirSync('dist', { recursive: true }); writeFileSync('dist/index.html', html.replace(tag, () => '<script>' + js + '</script>')); console.log(`dist/index.html ${(js.length / 1024) | 0} kB`);
