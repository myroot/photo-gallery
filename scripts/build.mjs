import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import exifr from 'exifr';

const root = process.cwd();
const sourceDir = path.join(root, 'site');
const albumsDir = path.join(root, 'albums');
const outputDir = path.join(root, 'dist');
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

const pcAdjust = { 0:'Default Settings', 1:'Quick Adjust', 2:'Full Control' };
const filterEffects = { 0x80:'Off', 0x81:'Yellow', 0x82:'Orange', 0x83:'Red', 0x84:'Green', 0xff:'n/a' };
const toningEffects = { 0x80:'B&W', 0x81:'Sepia', 0x82:'Cyanotype', 0x83:'Red', 0x84:'Yellow', 0x85:'Green', 0x86:'Blue-green', 0x87:'Blue', 0x88:'Purple-blue', 0x89:'Red-purple', 0xff:'n/a' };

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await cp(sourceDir, outputDir, { recursive: true });
await mkdir(path.join(outputDir, 'data', 'albums'), { recursive: true });
await mkdir(path.join(outputDir, 'photos'), { recursive: true });

const albumEntries = await readdir(albumsDir, { withFileTypes: true }).catch(() => []);
const summaries = [];

for (const entry of albumEntries.filter((item) => item.isDirectory() && !item.name.startsWith('.') && !item.name.startsWith('_'))) {
  const slug = safeSlug(entry.name);
  const albumSource = path.join(albumsDir, entry.name);
  const config = await readJson(path.join(albumSource, 'album.json'));
  const files = (await readdir(albumSource, { withFileTypes: true }))
    .filter((item) => item.isFile() && imageExtensions.has(path.extname(item.name).toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

  const outputPhotos = path.join(outputDir, 'photos', slug);
  await mkdir(outputPhotos, { recursive: true });
  const photos = [];

  for (const file of files) {
    const sourcePath = path.join(albumSource, file.name);
    const outputName = file.name;
    await cp(sourcePath, path.join(outputPhotos, outputName));
    const overrides = config.photos?.[file.name] || {};
    const extracted = await extractMetadata(sourcePath);
    photos.push({
      filename: file.name,
      src: `./photos/${encodeURIComponent(slug)}/${encodeURIComponent(outputName)}`,
      title: overrides.title || humanizeFilename(file.name),
      caption: overrides.caption || '',
      alt: overrides.alt || overrides.title || humanizeFilename(file.name),
      metadata: { ...extracted.metadata, ...(overrides.metadata || {}) },
      pictureControl: overrides.pictureControl || extracted.pictureControl
    });
  }

  const album = {
    slug,
    title: config.title || humanizeFilename(entry.name),
    description: config.description || '',
    date: config.date || 'PHOTO JOURNAL',
    order: Number(config.order ?? 999),
    cover: config.cover ? `./photos/${encodeURIComponent(slug)}/${encodeURIComponent(config.cover)}` : photos[0]?.src || null,
    photos
  };
  await writeJson(path.join(outputDir, 'data', 'albums', `${slug}.json`), album);
  summaries.push({ slug, title: album.title, description: album.description, date: album.date, order: album.order, cover: album.cover, count: photos.length });
}

summaries.sort((a, b) => {
  if (a.order !== b.order) {
    return a.order - b.order;
  }
  const isDateA = /^\d/.test(a.date);
  const isDateB = /^\d/.test(b.date);
  if (isDateA && isDateB) {
    return b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'ko');
  }
  if (isDateA) return -1;
  if (isDateB) return 1;
  return a.title.localeCompare(b.title, 'ko');
});
await writeJson(path.join(outputDir, 'data', 'albums.json'), { generatedAt: new Date().toISOString(), albums: summaries });
console.log(`Built ${summaries.length} album(s), ${summaries.reduce((sum, album) => sum + album.count, 0)} photo(s).`);

async function extractMetadata(filePath) {
  try {
    const data = await readFile(filePath);
    const exif = await exifr.parse(data, { ifd0:true, exif:true, gps:false, iptc:false, xmp:false, makerNote:true, userComment:false, translateValues:true, translateKeys:true, reviveValues:true, mergeOutput:true, silentErrors:true });
    if (!exif) return emptyMetadata();
    const makerNote = exif.makerNote || exif.MakerNote;
    const tags = makerNote ? parseNikonMakerNote(makerNote) : null;
    const pictureControl = tags?.get(0x0023) ? parseNikonPictureControl(tags.get(0x0023)) : null;
    return {
      metadata: {
        camera: [exif.Make, exif.Model].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() || null,
        lens: exif.LensModel || exif.LensInfo || exif.Lens || null,
        aperture: numberOrNull(exif.FNumber ?? exif.ApertureValue),
        shutter: numberOrNull(exif.ExposureTime),
        iso: numberOrNull(exif.ISO),
        focalLength: numberOrNull(exif.FocalLength),
        exposureBias: numberOrNull(exif.ExposureCompensation ?? exif.ExposureBiasValue),
        takenAt: formatDate(exif.DateTimeOriginal || exif.CreateDate)
      },
      pictureControl
    };
  } catch (error) {
    console.warn(`EXIF skipped: ${path.basename(filePath)} (${error.message})`);
    return emptyMetadata();
  }
}

function parseNikonMakerNote(input) {
  const bytes = toBytes(input);
  if (!bytes || bytes.length < 18 || String.fromCharCode(...bytes.slice(0, 5)) !== 'Nikon') return null;
  const tiff = 10;
  const littleEndian = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset) => view.getUint16(offset, littleEndian);
  const u32 = (offset) => view.getUint32(offset, littleEndian);
  if (u16(tiff + 2) !== 0x002a) return null;
  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > bytes.length) return null;
  const sizes = { 1:1, 2:1, 3:2, 4:4, 5:8, 6:1, 7:1, 8:2, 9:4, 10:8, 11:4, 12:8 };
  const tags = new Map();
  const count = u16(ifd);
  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > bytes.length) break;
    const tag = u16(entry);
    const length = (sizes[u16(entry + 2)] || 1) * u32(entry + 4);
    const offset = length <= 4 ? entry + 8 : tiff + u32(entry + 8);
    if (offset >= 0 && offset + length <= bytes.length) tags.set(tag, bytes.slice(offset, offset + length));
  }
  return tags;
}

function parseNikonPictureControl(input) {
  const bytes = toBytes(input);
  if (!bytes || bytes.length < 20) return null;
  const version = readString(bytes, 0, 4);
  const result = { PictureControlVersion: version };
  if (version.startsWith('01') && bytes.length >= 58) {
    Object.assign(result, basePictureControl(bytes, 4, 24, 48), { PictureControlQuickAdjust:adjustment(bytes[49]), Sharpness:adjustment(bytes[50]), Contrast:adjustment(bytes[51]), Brightness:adjustment(bytes[52]), Saturation:adjustment(bytes[53]), HueAdjustment:adjustment(bytes[54]), FilterEffect:filterEffects[bytes[55]] ?? bytes[55], ToningEffect:toningEffects[bytes[56]] ?? bytes[56], ToningSaturation:adjustment(bytes[57]) });
  } else if (version.startsWith('02') && bytes.length >= 66) {
    Object.assign(result, basePictureControl(bytes, 4, 24, 48), { PictureControlQuickAdjust:adjustment(bytes[49]), Sharpness:adjustment(bytes[51]), Clarity:adjustment(bytes[53]), Contrast:adjustment(bytes[55]), Brightness:adjustment(bytes[57]), Saturation:adjustment(bytes[59]), Hue:adjustment(bytes[61]), FilterEffect:filterEffects[bytes[63]] ?? bytes[63], ToningEffect:toningEffects[bytes[64]] ?? bytes[64], ToningSaturation:adjustment(bytes[65]) });
  } else if (version.startsWith('03') && bytes.length >= 74) {
    Object.assign(result, basePictureControl(bytes, 8, 28, 54), { PictureControlQuickAdjust:adjustment(bytes[55]), Sharpness:adjustment(bytes[57]), MidRangeSharpness:adjustment(bytes[59]), Clarity:adjustment(bytes[61]), Contrast:adjustment(bytes[63]), Brightness:adjustment(bytes[65]), Saturation:adjustment(bytes[67]), Hue:adjustment(bytes[69]), FilterEffect:filterEffects[bytes[71]] ?? bytes[71], ToningEffect:toningEffects[bytes[72]] ?? bytes[72], ToningSaturation:adjustment(bytes[73]) });
  } else {
    result.PictureControlName = readString(bytes, 4, 20) || 'Unknown';
    result._note = `Unsupported Picture Control version: ${version}`;
  }
  return result;
}

function basePictureControl(bytes, nameOffset, baseOffset, adjustOffset) { return { PictureControlName:readString(bytes,nameOffset,20), PictureControlBase:readString(bytes,baseOffset,20), PictureControlAdjust:pcAdjust[bytes[adjustOffset]] ?? bytes[adjustOffset] }; }
function adjustment(raw) { if (raw === 0xff) return 'Auto'; if (raw === 0xfe) return 'n/a'; const value = raw - 0x80; return value >= 0 ? `+${value}` : String(value); }
function readString(bytes, offset, length) { let value = ''; for (let i=0; i<length && offset+i<bytes.length; i+=1) { if (!bytes[offset+i]) break; value += String.fromCharCode(bytes[offset+i]); } return value.trim(); }
function toBytes(value) { if (value instanceof Uint8Array) return value; if (value instanceof ArrayBuffer) return new Uint8Array(value); if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer,value.byteOffset,value.byteLength); return null; }
function numberOrNull(value) { const number = Number(value); return Number.isFinite(number) ? number : null; }
function formatDate(value) { if (!value) return null; if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString().replace('T',' ').slice(0,19); return String(value); }
function emptyMetadata() { return { metadata:{ camera:null,lens:null,aperture:null,shutter:null,iso:null,focalLength:null,exposureBias:null,takenAt:null }, pictureControl:null }; }
function safeSlug(value) { return value.normalize('NFKD').replace(/[^a-zA-Z0-9가-힣_-]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase() || 'album'; }
function humanizeFilename(value) { return path.parse(value).name.replace(/[-_]+/g,' ').trim(); }
async function readJson(file) { try { return JSON.parse(await readFile(file,'utf8')); } catch { return {}; } }
async function writeJson(file, value) { await writeFile(file, `${JSON.stringify(value,null,2)}\n`, 'utf8'); }
