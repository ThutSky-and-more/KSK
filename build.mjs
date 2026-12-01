import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { instant } from './src/school-time.js';

const require = createRequire(import.meta.url);

const root = process.cwd();
const dist = path.join(root, 'dist');
const src = path.join(root, 'src');
const settingsFile = path.join(root, 'content', 'settings', 'site.json');

const contentTypes = [
  { folder: 'erinnerungen', category: 'erinnerig' },
  { folder: 'lehrer-sprueche', category: 'lehrer-spruch' },
  { folder: 'memes', category: 'meme' },
  { folder: 'fotos', category: 'foto' },
  { folder: 'kalender', category: 'kalender' },
  { folder: 'kanti-lore', category: 'kanti-lore' },
];

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { fail(`${path.relative(root, file)} isch kei gültigs JSON: ${error.message}`); }
}

function cleanText(value = '') { return String(value ?? '').trim(); }

function normalize(raw, category, id) {
  const author = cleanText(raw.author) || 'Anonym';
  const legacyDate = /^(\d{4}-\d{2}-\d{2})(?:-|$)/.exec(id)?.[1];
  const date = raw.date || raw.event_date || legacyDate || null;
  const common = {
    id: `${category}:${id}`,
    source_id: id,
    category,
    status: raw.status || 'pending',
    author,
    date,
    image: raw.image || '',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    featured: Boolean(raw.featured),
    flashback: Boolean(raw.flashback),
  };

  if (category === 'lehrer-spruch') {
    const teacher = cleanText(raw.teacher) || 'Lehrperson';
    const quote = cleanText(raw.quote);
    return { ...common, title: raw.title || `${teacher}: «${quote.slice(0, 70)}${quote.length > 70 ? '…' : ''}»`, excerpt: raw.context || quote, body: `> ${quote}${raw.context ? `\n\n${raw.context}` : ''}`, teacher, quote };
  }
  if (category === 'meme') {
    return { ...common, title: raw.title || 'Meme', excerpt: raw.caption || '', body: raw.caption || '' };
  }
  if (category === 'foto') {
    return { ...common, title: raw.title || 'Foto', excerpt: raw.caption || '', body: raw.caption || '' };
  }
  if (category === 'kalender') {
    return { ...common, title: raw.title || 'Kalender-Iitrag', excerpt: raw.description || '', body: raw.description || '', location: raw.location || '' };
  }
  return {
    ...common,
    title: raw.title || 'Ohni Titel',
    excerpt: raw.excerpt || '',
    body: raw.body || raw.description || '',
  };
}

if (!fs.existsSync(src)) fail('src/ fehlt.');
if (!fs.existsSync(path.join(src, 'start', 'index.html'))) fail('src/start/index.html fehlt.');
if (!fs.existsSync(settingsFile)) fail('content/settings/site.json fehlt.');

if (fs.existsSync(dist)) fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(src, dist, { recursive: true });

const vendor = path.join(dist, 'vendor');
fs.mkdirSync(vendor, { recursive: true });
const widget = require.resolve('netlify-identity-widget');
fs.copyFileSync(widget, path.join(vendor, 'netlify-identity-widget.js'));
fs.copyFileSync(path.join(path.dirname(widget), '..', 'LICENSE'), path.join(vendor, 'netlify-identity-widget.LICENSE'));

// Serve the public home document at all three entry points, including Identity callback URLs.
const homePage = path.join(src, 'start', 'index.html');
fs.copyFileSync(homePage, path.join(dist, 'index.html'));
fs.mkdirSync(path.join(dist, 'home'), { recursive: true });
fs.copyFileSync(homePage, path.join(dist, 'home', 'index.html'));

const dataDir = path.join(dist, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const settings = readJSON(settingsFile);
fs.writeFileSync(path.join(dataDir, 'settings.json'), JSON.stringify(settings, null, 2));

const posts = [];
for (const type of contentTypes) {
  const dir = path.join(root, 'content', type.folder);
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
  for (const file of files) {
    const raw = readJSON(path.join(dir, file));
    posts.push(normalize(raw, type.category, path.basename(file, '.json')));
  }
}

const timestamp = post => instant(post.date)?.getTime() ?? -Infinity;
posts.sort((a, b) => timestamp(b) - timestamp(a));
const visible = posts.filter(post => post.status !== 'rejected');
fs.writeFileSync(path.join(dataDir, 'posts.json'), JSON.stringify(visible, null, 2));
const stats = {
  total: posts.length, visible: visible.length,
  pending: posts.filter(post => post.status === 'pending').length,
  images: posts.filter(post => post.image).length,
};
fs.writeFileSync(path.join(dist, 'admin', 'stats.json'), JSON.stringify(stats));

const requiredPages = [
  'index.html', 'start/index.html', 'home/index.html', 'login/index.html', 'schueler/index.html',
  'schreiben/index.html', 'schreiben/config.yml',
  'admin/index.html', 'admin/admin.js',
  'admin/cms/index.html', 'admin/cms/config.yml',
  'erinnerungen/index.html', 'kalender/index.html', 'flashback/index.html',
  'roulette/index.html', 'beitrag/index.html', 'lehrer-sprueche/index.html',
  'memes/index.html', 'fotos/index.html', 'kanti-lore/index.html'
];
for (const rel of requiredPages) {
  if (!fs.existsSync(path.join(dist, rel))) fail(`Build unvollständig: dist/${rel} fehlt.`);
}

// Admin files are bundled into an authenticated function, outside the public directory.
const adminAssets = {};
const adminDir = path.join(dist, 'admin');
for (const name of ['index.html', 'admin.js', 'stats.json', 'cms/index.html', 'cms/config.yml', 'cms/holidays.js']) {
  adminAssets[name] = fs.readFileSync(path.join(adminDir, name), 'utf8');
}
const generated = path.join(root, 'netlify', 'generated');
fs.mkdirSync(generated, { recursive: true });
fs.writeFileSync(path.join(generated, 'admin-assets.mjs'), 'export default ' + JSON.stringify(adminAssets) + ';\n');
fs.rmSync(adminDir, { recursive: true, force: true });

console.log('✓ Kanti Ziitkapsle gebaut');
console.log(`✓ ${visible.length} sichtbare vo ${posts.length} Iiträg baut`);
console.log('✓ Startsite, Schüler-CMS, Admin-Dashboard und Admin-CMS vorhanden');
