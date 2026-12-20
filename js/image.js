// Photo handling: decode, resize, re-encode on-device. Re-encoding through a
// canvas also strips EXIF metadata such as GPS location.

const MAX_PHOTO = 1400, MAX_THUMB = 560;

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be opened as a picture.')); };
    img.src = url;
  });
}

function toBlob(canvas, q) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('The photo could not be prepared.')), 'image/jpeg', q);
  });
}

function draw(src, sw, sh, max) {
  const s = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

async function encode(src, w, h) {
  const big = draw(src, w, h, MAX_PHOTO);
  const photo = await toBlob(big, 0.84);
  const small = draw(big, big.width, big.height, MAX_THUMB);
  const thumb = await toBlob(small, 0.8);
  return { photo, thumb, w: big.width, h: big.height };
}

export async function fromFile(file) {
  if (!file || (file.type && !file.type.startsWith('image/'))) throw new Error('Please choose a picture.');
  const { img, url } = await loadImage(file);
  try { return await encode(img, img.naturalWidth, img.naturalHeight); }
  finally { URL.revokeObjectURL(url); }
}

export async function fromVideo(video) {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) throw new Error('The camera is not ready yet.');
  return encode(video, w, h);
}
