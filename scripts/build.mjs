// Build-Pipeline: esbuild (TypeScript/React) + Tailwind CSS 4 (JS-API) + Service-Worker-Generierung.
// Ergebnis liegt in ./dist und ist mit relativen Pfaden auf GitHub Pages unter /<repo>/ lauffähig.
import * as esbuild from 'esbuild';
import { compile } from 'tailwindcss';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const watch = process.argv.includes('--watch');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const hash = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 10);

async function buildCss() {
  const tailwindDir = path.dirname(require.resolve('tailwindcss/package.json'));
  const input = fs.readFileSync(path.join(src, 'styles.css'), 'utf8');
  const compiler = await compile(input, {
    base: src,
    loadStylesheet: async (id, base) => {
      const file =
        id === 'tailwindcss'
          ? path.join(tailwindDir, 'index.css')
          : id.startsWith('tailwindcss/')
            ? path.join(tailwindDir, id.slice('tailwindcss/'.length))
            : path.resolve(base, id);
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
    },
  });
  // Kandidaten-Scan: alle Token aus Quelltexten. Ungültige Kandidaten ignoriert Tailwind.
  const candidates = new Set();
  for (const f of walk(src)) {
    if (!/\.(tsx?|html)$/.test(f)) continue;
    const text = fs.readFileSync(f, 'utf8');
    for (const m of text.matchAll(/[A-Za-z0-9_\-:/.[\]%#()!,=&>@*]+/g)) {
      const t = m[0].replace(/^[,(]+|[,)]+$/g, '');
      if (t.length > 1 && t.length < 80) candidates.add(t);
    }
  }
  const css = compiler.build([...candidates]);
  const out = await esbuild.transform(css, { loader: 'css', minify: true, target: ['safari16'] });
  return out.code;
}

async function buildOnce() {
  const t0 = Date.now();
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });

  const result = await esbuild.build({
    entryPoints: [path.join(src, 'main.tsx')],
    bundle: true,
    minify: true,
    sourcemap: false,
    format: 'esm',
    target: ['safari16', 'chrome110'],
    jsx: 'automatic',
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    legalComments: 'none',
    logLevel: 'warning',
  });
  const js = result.outputFiles[0].contents;
  const jsName = `assets/app-${hash(js)}.js`;
  fs.writeFileSync(path.join(dist, jsName), js);

  const css = await buildCss();
  const cssName = `assets/app-${hash(css)}.css`;
  fs.writeFileSync(path.join(dist, cssName), css);

  // Statische Dateien kopieren
  const pub = path.join(root, 'public');
  for (const f of walk(pub)) {
    const rel = path.relative(pub, f);
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.copyFileSync(f, path.join(dist, rel));
  }

  const html = fs
    .readFileSync(path.join(src, 'index.html'), 'utf8')
    .replace('%CSS%', `./${cssName}`)
    .replace('%JS%', `./${jsName}`);
  fs.writeFileSync(path.join(dist, 'index.html'), html);

  // Service Worker mit Precache-Liste und Inhalts-Version
  const files = walk(dist)
    .map((f) => path.relative(dist, f).split(path.sep).join('/'))
    .filter((f) => f !== 'sw.js');
  const version = hash(files.map((f) => f + fs.readFileSync(path.join(dist, f)).length).join('|') + js + css);
  const precache = ['./', ...files.map((f) => `./${f}`)];
  const sw = fs
    .readFileSync(path.join(src, 'sw.template.js'), 'utf8')
    .replace('__VERSION__', version)
    .replace('__PRECACHE__', JSON.stringify(precache));
  fs.writeFileSync(path.join(dist, 'sw.js'), sw);
  fs.writeFileSync(path.join(dist, '404.html'), html);
  fs.writeFileSync(path.join(dist, '.nojekyll'), '');

  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  console.log(
    `✔ Build fertig in ${Date.now() - t0} ms – JS ${kb(js.length)}, CSS ${kb(css.length)}, Version ${version}`,
  );
}

await buildOnce();

if (watch) {
  const { default: http } = await import('node:http');
  let timer;
  fs.watch(src, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => buildOnce().catch((e) => console.error(e.message)), 150);
  });
  const { serve } = await import('./serve.mjs');
  serve(dist, 5173, http);
  console.log('Watch-Modus aktiv: http://localhost:5173');
}
