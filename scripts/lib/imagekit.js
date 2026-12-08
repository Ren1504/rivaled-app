// Minimal ImageKit helpers for the asset scripts.
// Needs IMAGEKIT_PRIVATE_KEY in the environment or in the repo-root .env file (git-ignored).
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const PUBLIC_BASE = 'https://ik.imagekit.io/veiuag1gp';

function privateKey() {
  if (process.env.IMAGEKIT_PRIVATE_KEY) return process.env.IMAGEKIT_PRIVATE_KEY.trim();
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return null;
  const line = fs.readFileSync(envPath, 'utf8').split(/\r?\n/).find(l => /^\s*IMAGEKIT_PRIVATE_KEY\s*=/.test(l));
  return line ? line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') : null;
}

/** Public URL for a file in an ImageKit folder, e.g. ("mvp_last_frames/Thor", "King Thor.png"). */
function publicUrl(folder, fileName) {
  const parts = folder.split('/').filter(Boolean).map(encodeURIComponent);
  return `${PUBLIC_BASE}/${parts.join('/')}/${encodeURIComponent(fileName)}`;
}

async function isLive(url) {
  return (await fetch(url, { method: 'HEAD' })).ok;
}

/** Waits for the CDN to serve a just-uploaded file. */
async function waitUntilLive(url, tries = 15) {
  for (let i = 0; i < tries; i++) {
    if (await isLive(url)) return true;
    await new Promise(r => setTimeout(r, 3000));
  }
  return false;
}

/**
 * Uploads one local file to an ImageKit folder under its own name (never overwrites).
 * Returns { ok, name, error }.
 */
async function uploadFile(localPath, folder, fileName, key) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(localPath)]), fileName);
  form.append('fileName', fileName);
  form.append('folder', '/' + folder.split('/').filter(Boolean).join('/'));
  form.append('useUniqueFileName', 'false');
  form.append('overwriteFile', 'false');
  const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(key + ':').toString('base64') },
    body: form,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: `${res.status} ${body.message || ''}`.trim() };
  return { ok: true, name: body.name };
}

module.exports = { ROOT, privateKey, publicUrl, isLive, waitUntilLive, uploadFile };
