import { PhotoEditState } from '../types';

export function renderPhotoToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  state: PhotoEditState,
  maxDimension = 1600
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rot = ((state.rotate % 360) + 360) % 360;
  const swapped = rot === 90 || rot === 270;

  let srcW = img.naturalWidth || img.width;
  let srcH = img.naturalHeight || img.height;

  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH, 1));
  srcW = Math.round(srcW * scale);
  srcH = Math.round(srcH * scale);

  const outW = swapped ? srcH : srcW;
  const outH = swapped ? srcW : srcH;

  canvas.width = outW;
  canvas.height = outH;

  ctx.save();
  ctx.clearRect(0, 0, outW, outH);

  // Build CSS filter chain
  const filters: string[] = [
    `brightness(${state.brightness}%)`,
    `contrast(${state.contrast}%)`,
    `saturate(${state.saturation}%)`,
    `sepia(${state.sepia}%)`,
    `grayscale(${state.grayscale}%)`,
    `hue-rotate(${state.hueRotate}deg)`,
  ];
  if (state.blur > 0) {
    filters.push(`blur(${state.blur}px)`);
  }
  ctx.filter = filters.join(' ');

  // Apply transforms around center
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);

  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  // Warmth / Cool tint overlay
  if (state.warmth !== 0) {
    ctx.save();
    const alpha = Math.min(0.35, Math.abs(state.warmth) / 140);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle =
      state.warmth > 0
        ? `rgba(255, 168, 76, ${alpha})`
        : `rgba(74, 152, 255, ${alpha})`;
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();
  }

  // Vignette overlay
  if (state.vignette > 0) {
    ctx.save();
    const radius = Math.hypot(outW, outH) / 2;
    const grad = ctx.createRadialGradient(
      outW / 2,
      outH / 2,
      radius * 0.32,
      outW / 2,
      outH / 2,
      radius
    );
    const strength = Math.min(0.85, (state.vignette / 100) * 0.78);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${strength})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);
    ctx.restore();
  }

  // Text overlay caption
  const caption = state.overlayText.trim();
  if (caption) {
    ctx.save();
    const fontSize = Math.max(22, Math.round(Math.min(outW, outH) * 0.068));
    ctx.font = `700 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let y = outH - Math.max(fontSize * 1.15, outH * 0.09);
    if (state.overlayPosition === 'top') {
      y = Math.max(fontSize * 1.15, outH * 0.09);
    } else if (state.overlayPosition === 'center') {
      y = outH / 2;
    }

    // Subtle dark scrim behind text for WCAG legibility on any photo
    const metrics = ctx.measureText(caption);
    const padX = fontSize * 0.55;
    const padY = fontSize * 0.34;
    const boxW = Math.min(outW - 24, metrics.width + padX * 2);
    const boxH = fontSize + padY * 2;
    const boxX = (outW - boxW) / 2;
    const boxY = y - boxH / 2;

    ctx.fillStyle = 'rgba(11, 14, 23, 0.52)';
    const r = Math.min(14, boxH / 3);
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, r);
    ctx.fill();

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = state.overlayColor || '#FFFFFF';
    ctx.fillText(caption, outW / 2, y, outW - 48);
    ctx.restore();
  }
}

export function createImageDataUrl(img: HTMLImageElement, state: PhotoEditState, maxDimension = 1200): string {
  const canvas = document.createElement('canvas');
  renderPhotoToCanvas(canvas, img, state, maxDimension);
  return canvas.toDataURL('image/png');
}

export function createCompactJpegBase64(img: HTMLImageElement, maxDimension = 512): string {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height, 1));
  canvas.width = Math.round((img.naturalWidth || img.width) * scale);
  canvas.height = Math.round((img.naturalHeight || img.height) * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  return dataUrl.split(',')[1] || '';
}
