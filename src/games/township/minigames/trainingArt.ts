/** Scale the illustration to the foreground while keeping gate numbers readable on a phone. */
export function drawTrainingGate(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number,
  depth: number, label: string, gain: boolean, selected: boolean,
): void {
  const height = 26 + 12 * depth;
  const top = y - height / 2;
  const foot = y + 10 + depth * 17;
  const hem = gain ? '#78e1cc' : '#ffc2a0';
  if (selected) {
    ctx.fillStyle = gain ? '#1fae9d39' : '#cb63413d';
    ctx.fillRect(x, top, width, foot - top);
    ctx.fillStyle = hem;
    ctx.fillRect(x, foot - 2, width, 3);
  }
  ctx.fillStyle = '#533c2a';
  ctx.fillRect(x, top - 4, width, 6);
  for (let side = 0; side < 2; side++) {
    const post = x + side * (width - 7);
    ctx.fillStyle = '#48382a';
    ctx.fillRect(post, top - 6, 7, foot - top + 8);
    ctx.fillStyle = '#bc8c54';
    ctx.fillRect(post + 1, top - 5, 3, foot - top + 6);
    ctx.fillStyle = '#ead3a1';
    ctx.fillRect(post - 1, top + 1, 9, 3);
  }
  const left = x + 7, right = x + width - 7;
  ctx.beginPath();
  ctx.moveTo(left, top); ctx.lineTo(right, top);
  ctx.lineTo(right - 2, top + height - 4);
  ctx.lineTo((left + right) / 2, top + height + 1);
  ctx.lineTo(left + 2, top + height - 4); ctx.closePath();
  ctx.fillStyle = gain ? '#115958' : '#83392f';
  ctx.fill(); ctx.strokeStyle = hem; ctx.lineWidth = selected ? 2.8 : 1.6; ctx.stroke();
  // Woven side stripes keep the number on a quiet field.
  ctx.fillStyle = gain ? '#73ceb6' : '#f5ae87';
  ctx.fillRect(left + 4, top + 4, 3, height - 12);
  ctx.fillRect(right - 7, top + 4, 3, height - 12);
  ctx.font = `900 ${Math.round(20 + 10 * depth)}px system-ui, sans-serif`;
  ctx.fillStyle = '#fff9df'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width / 2, y, width - 28);
}

export function paintTrainingTrail(image: HTMLImageElement, width: number, height: number) {
  const layer = document.createElement('canvas');
  layer.width = width; layer.height = height;
  const ctx = layer.getContext('2d')!;
  ctx.filter = 'saturate(.67)';
  ctx.drawImage(image, 0, 0, width, height);
  ctx.filter = 'none';
  // The valley and rock faces remain visible. Light on the trail softens the ground
  // detail where the ranks move, following the vanishing point in the painting.
  ctx.scale(width, height);
  const sand = ctx.createLinearGradient(0, .1, 0, 1);
  sand.addColorStop(0, '#f4e3ba38'); sand.addColorStop(.42, '#efdfb7aa');
  sand.addColorStop(1, '#e8d8acdc');
  ctx.fillStyle = sand;
  ctx.filter = 'blur(6px)';
  ctx.beginPath(); ctx.moveTo(.48, .10); ctx.lineTo(.54, .10);
  ctx.bezierCurveTo(.59, .22, .83, .51, 1.10, .72);
  ctx.lineTo(1.13, 1.05); ctx.lineTo(-.13, 1.05); ctx.lineTo(-.13, .77);
  ctx.bezierCurveTo(.10, .59, .43, .22, .48, .10); ctx.fill();
  return layer;
}

export interface TrainingCrossing {
  before: number;
  after: number;
  remaining: number;
}

const TAU = Math.PI * 2;
const MAX_INDIVIDUALS = 1200;
type Rank = { first: number; capacity: number; gap: number; depth: number; height: number };
const ranks: Rank[] = [];
// Fixed places, filled from the middle out. Crossing a threshold never shrinks
// or rearranges the soldiers already on screen.
for (let first = 0, depth = 0, row = 0; first < MAX_INDIVIDUALS; row++) {
  const capacity = 2 * row + 2;
  const perspective = 1 + .16 * row;
  ranks.push({ first, capacity, gap: Math.min(32 / Math.sqrt(perspective), 238 / (capacity - 1)),
    depth, height: 66 / Math.pow(perspective, 1.15) });
  first += capacity;
  depth += 25 / Math.pow(perspective, 1.4);
}

type Uniform = 'regular' | 'recruit' | 'loss';
const uniforms = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();
function uniform(sprite: HTMLImageElement, guarding: boolean, style: Uniform, distant = false) {
  let variants = uniforms.get(sprite);
  if (!variants) { variants = new Map(); uniforms.set(sprite, variants); }
  const key = style + guarding + distant;
  const existing = variants.get(key);
  if (existing) return existing;
  const stamp = document.createElement('canvas');
  stamp.height = 84;
  stamp.width = Math.max(24, Math.ceil(80 * sprite.naturalWidth / sprite.naturalHeight) + 4);
  const g = stamp.getContext('2d')!;
  if (distant) {
    // At thumbnail scale, separated heads and solid tunics read better than fur texture.
    const cx = stamp.width / 2;
    g.fillStyle = '#584535';
    g.fillRect(cx - 10, 48, 7, 26); g.fillRect(cx + 2, 48, 7, 26);
    g.fillStyle = style === 'regular' ? '#156f70' : style === 'recruit' ? '#e9a233' : '#ae5740';
    g.beginPath(); g.roundRect(cx - 13, 24, 26, 34, 6); g.fill();
    g.fillStyle = '#f2ce91'; g.beginPath(); g.arc(cx, 17, 9.5, 0, TAU); g.fill();
    g.fillStyle = '#4d3e2f'; g.beginPath(); g.arc(cx, 15, 10, Math.PI, TAU); g.fill();
    variants.set(key, stamp);
    return stamp;
  }
  g.drawImage(sprite, 2, 0, stamp.width - 4, 80);
  const x = stamp.width * (guarding ? .29 : .45);
  const y = 41;
  // A broad dyed-hide shield gives each hunter one readable patch of team colour.
  g.beginPath(); g.moveTo(x, y - 11); g.quadraticCurveTo(x + 13, y - 10, x + 12, y);
  g.quadraticCurveTo(x + 10, y + 11, x, y + 17);
  g.quadraticCurveTo(x - 11, y + 10, x - 12, y);
  g.quadraticCurveTo(x - 13, y - 10, x, y - 11);
  g.fillStyle = style === 'recruit' ? '#ef9d26' : style === 'loss' ? '#b45640' : '#127e80';
  g.fill(); g.strokeStyle = '#283b34'; g.lineWidth = 2.4; g.stroke();
  g.beginPath(); g.moveTo(x - 7, y - 2); g.lineTo(x, y + 4); g.lineTo(x + 7, y - 2);
  g.strokeStyle = style === 'regular' ? '#a4f5dc' : '#fff0b7'; g.lineWidth = 3.6; g.stroke();
  variants.set(key, stamp);
  return stamp;
}

export function drawTrainingSquad(
  ctx: CanvasRenderingContext2D, sprite: HTMLImageElement, x: number, ground: number,
  count: number, time: number, guarding: boolean, crossing: TrainingCrossing | null,
): void {
  if (count < 1) return;
  const width = ctx.canvas.width;
  const stride = guarding ? .92 : 1.2;
  const moving = !!crossing && crossing.remaining > 0;
  const gain = crossing ? crossing.after - crossing.before : 0;
  const elapsed = moving ? 1 - crossing.remaining / 1.5 : 1;
  const departing = moving && gain < 0;
  const total = Math.min(MAX_INDIVIDUALS, departing ? Math.max(count, crossing.before) : count);
  const last = ranks.findIndex(rank => rank.first + rank.capacity >= total);
  const lastRank = ranks[last];
  const base = ground - 12;
  const regular = sprite.naturalWidth && sprite.naturalHeight ? uniform(sprite, guarding, 'regular') : null;
  const highlight = regular && moving ? uniform(sprite, guarding, departing ? 'loss' : 'recruit') : regular;
  const distant = regular && uniform(sprite, guarding, 'regular', true);
  const distantHighlight = distant && moving ? uniform(sprite, guarding, departing ? 'loss' : 'recruit', true) : distant;
  const ratio = regular ? regular.width / regular.height : .55;
  const leftLimit = Math.max(0, x - 17), rightLimit = Math.max(0, width - x - 17);
  const halfSpan = ((lastRank.capacity - 1) / 2 + (last % 2) * .32) * lastRank.gap * (guarding ? 1.08 : 1);
  const leftScale = Math.min(1, leftLimit / halfSpan), rightScale = Math.min(1, rightLimit / halfSpan);
  ctx.save();
  // Draw far to near so the large foreground figures keep their silhouettes.
  for (let r = last; r >= 0; r--) {
    const rank = ranks[r];
    const slots = Math.min(rank.capacity, total - rank.first);
    for (let j = 0; j < slots; j++) {
      const index = rank.first + j;
      const side = j % 2 ? 1 : -1;
      const offset = side * (Math.floor(j / 2) + .5 + (r % 2) * .32) * rank.gap * (guarding ? 1.08 : 1);
      const target = x + offset * (side < 0 ? leftScale : rightScale);
      const foot = base - rank.depth - (j % 4 < 2 ? 0 : 2);
      const joining = moving && gain > 0 && index >= crossing.before && index < crossing.after;
      const leaving = departing && index >= count && index < crossing.before;
      let travel = 0;
      if (joining || leaving) {
        const first = joining ? crossing.before : count;
        const stagger = ((index - first) % 7) * .045;
        const phase = Math.max(0, Math.min(1, (elapsed - stagger) / .64));
        if ((joining && !phase) || (leaving && phase >= 1)) continue;
        travel = joining ? (1 - phase) ** 2 : phase ** 2;
        ctx.globalAlpha = joining ? Math.min(1, phase * 7) : 1 - phase;
      }
      const wing = Math.max(12, Math.min(width - 12, target + side * (56 + 8 * (j % 3))));
      const march = Math.sin(time * 10 + index * 2.4);
      const size = rank.height * (1 - .15 * travel);
      const sx = target + (wing - target) * travel + march * stride * size / 60;
      const sy = foot - (36 + (j % 3) * 7) * travel - Math.abs(march) * size / 29;
      // Use cached stamps even for distant ranks. A small shadow grounds the nearest feet.
      if (r < 4) {
        ctx.fillStyle = '#504b3a4d'; ctx.beginPath();
        ctx.ellipse(sx, sy - 1, size * .20, size * .055, 0, 0, TAU); ctx.fill();
      }
      const marked = (joining && elapsed < .88) || leaving;
      const stamp = r >= 10 ? (marked ? distantHighlight : distant) : (marked ? highlight : regular);
      if (stamp) ctx.drawImage(stamp, sx - size * ratio / 2, sy - size, size * ratio, size);
      ctx.globalAlpha = 1;
    }
  }
  // Beyond the individual draw budget a standard carries the remaining soldiers.
  // An incoming reserve company marches in with its own strength before merging.
  if (count > MAX_INDIVIDUALS && distant) {
    const reserve = count - MAX_INDIVIDUALS;
    const recruits = moving && gain > 0 ? Math.min(reserve, gain) : 0;
    const merging = recruits > 0 && elapsed < .9;
    const companies = merging ? [reserve - recruits, recruits] : [reserve];
    const flank = x < width / 2 ? 1 : -1;
    companies.forEach((strength, i) => {
      if (!strength) return;
      const approach = i ? Math.max(0, 1 - elapsed / .9) : 0;
      const cx = x + flank * (62 + 63 * approach);
      const foot = base - lastRank.depth - (i ? 12 : 0) - 25 * approach;
      for (let k = -1; k <= 1; k++) {
        const tile = i && distantHighlight ? distantHighlight : distant;
        ctx.drawImage(tile, cx + 9 * k - 6, foot - 14 + Math.sin(time * 10 + k), 12, 16);
      }
      ctx.font = 'bold 13px system-ui, sans-serif';
      const text = '+' + strength;
      const w = Math.ceil(ctx.measureText(text).width) + 10;
      ctx.fillStyle = '#60462a'; ctx.fillRect(cx - 1, foot - 31, 2, 20);
      ctx.fillStyle = i ? '#ffe095' : '#ccead7'; ctx.fillRect(cx - w / 2, foot - 40, w, 17);
      ctx.fillStyle = '#25392e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, cx, foot - 31);
    });
  }
  ctx.restore();

  const label = String(count);
  const badgeWidth = Math.max(37, label.length * 15 + 13);
  const badgeY = base - lastRank.depth - lastRank.height - 4;
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillStyle = '#123d3a'; ctx.strokeStyle = '#b7e5cd'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - badgeWidth / 2, badgeY - 23, badgeWidth, 25, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff9df'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, badgeY - 10);
  if (moving) {
    const delta = gain > 0 ? `+${gain}` : String(gain);
    ctx.save(); ctx.font = '800 18px system-ui, sans-serif';
    const pill = Math.ceil(ctx.measureText(delta).width) + 12;
    const right = x + badgeWidth / 2 + 4;
    const left = right + pill <= width - 4 ? right : x - badgeWidth / 2 - pill - 4;
    ctx.globalAlpha = Math.min(1, crossing.remaining * 3);
    ctx.fillStyle = gain >= 0 ? '#ffe4a0' : '#ffd7be';
    ctx.strokeStyle = gain >= 0 ? '#845910' : '#7b3628';
    ctx.beginPath(); ctx.roundRect(left, badgeY - 22, pill, 23, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#302b21'; ctx.fillText(delta, left + pill / 2, badgeY - 10);
    ctx.restore();
  }
}
