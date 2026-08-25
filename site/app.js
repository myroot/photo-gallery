const fallbackAlbum = {
  slug: 'welcome', title: '빛이 머문 순간들', description: '사진과 그 순간의 카메라 기록을 함께 보관합니다.', date: 'PHOTO JOURNAL',
  photos: [{ title: '첫 번째 프레임', caption: 'albums 폴더에 사진을 추가하고 push하면 촬영 기록과 함께 자동으로 나타납니다.', src: null,
    metadata: { camera: 'Nikon camera', lens: 'Lens information', aperture: null, shutter: null, iso: null, focalLength: null },
    pictureControl: { PictureControlName: '사진의 MakerNote에서 자동 추출됩니다' } }]
};

const state = { albums: [], album: fallbackAlbum, index: 0 };
const $ = (selector) => document.querySelector(selector);
const pad = (value) => String(value).padStart(2, '0');

async function loadAlbums() {
  try {
    const response = await fetch('./data/albums.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('manifest not found');
    const data = await response.json();
    state.albums = data.albums || [];
    if (state.albums.length) await selectAlbum(state.albums[0].slug, false);
  } catch {
    state.albums = [fallbackAlbum];
    render();
  }
  renderAlbumList();
}

async function selectAlbum(slug, close = true) {
  const summary = state.albums.find((album) => album.slug === slug);
  if (summary?.photos) state.album = summary;
  else {
    const response = await fetch(`./data/albums/${encodeURIComponent(slug)}.json`, { cache: 'no-cache' });
    state.album = await response.json();
  }
  state.index = 0;
  render();
  renderAlbumList();
  if (close) closeAlbums();
}

function showPhoto(direction) {
  const length = state.album.photos?.length || 1;
  state.index = (state.index + direction + length) % length;
  renderPhoto();
}

function formatShutter(value) {
  if (!value) return '—';
  if (typeof value === 'string') return value.replace(/s(ec)?$/i, '');
  return value >= 1 ? `${value}\u2033` : `1/${Math.round(1 / value)}`;
}

function formatAperture(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return '—';
  if (Number.isInteger(number)) return `F${number < 10 ? number.toFixed(1) : number}`;
  return `F${number.toFixed(1)}`;
}

function formatExposureBias(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const sign = number > 0 ? '+' : '';
  return `${sign}${number} EV`;
}

function exposureItems(photo) {
  const meta = photo.metadata || {};
  return [['Aperture', formatAperture(meta.aperture)], ['Shutter speed', formatShutter(meta.shutter)], ['ISO', meta.iso || '—'], ['Exposure bias', formatExposureBias(meta.exposureBias)]];
}

function cameraItems(photo) {
  const meta = photo.metadata || {};
  return [['Camera', meta.camera || '—'], ['Lens', meta.lens || '—'], ['Focal length', meta.focalLength ? `${meta.focalLength}mm` : '—'], ['Captured', meta.takenAt || '—']];
}

function renderDefinitionList(target, items, className = '') {
  target.innerHTML = items.map(([key, value]) => `<div class="${className}"><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
}

function render() {
  $('#albumTitle').textContent = state.album.title;
  $('#albumDescription').textContent = state.album.description || '';
  $('#albumDate').textContent = state.album.date || 'PHOTO JOURNAL';
  renderPhoto();
}

function renderPhoto() {
  const photos = state.album.photos?.length ? state.album.photos : fallbackAlbum.photos;
  const item = photos[state.index] || photos[0];
  const image = $('#photo');
  if (item.src) {
    image.src = item.src; image.alt = item.alt || item.title || state.album.title; image.classList.add('is-visible'); $('#emptyArt').hidden = true;
  } else {
    image.removeAttribute('src'); image.classList.remove('is-visible'); $('#emptyArt').hidden = false;
  }
  $('#photoTitle').textContent = item.title || item.filename || 'Untitled';
  $('#photoCaption').textContent = item.caption || '';
  $('#currentIndex').textContent = pad(state.index + 1);
  $('#totalPhotos').textContent = pad(photos.length);
  renderDefinitionList($('#exposureStrip'), exposureItems(item));
  renderDefinitionList($('#cameraMetadata'), cameraItems(item));
  const entries = Object.entries(item.pictureControl || {}).filter(([key]) => !key.startsWith('_'));
  $('#pictureControl').hidden = entries.length === 0;
  $('#pictureControlData').innerHTML = entries.map(([key, value]) => `<div class="pc-item"><span>${escapeHtml(prettyKey(key))}</span><strong>${escapeHtml(value)}</strong></div>`).join('');
}

function renderAlbumList() {
  $('#albumCount').textContent = state.albums.length;
  $('#albumList').innerHTML = state.albums.map((album, index) => `<button type="button" data-album="${escapeHtml(album.slug)}" aria-current="${album.slug === state.album.slug}"><small>${pad(index + 1)}</small><strong>${escapeHtml(album.title)}</strong><small>${album.count ?? album.photos?.length ?? 0}</small></button>`).join('');
  document.querySelectorAll('[data-album]').forEach((button) => button.addEventListener('click', () => selectAlbum(button.dataset.album)));
}

function prettyKey(value) { return value.replace(/^PictureControl/, '').replace(/([a-z])([A-Z])/g, '$1 $2') || 'Name'; }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]); }
function openAlbums() { $('#albumPanel').classList.add('is-open'); $('#panelBackdrop').classList.add('is-open'); $('#albumToggle').setAttribute('aria-expanded', 'true'); }
function closeAlbums() { $('#albumPanel').classList.remove('is-open'); $('#panelBackdrop').classList.remove('is-open'); $('#albumToggle').setAttribute('aria-expanded', 'false'); }

$('#prevButton').addEventListener('click', () => showPhoto(-1));
$('#nextButton').addEventListener('click', () => showPhoto(1));
$('#albumToggle').addEventListener('click', openAlbums);
$('#albumClose').addEventListener('click', closeAlbums);
$('#panelBackdrop').addEventListener('click', closeAlbums);
document.addEventListener('keydown', (event) => { if (event.key === 'ArrowLeft') showPhoto(-1); if (event.key === 'ArrowRight') showPhoto(1); if (event.key === 'Escape') closeAlbums(); });
let touchStart = null;
$('#frame').addEventListener('touchstart', (event) => { touchStart = event.changedTouches[0].clientX; }, { passive: true });
$('#frame').addEventListener('touchend', (event) => { if (touchStart == null) return; const distance = event.changedTouches[0].clientX - touchStart; if (Math.abs(distance) > 50) showPhoto(distance > 0 ? -1 : 1); touchStart = null; }, { passive: true });
$('#year').textContent = new Date().getFullYear();
render();
loadAlbums();
