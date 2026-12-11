// A soft displacement around a joint in the painted silhouette, in fractions of the bitmap.
// [centre X, centre Y, radius X, radius Y, horizontal travel, vertical travel].
type Joint = readonly [number, number, number, number, number, number];

const WALK: Joint[] = [
  [.24, .81, .31, .29, -.105, -.045],
  [.76, .83, .34, .27, .11, .045],
  [.52, .40, .49, .43, .037, -.018],
];

type PoseCache = {
  source: ImageData;
  displacement: Float32Array;
  frames: Map<number, HTMLCanvasElement>;
};

function prepare(img: HTMLImageElement, joints: readonly Joint[]): PoseCache {
  const scale = Math.min(1, 144 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  ctx.drawImage(img, 0, 0, width, height);
  const displacement = new Float32Array(width * height * 2);
  for (const [cx, cy, rx, ry, dx, dy] of joints) {
    for (let y = Math.max(0, Math.floor((cy - ry) * height)); y < Math.min(height, (cy + ry) * height); y++) {
      for (let x = Math.max(0, Math.floor((cx - rx) * width)); x < Math.min(width, (cx + rx) * width); x++) {
        const d = ((x / width - cx) / rx) ** 2 + ((y / height - cy) / ry) ** 2;
        if (d >= 1) continue;
        const weight = (1 - d) ** 2;
        const i = 2 * (y * width + x);
        displacement[i] += dx * width * weight;
        displacement[i + 1] += dy * height * weight;
      }
    }
  }
  return {source: ctx.getImageData(0, 0, width, height), displacement, frames: new Map([[0, canvas]])};
}

// Bake each walking pose once.
const poses = new WeakMap<HTMLImageElement, PoseCache>();
type PaintedSprite = HTMLImageElement | HTMLCanvasElement;
const hitMasks = new WeakMap<PaintedSprite, Map<string, HTMLCanvasElement>>();

// Reuse the exact painted pose as an alpha mask, so a hit can light only the
// struck silhouette instead of drawing a generic flash over nearby raiders.
export function hitMask(source: PaintedSprite, tint: string): HTMLCanvasElement {
  let tinted = hitMasks.get(source);
  if (!tinted) {
    tinted = new Map();
    hitMasks.set(source, tinted);
  }
  const known = tinted.get(tint);
  if (known) return known;
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, width, height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);
  tinted.set(tint, canvas);
  return canvas;
}

export function paintedPose(img: HTMLImageElement, motion: number): HTMLCanvasElement {
  const frame = Math.round(Math.max(-1, Math.min(1, motion)) * 4);
  let cache = poses.get(img);
  if (!cache) {
    cache = prepare(img, WALK);
    poses.set(img, cache);
  }
  const known = cache.frames.get(frame);
  if (known) return known;
  const {source, displacement} = cache;
  const {width, height, data} = source;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const result = ctx.createImageData(width, height);
  result.data.set(data);
  const amount = frame / 4;
  for (let pixel = 0; pixel < width * height; pixel++) {
    const dx = displacement[pixel * 2], dy = displacement[pixel * 2 + 1];
    if (dx === 0 && dy === 0) continue;
    const sx = Math.min(width - 1, Math.max(0, pixel % width - dx * amount));
    const sy = Math.min(height - 1, Math.max(0, Math.floor(pixel / width) - dy * amount));
    const x = Math.floor(sx), y = Math.floor(sy);
    const tx = sx - x, ty = sy - y;
    const a = 4 * (y * width + x), b = x + 1 < width ? a + 4 : a;
    const c = y + 1 < height ? a + width * 4 : a, d = c + b - a;
    for (let k = 0; k < 4; k++) {
      result.data[pixel * 4 + k] = (1 - ty) * ((1 - tx) * data[a + k] + tx * data[b + k])
        + ty * ((1 - tx) * data[c + k] + tx * data[d + k]);
    }
  }
  ctx.putImageData(result, 0, 0);
  cache.frames.set(frame, canvas);
  return canvas;
}
