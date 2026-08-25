const fallbackAlbum = {
  slug: 'welcome', title: '사진 모음', description: '촬영한 사진과 카메라 정보를 앨범별로 정리합니다.', date: 'PHOTO ARCHIVE',
  photos: [{ title: '첫 번째 프레임', caption: 'albums 폴더에 사진을 추가하고 push하면 촬영 기록과 함께 자동으로 나타납니다.', src: null,
    metadata: { camera: 'Nikon camera', lens: 'Lens information', aperture: null, shutter: null, iso: null, focalLength: null },
    pictureControl: { PictureControlName: '사진의 MakerNote에서 자동 추출됩니다' } }]
};

const state = { albums: [], album: fallbackAlbum, index: 0 };
const drag = { active: false, animating: false, pointerId: null, startX: 0, currentX: 0, startedAt: 0, direction: 0 };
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
  resetSlides();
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

function getPhotos() {
  return state.album.photos?.length ? state.album.photos : fallbackAlbum.photos;
}

function wrappedIndex(index, length = getPhotos().length) {
  return (index + length) % length;
}

function showPhoto(direction) {
  if (drag.animating || getPhotos().length < 2) return;
  const frame = $('#frame');
  const width = frame.clientWidth;
  preparePreview(direction, width);
  drag.animating = true;
  animateSlides(-direction * width, 0, () => {
    state.index = wrappedIndex(state.index + direction);
    resetSlides();
    renderPhoto();
  });
}

function preparePreview(direction, width) {
  const item = getPhotos()[wrappedIndex(state.index + direction)];
  const preview = $('#photoPreview');
  preview.src = item.src;
  preview.alt = '';
  preview.classList.add('is-visible');
  preview.classList.remove('is-animating');
  preview.style.transform = `translate3d(${direction * width}px,0,0)`;
}

function positionSlides(distance, direction) {
  $('#photo').style.transform = `translate3d(${distance}px,0,0)`;
  $('#photoPreview').style.transform = `translate3d(${distance + direction * $('#frame').clientWidth}px,0,0)`;
}

function animateSlides(photoX, previewX, done) {
  const photo = $('#photo');
  const preview = $('#photoPreview');
  photo.classList.remove('is-animating');
  preview.classList.remove('is-animating');
  void preview.offsetWidth;
  photo.classList.add('is-animating');
  preview.classList.add('is-animating');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      photo.style.transform = `translate3d(${photoX}px,0,0)`;
      preview.style.transform = `translate3d(${previewX}px,0,0)`;
    });
  });
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    done();
  };
  photo.addEventListener('transitionend', finish, { once: true });
  window.setTimeout(finish, 420);
}

function resetSlides() {
  const preview = $('#photoPreview');
  const photo = $('#photo');
  drag.active = false;
  drag.animating = false;
  drag.direction = 0;
  $('#frame').classList.remove('is-dragging');
  photo.classList.remove('is-animating');
  preview.classList.remove('is-animating', 'is-visible');
  photo.style.transform = '';
  preview.style.transform = '';
  preview.removeAttribute('src');
}

function formatShutter(value) {
  if (!value) return '—';
  if (typeof value === 'string') return value.replace(/s(ec)?$/i, '');
  return value >= 1 ? `${value}\u2033` : `1/${Math.round(1 / value)}`;
}

function formatAperture(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return '—';
  if (Number.isInteger(number)) return `ƒ/${number < 10 ? number.toFixed(1) : number}`;
  return `ƒ/${number.toFixed(1)}`;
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

function updateFrameAspect(image) {
  if (!image.naturalWidth || !image.naturalHeight) return;
  $('#frame').style.setProperty('--photo-aspect', `${image.naturalWidth} / ${image.naturalHeight}`);
}

function renderPhoto() {
  const photos = getPhotos();
  const item = photos[state.index] || photos[0];
  const image = $('#photo');
  if (item.src) {
    image.onload = () => updateFrameAspect(image);
    image.src = item.src; image.alt = item.alt || item.title || state.album.title; image.classList.add('is-visible'); $('#emptyArt').hidden = true;
    if (image.complete) updateFrameAspect(image);
  } else {
    image.onload = null;
    image.removeAttribute('src'); image.classList.remove('is-visible'); $('#emptyArt').hidden = false;
    $('#frame').style.setProperty('--photo-aspect', '3 / 2');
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
  $('#prevButton').hidden = photos.length < 2;
  $('#nextButton').hidden = photos.length < 2;
  if (photos.length > 1) {
    [wrappedIndex(state.index - 1), wrappedIndex(state.index + 1)].forEach((index) => { if (photos[index].src) new Image().src = photos[index].src; });
  }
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
const frame = $('#frame');
frame.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.nav-button') || drag.animating || getPhotos().length < 2) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  drag.active = true;
  drag.pointerId = event.pointerId;
  drag.startX = event.clientX;
  drag.currentX = event.clientX;
  drag.startedAt = performance.now();
  drag.direction = 0;
  frame.setPointerCapture(event.pointerId);
  frame.classList.add('is-dragging');
  $('#photo').classList.remove('is-animating');
});
frame.addEventListener('pointermove', (event) => {
  if (!drag.active || event.pointerId !== drag.pointerId) return;
  const distance = event.clientX - drag.startX;
  if (Math.abs(distance) < 3) return;
  const direction = distance < 0 ? 1 : -1;
  if (drag.direction !== direction) {
    drag.direction = direction;
    preparePreview(direction, frame.clientWidth);
  }
  drag.currentX = event.clientX;
  positionSlides(distance, direction);
});
function finishDrag(event, cancelled = false) {
  if (!drag.active || event.pointerId !== drag.pointerId) return;
  drag.currentX = event.clientX;
  const distance = drag.currentX - drag.startX;
  const elapsed = Math.max(performance.now() - drag.startedAt, 1);
  const velocity = distance / elapsed;
  const direction = drag.direction || (distance < 0 ? 1 : -1);
  const shouldMove = !cancelled && drag.direction && (Math.abs(distance) > Math.min(120, frame.clientWidth * .18) || Math.abs(velocity) > .55);
  drag.active = false;
  drag.animating = true;
  if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
  if (shouldMove) {
    animateSlides(-direction * frame.clientWidth, 0, () => {
      state.index = wrappedIndex(state.index + direction);
      resetSlides();
      renderPhoto();
    });
  } else if (drag.direction) {
    animateSlides(0, direction * frame.clientWidth, resetSlides);
  } else {
    resetSlides();
  }
}
frame.addEventListener('pointerup', (event) => finishDrag(event));
frame.addEventListener('pointercancel', (event) => finishDrag(event, true));
$('#year').textContent = new Date().getFullYear();
render();
loadAlbums();
