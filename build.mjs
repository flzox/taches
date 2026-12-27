// node build.mjs           -> docs/  (version en ligne)
// node build.mjs --essai   -> essai/ (version branchée sur la base d'essai locale)
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { THEMES, manifestOf } from './src/themes.js';

const essai = process.argv.includes('--essai');
const out = essai ? 'essai' : 'docs';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync('public', out, { recursive: true });
cpSync('node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', `${out}/outfit.woff2`);
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
for (const t of THEMES) writeFileSync(`${out}/${manifestOf(t)}`, JSON.stringify({ ...manifest, theme_color: t.vars.head, background_color: t.vars.card }, null, 2));
const res = await build({
  entryPoints: { app: 'src/app.jsx', style: 'src/style.css' }, outdir: out, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', splitting: true, bundle: true, minify: true,
  format: 'esm', target: 'es2022', jsx: 'automatic', jsxImportSource: 'preact', external: ['./outfit.woff2'], metafile: true,
  define: { __ESSAI__: String(essai) },
});
const output = (entry) => Object.entries(res.metafile.outputs).find(([, o]) => o.entryPoint === entry)[0].split('/').pop();
const html = readFileSync('public/index.html', 'utf8')
  .replace('__CSS__', output('src/style.css')).replace('__JS__', output('src/app.jsx'));
writeFileSync(`${out}/index.html`, html);
const files = readdirSync(out).sort();
const hash = createHash('sha256').update(readFileSync('src/sw.js'));
for (const f of files) hash.update(f).update(readFileSync(`${out}/${f}`));
writeFileSync(`${out}/sw.js`, readFileSync('src/sw.js', 'utf8')
  .replace('__FILES__', JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')])).replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 12))));
writeFileSync(`${out}/.nojekyll`, '');
console.log(out, files.join(' '));
