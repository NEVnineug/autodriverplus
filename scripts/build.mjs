#!/usr/bin/env node
// Minimal zero-dependency static site builder.
//  - pages:    src/pages/**/*.html, first line is a JSON front matter comment <!--{ ... }-->
//  - partials: {{> name key="value"}} -> src/partials/name.html (params available as {{key}})
//  - vars:     {{root}}, {{title}}, {{description}}, {{canonical}}, {{path}}, {{year}}, any front matter key
//  - images:   <x-img name="hero" alt="..." sizes="..." class="..." eager> -> responsive <img>
//  - gallery:  <x-gallery section="avtopark" limit="8" group="home"> -> lightbox grid items
// Output: dist/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');
const SITE = 'https://autodriverplus.if.ua';
// Absolute base path of the deployed site (used by 404.html, which can be served at any depth).
// '/' for the production domain; e.g. BASE=/autodriverplus/ for a GitHub Pages project site.
const BASE = process.env.BASE || '/';

const images = JSON.parse(fs.readFileSync(path.join(SRC, 'data/images.json'), 'utf8'));
const gallery = JSON.parse(fs.readFileSync(path.join(SRC, 'data/gallery.json'), 'utf8'));
const partialCache = new Map();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function parseAttrs(str) {
  const attrs = {};
  const re = /([\w-]+)(?:="([^"]*)")?/g;
  let m;
  while ((m = re.exec(str))) attrs[m[1]] = m[2] === undefined ? true : m[2];
  return attrs;
}

function partial(name) {
  if (!partialCache.has(name)) {
    const file = path.join(SRC, 'partials', `${name}.html`);
    if (!fs.existsSync(file)) throw new Error(`Missing partial: ${name}`);
    partialCache.set(name, fs.readFileSync(file, 'utf8'));
  }
  return partialCache.get(name);
}

function render(tpl, vars, depth = 0) {
  if (depth > 12) throw new Error('Partial recursion too deep');
  // partials first (they may contain vars)
  tpl = tpl.replace(/\{\{>\s*([\w-]+)([^}]*)\}\}/g, (_, name, attrStr) => {
      const params = parseAttrs(attrStr);
      return render(partial(name), { ...vars, ...params }, depth + 1);
    });
  // conditionals: {{#if key}}...{{/if}} and {{#if key=value}}...{{/if}}
  tpl = tpl.replace(/\{\{#if ([\w-]+)(?:=([\w+-]+))?\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, key, val, body) => {
    const ok = val === undefined ? Boolean(vars[key]) : String(vars[key]) === val;
    return ok ? body : '';
  });
  return tpl.replace(/\{\{\s*([\w-]+)\s*\}\}/g, (m, key) => (key in vars ? String(vars[key]) : m));
}

function imgTag(attrs, root) {
  const meta = images[attrs.name];
  if (!meta) throw new Error(`Unknown image ${attrs.name}`);
  const base = `${root}assets/img/${attrs.name}`;
  const largest = meta.sizes[meta.sizes.length - 1];
  const h = Math.round(largest / meta.ratio);
  const srcset = meta.sizes.map((w) => `${base}-${w}.webp ${w}w`).join(', ');
  const eager = attrs.eager === true;
  return `<img src="${base}-${meta.sizes[Math.min(1, meta.sizes.length - 1)]}.webp" srcset="${srcset}" sizes="${esc(
    attrs.sizes || '100vw'
  )}" width="${largest}" height="${h}" alt="${esc(attrs.alt || '')}"${attrs.class ? ` class="${attrs.class}"` : ''}${
    eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"'
  }>`;
}

function galleryTag(attrs, root) {
  const list = gallery[attrs.section];
  if (!list) throw new Error(`Unknown gallery ${attrs.section}`);
  const limit = attrs.limit ? Number(attrs.limit) : list.length;
  const group = attrs.group || attrs.section;
  return list
    .slice(0, limit)
    .map((g, i) => {
      const base = `${root}assets/img/${g.src}`;
      const orient = g.w > g.h ? ' is-wide' : '';
      return `<li class="g-item${orient}"><a class="g-link" href="${base}-1024.webp" data-lightbox="${group}" data-w="${g.w}" data-h="${g.h}" aria-label="Відкрити фото: ${esc(
        g.alt
      )}"><img src="${base}-480.webp" width="${g.tw}" height="${g.th}" alt="${esc(g.alt)}" loading="lazy" decoding="async"></a></li>`;
    })
    .join('\n');
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const d of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, d.name);
    const b = path.join(to, d.name);
    if (d.isDirectory()) copyDir(a, b);
    else fs.copyFileSync(a, b);
  }
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>])\s*/g, '$1')
    .replace(/;}/g, '}')
    .replace(/:(is|where|not|has)\(/g, ':$1(')
    .trim();
}

// ---------- build ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'));
for (const f of ['favicon.ico', 'site.webmanifest']) {
  if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
}

// minify css in place (keeps a readable source in src/)
const cssFile = path.join(OUT, 'assets/css/main.css');
fs.writeFileSync(cssFile, minifyCss(fs.readFileSync(cssFile, 'utf8')));

const urls = [];
const pages = walk(path.join(SRC, 'pages')).filter((f) => f.endsWith('.html'));
for (const file of pages) {
  let src = fs.readFileSync(file, 'utf8');
  const fm = src.match(/^<!--(\{[\s\S]*?\})-->\s*/);
  if (!fm) throw new Error(`No front matter in ${file}`);
  const meta = JSON.parse(fm[1]);
  src = src.slice(fm[0].length);
  const outPath = meta.path; // '' for home, 'kontakty/' etc, or '404.html'
  const isFile = outPath.endsWith('.html');
  const depth = isFile ? 0 : outPath.split('/').filter(Boolean).length;
  const root = isFile ? BASE : depth === 0 ? './' : '../'.repeat(depth);
  const vars = {
    cat: '',
    current: '',
    heading: 'Запишіться на навчання',
    ...meta,
    root,
    canonical: `${SITE}/${isFile ? '' : outPath}`,
    year: new Date().getFullYear(),
    [`nav_${meta.nav || 'none'}`]: 'aria-current="page"',
  };
  const layout = partial('layout');
  let html = render(layout.replace('{{content}}', () => src), vars);
  html = html
    .replace(/<x-img\s+([^>]*?)\s*\/?>/g, (_, a) => imgTag(parseAttrs(a), root))
    .replace(/<x-gallery\s+([^>]*?)\s*\/?>/g, (_, a) => galleryTag(parseAttrs(a), root));
  // strip leftover nav_* placeholders
  html = html.replace(/\{\{nav_[\w-]+\}\}/g, '');
  const leftovers = html.match(/\{\{[^}]+\}\}/g);
  if (leftovers) throw new Error(`Unresolved template vars in ${file}: ${[...new Set(leftovers)].join(', ')}`);
  // collapse blank lines
  html = html.replace(/\n\s*\n+/g, '\n');
  const dest = isFile ? path.join(OUT, outPath) : path.join(OUT, outPath, 'index.html');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, html);
  if (!isFile && !meta.noindex) urls.push({ loc: vars.canonical, priority: meta.priority || '0.7' });
}

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .sort((a, b) => b.priority - a.priority)
    .map((u) => `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`)
    .join('\n')}\n</urlset>\n`
);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
// GitHub Pages: serve files as-is, custom 404
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`Built ${pages.length} pages -> dist/`);
