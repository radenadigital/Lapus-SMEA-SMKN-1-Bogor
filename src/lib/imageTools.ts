const MAX_DATA_URL_LENGTH = 84000;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function encodeCompact(canvas: HTMLCanvasElement): string {
  const attempts = [0.74, 0.62, 0.5, 0.4, 0.32];
  for (const quality of attempts) {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp') && webp.length <= MAX_DATA_URL_LENGTH) {
      return webp;
    }
    const jpeg = canvas.toDataURL('image/jpeg', quality);
    if (jpeg.length <= MAX_DATA_URL_LENGTH) {
      return jpeg;
    }
  }
  // Last-resort downscale
  const small = document.createElement('canvas');
  small.width = Math.round(canvas.width * 0.72);
  small.height = Math.round(canvas.height * 0.72);
  const sCtx = small.getContext('2d');
  if (sCtx) {
    sCtx.drawImage(canvas, 0, 0, small.width, small.height);
  }
  const fallback = small.toDataURL('image/jpeg', 0.45);
  if (fallback.length > 89000) {
    throw new Error('Ukuran gambar masih terlalu besar. Pilih foto yang lebih ringan.');
  }
  return fallback;
}

export async function compressSingleImage(file: File): Promise<string> {
  const img = await loadImage(file);
  const maxW = 560;
  const maxH = 420;
  let width = img.naturalWidth;
  let height = img.naturalHeight;

  if (width > maxW || height > maxH) {
    const ratio = Math.min(maxW / width, maxH / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');
  ctx.fillStyle = '#F7F8F7';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return encodeCompact(canvas);
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export async function buildCollageImage(files: File[]): Promise<string> {
  if (files.length < 2 || files.length > 4) {
    throw new Error('Pilih 2 sampai 4 foto untuk membuat kolase.');
  }
  const images = await Promise.all(files.map(loadImage));
  const width = 600;
  const height = 450;
  const gap = 6;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung pembuat kolase.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  if (images.length === 2) {
    const halfW = (width - gap) / 2;
    drawCover(ctx, images[0], 0, 0, halfW, height);
    drawCover(ctx, images[1], halfW + gap, 0, halfW, height);
  } else if (images.length === 3) {
    const leftW = Math.round(width * 0.56);
    const rightX = leftW + gap;
    const rightW = width - rightX;
    const rightH = (height - gap) / 2;
    drawCover(ctx, images[0], 0, 0, leftW, height);
    drawCover(ctx, images[1], rightX, 0, rightW, rightH);
    drawCover(ctx, images[2], rightX, rightH + gap, rightW, rightH);
  } else {
    const cellW = (width - gap) / 2;
    const cellH = (height - gap) / 2;
    drawCover(ctx, images[0], 0, 0, cellW, cellH);
    drawCover(ctx, images[1], cellW + gap, 0, cellW, cellH);
    drawCover(ctx, images[2], 0, cellH + gap, cellW, cellH);
    drawCover(ctx, images[3], cellW + gap, cellH + gap, cellW, cellH);
  }

  return encodeCompact(canvas);
}

const MAX_AVATAR_DATA_URL_LENGTH = 24000;

export async function compressProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 6 MB.');
  }
  const img = await loadImage(file);
  const size = 200;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');

  ctx.fillStyle = '#EEF5F1';
  ctx.fillRect(0, 0, size, size);
  drawCover(ctx, img, 0, 0, size, size);

  const attempts = [0.76, 0.64, 0.52, 0.4, 0.3];
  for (const quality of attempts) {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp') && webp.length <= MAX_AVATAR_DATA_URL_LENGTH) {
      return webp;
    }
    const jpeg = canvas.toDataURL('image/jpeg', quality);
    if (jpeg.length <= MAX_AVATAR_DATA_URL_LENGTH) {
      return jpeg;
    }
  }

  const small = document.createElement('canvas');
  small.width = 140;
  small.height = 140;
  const sCtx = small.getContext('2d');
  if (sCtx) {
    sCtx.drawImage(canvas, 0, 0, 140, 140);
  }
  const fallback = small.toDataURL('image/jpeg', 0.45);
  if (fallback.length > MAX_AVATAR_DATA_URL_LENGTH) {
    throw new Error('Foto profil masih terlalu besar. Pilih gambar lain.');
  }
  return fallback;
}

export async function compressStatusImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 8 MB.');
  }
  const img = await loadImage(file);
  const maxW = 720;
  const maxH = 960;
  let width = img.naturalWidth;
  let height = img.naturalHeight;

  if (width > maxW || height > maxH) {
    const ratio = Math.min(maxW / width, maxH / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');
  ctx.fillStyle = '#07150F';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return encodeCompact(canvas);
}
