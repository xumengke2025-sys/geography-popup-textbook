/**
 * Download and cache verified open-source CC0 (Poly Haven) and CC BY 4.0
 * (Solar System Scope) textures and HDRIs into work/open-assets/.
 * Offline runtime assets are staged into public/ via prepare-open-assets.py.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = join(ROOT, 'work/open-assets');
const PUBLIC_STUDIO = join(ROOT, 'public/studio');

const POLYHAVEN_TEXTURES = {
  brown_leather: ['Diffuse', 'nor_gl', 'Rough', 'AO'],
  black_walnut_veneer_01: ['Diffuse', 'nor_gl', 'Rough', 'AO'],
  metal_plate_02: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Metal'],
  green_metal_rust: ['Diffuse', 'nor_gl', 'Rough', 'AO'],
  damp_beach_sand: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'],
  coast_sand_01: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'],
  brown_mud_03: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'],
  excavated_soil_wall: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'],
  brown_mud_dry: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'],
  bicolour_gravel: ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement'],
};

const PLANET_TEXTURES = [
  ['mercury.jpg', 'https://www.solarsystemscope.com/textures/download/2k_mercury.jpg'],
  ['venus.jpg', 'https://www.solarsystemscope.com/textures/download/2k_venus_surface.jpg'],
  ['earth.jpg', 'https://www.solarsystemscope.com/textures/download/2k_earth_daymap.jpg'],
  ['mars.jpg', 'https://www.solarsystemscope.com/textures/download/2k_mars.jpg'],
  ['jupiter.jpg', 'https://www.solarsystemscope.com/textures/download/2k_jupiter.jpg'],
  ['saturn.jpg', 'https://www.solarsystemscope.com/textures/download/2k_saturn.jpg'],
  ['saturn_ring_alpha.png', 'https://www.solarsystemscope.com/textures/download/2k_saturn_ring_alpha.png'],
  ['uranus.jpg', 'https://www.solarsystemscope.com/textures/download/2k_uranus.jpg'],
  ['neptune.jpg', 'https://www.solarsystemscope.com/textures/download/2k_neptune.jpg'],
];

const HEADERS = { 'User-Agent': 'EarthFieldbook-AssetFetcher/1.0' };

const md5Hex = (buf) => createHash('md5').update(buf).digest('hex');
const sha256Hex = (buf) => createHash('sha256').update(buf).digest('hex');

async function fetchBuffer(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
}

async function ensureFile(dest, url, expectedMd5) {
  await mkdir(dirname(dest), { recursive: true });
  try {
    const existing = await readFile(dest);
    if (existing.length > 0 && (!expectedMd5 || md5Hex(existing) === expectedMd5)) {
      return { path: dest, bytes: existing.length, sha256: sha256Hex(existing), cached: true };
    }
  } catch { /* cache miss */ }
  const data = await fetchBuffer(url);
  if (expectedMd5 && md5Hex(data) !== expectedMd5) {
    throw new Error(`MD5 mismatch for ${url}: got ${md5Hex(data)}, expected ${expectedMd5}`);
  }
  await writeFile(dest, data);
  return { path: dest, bytes: data.length, sha256: sha256Hex(data), cached: false };
}

async function main() {
  const manifest = { generatedAt: new Date().toISOString(), polyhaven: [], solarSystemScope: [] };

  // 1. Reading Room HDRIs (1k for browser runtime IBL, 2k for Blender studio)
  const hdrMeta = await (await fetch('https://api.polyhaven.com/files/reading_room', { headers: HEADERS })).json();
  for (const resKey of ['1k', '2k']) {
    const entry = hdrMeta.hdri[resKey].hdr;
    const dest = join(CACHE, 'hdris', `reading_room_${resKey}.hdr`);
    const info = await ensureFile(dest, entry.url, entry.md5);
    manifest.polyhaven.push({
      id: 'reading_room', map: `hdri_${resKey}`, url: entry.url, license: 'CC0-1.0',
      localPath: dest, bytes: info.bytes, sha256: info.sha256,
    });
    console.log(`[HDRI] reading_room_${resKey}.hdr (${(info.bytes / 1e6).toFixed(2)} MB, cached=${info.cached})`);
  }
  await mkdir(PUBLIC_STUDIO, { recursive: true });
  await copyFile(join(CACHE, 'hdris/reading_room_1k.hdr'), join(PUBLIC_STUDIO, 'reading-room.hdr'));

  // 2. Poly Haven 2K PBR texture maps
  for (const [assetId, channels] of Object.entries(POLYHAVEN_TEXTURES)) {
    const meta = await (await fetch(`https://api.polyhaven.com/files/${assetId}`, { headers: HEADERS })).json();
    for (const channel of channels) {
      const formats = meta[channel]?.['2k'] ?? meta[channel]?.['1k'];
      if (!formats) throw new Error(`Missing 2k/1k for ${assetId}.${channel}`);
      // Displacement uses PNG if available for precision; others prefer JPG to keep local cache compact.
      const preferred = channel === 'Displacement'
        ? (formats.png ?? formats.jpg ?? formats.exr)
        : (formats.jpg ?? formats.png);
      if (!preferred) throw new Error(`No supported format for ${assetId}.${channel}`);
      const filename = preferred.url.split('/').pop();
      const dest = join(CACHE, 'textures', assetId, filename);
      const info = await ensureFile(dest, preferred.url, preferred.md5);
      manifest.polyhaven.push({
        id: assetId, map: channel, url: preferred.url, license: 'CC0-1.0',
        localPath: dest, bytes: info.bytes, sha256: info.sha256,
      });
      console.log(`[PBR] ${assetId}/${filename} (${(info.bytes / 1e3).toFixed(0)} KB, cached=${info.cached})`);
    }
  }

  // 3. Solar System Scope CC BY 4.0 planet textures
  for (const [name, url] of PLANET_TEXTURES) {
    const dest = join(CACHE, 'planets', name);
    const info = await ensureFile(dest, url, null);
    manifest.solarSystemScope.push({
      file: name, url, license: 'CC-BY-4.0', attribution: 'Solar System Scope (https://www.solarsystemscope.com/textures/)',
      localPath: dest, bytes: info.bytes, sha256: info.sha256,
    });
    console.log(`[PLANET] ${name} (${(info.bytes / 1e3).toFixed(0)} KB, cached=${info.cached})`);
  }

  await writeFile(join(CACHE, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  const hdrStat = await stat(join(PUBLIC_STUDIO, 'reading-room.hdr'));
  console.log(`Done! public/studio/reading-room.hdr ready (${(hdrStat.size / 1e6).toFixed(2)} MB).`);
}

main().catch((err) => { console.error(err); process.exit(1); });
