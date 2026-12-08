#!/usr/bin/env node
/**
 * Splash-mode skin pipeline: rivalskins.com MVP last frames -> ImageKit -> splashData.ts
 *
 *   node scripts/update_skins.js check     List MVP items not handled yet (read-only)
 *   node scripts/update_skins.js download  Download them into new_skins_batch/<Hero>/<Skin>.png
 *   node scripts/update_skins.js upload    Upload new_skins_batch/ to ImageKit, verify each URL, then
 *                                          add the skins to splashData.ts and move the files into
 *                                          mvp_last_frames/ (the local archive)
 *
 * Downloaded rivalskins item IDs are kept in scripts/skins_seen.json, so each run only looks at new items.
 *   node scripts/update_skins.js upload-dir <local folder> <imagekit folder>
 *                                          Upload any folder, e.g. new ability icons:
 *                                          upload-dir ability_images/nightcrawler ability_images/nightcrawler
 *
 * Uploads need IMAGEKIT_PRIVATE_KEY in the repo-root .env file (git-ignored).
 * Flags: --dry-run (upload: show what would happen), --skip-hero "Name" (repeatable)
 */
const fs = require('fs');
const path = require('path');
const imagekit = require('./lib/imagekit');

const ROOT = path.resolve(__dirname, '..');
const BATCH_DIR = path.join(ROOT, 'new_skins_batch');
const ARCHIVE_DIR = path.join(ROOT, 'mvp_last_frames');
const SEEN_PATH = path.join(__dirname, 'skins_seen.json');
const SPLASH_TS = path.join(ROOT, 'frontend', 'src', 'data', 'splashData.ts');
const MANIFEST = path.join(BATCH_DIR, 'manifest.json');

const IMAGEKIT_FOLDER = 'mvp_last_frames';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

// Skin names for MVPs that have no costume bundle page to resolve from (battle pass / events).
const KNOWN_SKIN_MAP = {
  // Season batch (Oct 2026)
  '4486': 'Fatal Weaver', '4485': 'Gothic Huntress', '4484': 'Sharknos',
  '4483': 'Captain America- The Winter Soldier', '4433': 'Nurse-Pool', '4430': 'Unseen Weaver',
  '4427': 'Mr. Malignance', '4424': 'Chaos Weaver', '4420': 'The Redeemed', '4417': 'Trash King',
  '4351': 'Skele-Saurus', '4352': 'Phoenix Cyclops', '4350': 'Vampire King', '4349': 'The Avengers',
  '4348': 'Avengers- Infinity War', '4347': 'Avengers- Infinity War', '4303': 'Cosmic Spark',
  '4300': 'Lunar Luna', '4272': 'Dare-Dragon', '4265': 'Morning Dew', '4268': 'King Thor',
  // Earlier battle pass / event MVPs
  '4206': 'Slumber Sugah', '4205': "Shark in Sheep's Clothing", '4204': 'President Ozzy',
  '4163': 'Cosmic Kumiho', '4157': 'Astral Aegis', '4161': 'Business Elite', '4160': 'Savage Squirrel',
  '4159': 'Grootlactus', '4156': 'Astral Arcana', '4155': 'The Chronicler', '4164': 'Default',
  '4072': 'B-Boy Prime',
};

const delay = ms => new Promise(r => setTimeout(r, ms));

function decodeEntities(str) {
  if (!str) return '';
  return str
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#8211;/g, '–').replace(/&#8212;/g, '—').replace(/&#8217;/g, "'").replace(/&nbsp;/g, ' ')
    .trim();
}

/** Same rule the existing archive uses: ":" etc. become "-" ("Avengers: Infinity War" -> "Avengers- Infinity War"). */
function sanitizeFilename(name) {
  return (name || 'Unknown')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '') // "Tōkon" -> "Tokon" (keep ImageKit file names ASCII)
    .replace(/[\\/:*?"<>|]/g, '-')
    .trim();
}

const itemIdOf = url => (url.match(/\/item\/(\d+)\//) || [])[1] || null;

async function getText(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

/* ---------------- splashData.ts ---------------- */

function readSplashData() {
  const src = fs.readFileSync(SPLASH_TS, 'utf8');
  const start = src.indexOf('= {') + 2;
  return { src, start, data: JSON.parse(src.slice(start).replace(/;\s*$/, '')) };
}

/** Writes splashData.ts keeping every existing hero and skin in place (the daily Splash pick depends on the order). */
function writeSplashData(data) {
  const { src, start } = readSplashData();
  const out = {};
  for (const hero of Object.keys(data)) out[hero] = [...new Set(data[hero])];
  fs.writeFileSync(SPLASH_TS, src.slice(0, start) + JSON.stringify(out, null, 2) + ';\n');
}

/* ---------------- seen-state ---------------- */

function readSeen() {
  return fs.existsSync(SEEN_PATH) ? JSON.parse(fs.readFileSync(SEEN_PATH, 'utf8')) : { handled: {} };
}

function writeSeen(seen) {
  fs.writeFileSync(SEEN_PATH, JSON.stringify(seen, null, 2) + '\n');
}

/* ---------------- rivalskins.com ---------------- */

async function fetchMvpListing() {
  const html = await getText('https://rivalskins.com/?type=mvp');
  for (const tag of html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi) || []) {
    try {
      const parsed = JSON.parse(tag.replace(/<\/?script[^>]*>/gi, ''));
      if (parsed['@type'] === 'ItemList' && Array.isArray(parsed.itemListElement)) return parsed.itemListElement;
    } catch { /* not the list */ }
  }
  throw new Error('MVP listing not found on rivalskins.com (page layout may have changed)');
}

const COSTUME_CARD = /<a\s+[^>]*href="([^"]+)"[^>]*data-type="costume"[\s\S]*?<div class="bundle-name">([^<]+)<\/div>/gi;
const stripHero = (name, hero) => decodeEntities(name).replace(new RegExp(`^${hero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`, 'i'), '').trim();

/** Works out which costume an MVP belongs to. */
async function resolveSkinName(itemHtml, mvpName, heroName, heroSlug, itemUrl) {
  const id = itemIdOf(itemUrl);
  if (id && KNOWN_SKIN_MAP[id]) return { skin: KNOWN_SKIN_MAP[id], how: 'known map' };
  if (/^default$/i.test(mvpName)) return { skin: 'Default', how: 'default MVP' };

  // Costume in the same bundle
  const bundles = [...itemHtml.matchAll(/class="bundle-link"[^>]*>[\s\S]*?<a\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/gi)];
  for (const [, bundleUrl] of bundles) {
    try {
      const bHtml = await getText(bundleUrl.trim());
      const cards = [...bHtml.matchAll(COSTUME_CARD)];
      const match = cards.find(([, href, name]) =>
        (heroSlug && href.toLowerCase().includes(`/${heroSlug}-costume-`)) ||
        href.toLowerCase().includes(heroName.toLowerCase()) || name.toLowerCase().includes(heroName.toLowerCase()));
      if (match) return { skin: stripHero(match[2], heroName), how: 'bundle costume' };
      if (cards.length === 1) return { skin: stripHero(cards[0][2], heroName), how: 'only costume in bundle' };
    } catch { /* try next bundle */ }
  }

  // Battle pass / store MVPs: the costume is listed on rivalskins.com 1-3 item IDs before its MVP
  if (heroSlug && id) {
    try {
      const cards = [...(await getText(`https://rivalskins.com/hero/${heroSlug}/`)).matchAll(COSTUME_CARD)];
      for (const offset of [2, 1, 3]) {
        const card = cards.find(([, url]) => itemIdOf(url) === String(Number(id) - offset));
        if (card) {
          // Hero-page cards are upper case; the costume's own page has the proper casing
          const page = await getText(card[1].trim()).catch(() => '');
          const title = decodeEntities((page.match(/<h1 class="item-name">([^<]+)<\/h1>/i) || [])[1] || '');
          return { skin: title || stripHero(card[2], heroName), how: `costume item ${Number(id) - offset}` };
        }
      }
    } catch { /* no hero page */ }
  }

  // Costume whose ID prefixes the MVP's ID
  const mvpId = (itemHtml.match(/<th>ID:<\/th>\s*<td>\s*(\d+)\s*<\/td>/i) || [])[1];
  if (heroSlug && mvpId) {
    try {
      const heroHtml = await getText(`https://rivalskins.com/hero/${heroSlug}/`);
      for (const [, url, name] of heroHtml.matchAll(COSTUME_CARD)) {
        try {
          const cId = ((await getText(url.trim())).match(/<th>ID:<\/th>\s*<td>\s*(\d+)\s*<\/td>/i) || [])[1];
          if (cId && mvpId.startsWith(cId)) return { skin: stripHero(name, heroName), how: 'costume ID match' };
        } catch { /* next costume */ }
      }
    } catch { /* no hero page */ }
  }

  if (bundles.length) {
    const b = decodeEntities(bundles[0][2]).replace(new RegExp(`^${heroName}\\s*-\\s*`, 'i'), '').replace(/\s*Bundle$/i, '').trim();
    if (b) return { skin: b, how: 'bundle title (CHECK)' };
  }
  return { skin: mvpName, how: 'MVP name (CHECK)' };
}

/** Uses the game's spelling of the hero name ("NIGHTCRAWLER" -> "Nightcrawler"). */
function canonicalHeroName(raw) {
  const heroesSrc = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'data', 'marvelRivalsData.ts'), 'utf8');
  const found = [...heroesSrc.matchAll(/"name": "([^"]+)"/g)].map(m => m[1]).find(n => n.toLowerCase() === raw.toLowerCase());
  if (found) return found;
  return raw === raw.toUpperCase() ? raw.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()) : raw;
}

async function inspectItem(item) {
  const html = await getText(item.url);
  const crumb = html.match(/href="https:\/\/rivalskins\.com\/hero\/([^"/]+)\/"[^>]*>([^<]+)<\/a>/i);
  const heroSlug = crumb ? crumb[1].trim() : '';
  const heroName = crumb ? canonicalHeroName(decodeEntities(crumb[2])) : 'Unknown';

  let frameUrl = null;
  const views = html.match(/data-views="([^"]+)"/);
  if (views) {
    try { frameUrl = JSON.parse(decodeEntities(views[1]))?.lastframe?.url || null; } catch { /* fall through */ }
  }
  if (!frameUrl) {
    frameUrl = (html.match(/https:\/\/rivalskins\.com\/wp-content\/uploads\/marvel-assets\/videos\/mvp\/last-frame\/mvp_[^\s"']+/i) || [])[0] || null;
  }
  if (frameUrl && frameUrl.startsWith('/')) frameUrl = 'https://rivalskins.com' + frameUrl;

  const mvpName = decodeEntities((html.match(/<h1 class="item-name">([^<]+)<\/h1>/i) || [])[1] || item.name);
  const { skin, how } = await resolveSkinName(html, mvpName, heroName, heroSlug, item.url);
  return { id: itemIdOf(item.url), url: item.url, mvpName, hero: heroName, skin, how, frameUrl };
}

async function findNewItems() {
  const seen = readSeen();
  const listing = await fetchMvpListing();
  return listing.filter(it => !seen.handled[itemIdOf(it.url)]);
}

/* ---------------- commands ---------------- */

async function check({ quiet = false } = {}) {
  const items = await findNewItems();
  const { data: splash } = readSplashData();
  const rows = [];
  for (const item of items) {
    try {
      const info = await inspectItem(item);
      info.heroInGame = info.hero in splash;
      info.alreadyInGame = (splash[info.hero] || []).some(entry => displayNameOf(entry) === sanitizeFilename(info.skin));
      rows.push(info);
      if (!quiet) {
        console.log(`${info.id}  ${info.hero} / ${info.skin}   [${info.how}]${info.heroInGame ? '' : '  (hero not in Splash data yet)'}${info.alreadyInGame ? '  (already in game)' : ''}${info.frameUrl ? '' : '  NO IMAGE'}`);
      }
    } catch (e) {
      console.error(`  ! ${item.url}: ${e.message}`);
    }
    await delay(250);
  }
  if (!quiet) console.log(`\n${rows.length} unhandled MVP item(s).`);
  return rows;
}

async function download() {
  const rows = await check();
  fs.mkdirSync(BATCH_DIR, { recursive: true });
  const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];
  const seen = readSeen();
  for (const r of rows) {
    if (r.alreadyInGame) { seen.handled[r.id] = 'already in game'; continue; }
    if (!r.frameUrl) continue;
    const ext = ((r.frameUrl.match(/\.(webp|png|jpe?g)($|\?)/i) || [])[1] || 'png').toLowerCase();
    let filename = `${sanitizeFilename(r.skin)}.${ext}`;
    let dest = path.join(BATCH_DIR, sanitizeFilename(r.hero), filename);
    if (fs.existsSync(dest)) { console.log(`exists: ${r.hero}/${filename}`); continue; }
    let res = await fetch(r.frameUrl, { headers: { ...HEADERS, Referer: r.url } });
    if (!res.ok) {
      // The site sometimes lists .png for a frame stored as .webp (and the reverse)
      const altExt = ext === 'png' ? 'webp' : 'png';
      const alt = await fetch(r.frameUrl.replace(/\.(png|webp)(\?|$)/i, `.${altExt}$2`), { headers: { ...HEADERS, Referer: r.url } });
      if (!alt.ok) { console.error(`  ! download failed (${res.status}) ${r.frameUrl}`); continue; }
      res = alt;
      filename = filename.replace(/\.(png|webp)$/i, `.${altExt}`);
      dest = path.join(path.dirname(dest), filename);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
    manifest.push({ hero: r.hero, skin: r.skin, filename, path: dest, sizeBytes: buf.length, url: r.frameUrl, itemUrl: r.url });
    seen.handled[r.id] = `${r.hero}/${filename}`;
    console.log(`saved: ${r.hero}/${filename} (${(buf.length / 1048576).toFixed(2)} MB)`);
    await delay(250);
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  writeSeen(seen);
}

/*
 * The ImageKit upload API only keeps letters, digits, "." and "-" in names (others become "_") and
 * rejects folder names with spaces. Older skins were uploaded through the dashboard with spaces
 * ("Black Cat/King Thor.png") and are listed in splashData.ts by file name only. Skins uploaded here
 * use underscore names and are listed by their path under mvp_last_frames ("Black_Cat/Fatal_Weaver.png");
 * the game shows them with spaces again (see skinDisplayName in frontend/src/features/splash/targets.ts).
 */
const imagekitSafe = name => name.replace(/[^\p{L}\p{N}.-]/gu, '_');
const displayNameOf = entry => entry.slice(entry.lastIndexOf('/') + 1).replace(/\.(png|webp)$/i, '').replace(/_/g, ' ');

function cdnTarget(hero, file) {
  const legacyFolder = hero.replace(/&/g, 'and');
  const folder = imagekitSafe(legacyFolder);
  const name = imagekitSafe(file);
  // Same as the dashboard naming -> keep the short form
  const entry = folder === legacyFolder && name === file ? file : `${folder}/${name}`;
  return { folder: `${IMAGEKIT_FOLDER}/${folder}`, name, entry };
}

async function upload({ dryRun, skipHeroes }) {
  const key = dryRun ? null : imagekit.privateKey();
  if (!dryRun && !key) throw new Error('IMAGEKIT_PRIVATE_KEY not set (add it to the repo-root .env file).');

  const { data: splash } = readSplashData();
  const files = [];
  for (const hero of fs.readdirSync(BATCH_DIR)) {
    const dir = path.join(BATCH_DIR, hero);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const file of fs.readdirSync(dir)) files.push({ hero, file, local: path.join(dir, file) });
  }

  let done = 0;
  for (const f of files) {
    const label = `${f.hero}/${f.file}`;
    if (skipHeroes.includes(f.hero)) { console.log(`skip (hero excluded): ${label}`); continue; }
    const { folder, name, entry } = cdnTarget(f.hero, f.file);
    if (displayNameOf(entry) !== f.file.replace(/\.(png|webp)$/i, '')) {
      console.error(`  ! "${f.file}" would show as "${displayNameOf(entry)}" in the game; rename it (letters, digits, spaces, "." and "-" only) and retry.`);
      continue;
    }
    const url = imagekit.publicUrl(folder, name);
    const live = await imagekit.isLive(url);

    if (dryRun) {
      console.log(`${live ? 'already on ImageKit' : 'would upload       '}  ${label}  ->  ${entry}${f.hero in splash ? '' : '   (new hero in Splash data)'}`);
      continue;
    }

    if (!live) {
      const res = await imagekit.uploadFile(f.local, folder, name, key);
      if (!res.ok) { console.error(`  ! upload failed ${label}: ${res.error}`); continue; }
      if (res.name && res.name !== name) {
        console.error(`  ! ImageKit stored ${label} as "${res.name}" (expected "${name}"); not adding it to the game.`);
        continue;
      }
    }

    // Only trust the public URL the game will load
    if (!(await imagekit.waitUntilLive(url))) { console.error(`  ! not reachable after upload: ${url}`); continue; }

    splash[f.hero] = [...(splash[f.hero] || []), entry];
    const archived = path.join(ARCHIVE_DIR, f.hero, f.file);
    fs.mkdirSync(path.dirname(archived), { recursive: true });
    if (!fs.existsSync(archived)) fs.renameSync(f.local, archived); else fs.unlinkSync(f.local);
    done++;
    console.log(`${live ? 'was already live' : 'uploaded'} + added to game: ${label}`);
  }

  if (!dryRun) {
    writeSplashData(splash);
    for (const hero of fs.readdirSync(BATCH_DIR)) {
      const dir = path.join(BATCH_DIR, hero);
      if (fs.statSync(dir).isDirectory() && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    }
    console.log(`\n${done} of ${files.length} skin(s) live and added to splashData.ts.`);
  }
}

/** Uploads every file in a local folder to an ImageKit folder (e.g. new ability icons) and verifies each URL. */
async function uploadDir(localDir, folder, { dryRun }) {
  const key = dryRun ? null : imagekit.privateKey();
  if (!dryRun && !key) throw new Error('IMAGEKIT_PRIVATE_KEY not set (add it to the repo-root .env file).');
  let ok = 0;
  const files = fs.readdirSync(localDir).filter(f => fs.statSync(path.join(localDir, f)).isFile());
  for (const file of files) {
    const url = imagekit.publicUrl(folder, file);
    const live = await imagekit.isLive(url);
    if (dryRun) { console.log(`${live ? 'already on ImageKit' : 'would upload       '}  ${folder}/${file}`); continue; }
    if (!live) {
      const res = await imagekit.uploadFile(path.join(localDir, file), folder, file, key);
      if (!res.ok) { console.error(`  ! upload failed ${file}: ${res.error}`); continue; }
    }
    if (await imagekit.waitUntilLive(url)) { ok++; console.log(`live: ${url}`); }
    else console.error(`  ! not reachable: ${url}`);
  }
  if (!dryRun) console.log(`\n${ok} of ${files.length} file(s) live.`);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const dryRun = rest.includes('--dry-run');
  const skipHeroes = rest.flatMap((a, i) => (a === '--skip-hero' ? [rest[i + 1]] : []));
  if (cmd === 'check') await check();
  else if (cmd === 'download') await download();
  else if (cmd === 'upload') await upload({ dryRun, skipHeroes });
  else if (cmd === 'upload-dir' && rest[0] && rest[1]) await uploadDir(path.resolve(rest[0]), rest[1], { dryRun });
  else {
    console.log('Usage: node scripts/update_skins.js <check|download|upload> [--dry-run] [--skip-hero "Name"]');
    console.log('       node scripts/update_skins.js upload-dir <local folder> <imagekit folder> [--dry-run]');
  }
}

main().catch(e => { console.error(e.message || e); process.exit(1); });
