/** Scale the illustration to the foreground while keeping gate numbers readable on a phone. */
export function drawTrainingGate(
  ctx: CanvasRenderingContext2D, x: number, groundY: number, width: number,
  depth: number, label: string, gain: boolean, selected: boolean,
  foreground: Array<() => void>, projected?: number, locked = false,
): void {
  // Taller foreground poles keep both choices above the marching ranks.
  const y = projected === undefined ? groundY : Math.min(groundY, ctx.canvas.height * 0.6);
  const height = 26 + 12 * depth;
  const top = y - height / 2;
  const foot = groundY + 10 + depth * 17;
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
  if (projected === undefined) paintBanner();
  else foreground.push(paintBanner);

  function paintBanner() {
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

    if (projected === undefined) return;
    if (locked) {
      const markX = left + 14;
      ctx.strokeStyle = '#fff3cb';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(markX + 5, y - 2, 4, Math.PI, 0);
      ctx.lineTo(markX + 9, y + 1);
      ctx.stroke();
      ctx.fillStyle = '#fff3cb';
      ctx.fillRect(markX, y, 10, 8);
    }
    const total = '→ ' + projected;
    ctx.font = '800 20px system-ui, sans-serif';
    const tagWidth = Math.min(width - 8, Math.max(54, ctx.measureText(total).width + 16));
    const tagTop = top + height - 1;
    ctx.beginPath();
    ctx.roundRect(x + (width - tagWidth) / 2, tagTop, tagWidth, 24, 5);
    ctx.fillStyle = projected === 0 ? '#602a24' : '#263b32';
    ctx.fill();
    ctx.strokeStyle = hem;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff6db';
    ctx.fillText(total, x + width / 2, tagTop + 12, tagWidth - 6);
  }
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

export interface TrainingFormationChange {
  before: number;
  after: number;
  remaining: number;
  /** A real melee loss; rendered as fallen figures instead of a lane retreat. */
  impact?: boolean;
}

export interface TrainingCounterattack {
  targetX: number;
  targetY: number;
  /** 0 → leave the rank, 0.5 → spear contact, 1 → return. */
  progress: number;
  hit: boolean;
}

const TAU = Math.PI * 2;
// Past this point distant figures overlap into one unreadable mass. Keep the
// exact strength in the badge and reserve company while bounding per-frame
// canvas work on phones.
const MAX_INDIVIDUALS = 100;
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
  if (style === 'loss') {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(190, 62, 33, .42)';
    g.fillRect(0, 0, stamp.width, stamp.height);
    g.globalCompositeOperation = 'source-over';
  }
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
  if (style === 'loss') {
    g.beginPath(); g.moveTo(x - 6, y - 5); g.lineTo(x + 6, y + 7);
    g.moveTo(x + 6, y - 5); g.lineTo(x - 6, y + 7);
    g.strokeStyle = '#fff1da'; g.lineWidth = 3.5; g.stroke();
  }
  variants.set(key, stamp);
  return stamp;
}

export function drawTrainingSquad(
  ctx: CanvasRenderingContext2D, sprite: HTMLImageElement, x: number, ground: number,
  count: number, time: number, guarding: boolean, change: TrainingFormationChange | null, shieldFlash: number, inMelee = false,
  counterattack: TrainingCounterattack | null = null,
): void {
  const width = ctx.canvas.width;
  const stride = guarding ? .92 : 1.2;
  const moving = !!change && change.remaining > 0;
  const gain = change ? change.after - change.before : 0;
  const elapsed = moving ? 1 - change.remaining / 1.5 : 1;
  const departing = moving && gain < 0;
  const impactLoss = departing && change?.impact ? Math.min(5, -gain) : 0;
  const attackerCount = counterattack && count > 0 ? Math.min(2, count) : 0;
  const lostFigures = departing && !change?.impact
    ? Math.min(MAX_INDIVIDUALS, change.before) - Math.min(MAX_INDIVIDUALS, change.after)
    : 0;
  // `count` is already the number of survivors. Attackers are living members
  // temporarily taken from the ranks; fallen figures occupy separate slots.
  const rankBudget = Math.max(0, MAX_INDIVIDUALS - impactLoss - attackerCount);
  const formationLiving = Math.max(0, count - attackerCount);
  const total = Math.min(rankBudget, formationLiving + lostFigures);
  if (!total && !impactLoss && !attackerCount) return;
  const last = ranks.findIndex(rank => rank.first + rank.capacity >= Math.max(1, total));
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
  const retreating: { stamp: HTMLCanvasElement; x: number; y: number; size: number; alpha: number }[] = [];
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
      const joining = moving && gain > 0 && index >= change.before && index < change.after;
      const leaving = departing && index >= count;
      let travel = 0;
      if (joining || leaving) {
        const first = joining ? change.before : count;
        const stagger = ((index - first) % 7) * .045;
        const phase = Math.max(0, Math.min(1, (elapsed - stagger) / .64));
        if ((joining && !phase) || (leaving && phase >= 1)) continue;
        travel = joining ? (1 - phase) ** 2 : 1 - (1 - phase) ** 2;
        ctx.globalAlpha = joining ? Math.min(1, phase * 7) : Math.min(1, (1 - phase) * 2.8);
      }
      let wing = target + side * (56 + 8 * (j % 3));
      if (leaving) {
        // At a rail, retreat into the open lane so the edge cannot hide the loss.
        const exitSide = x < halfSpan + 64 ? 1 : width - x < halfSpan + 64 ? -1 : side;
        wing = x + exitSide * (halfSpan + 26 + 16 * (j % 4));
      }
      wing = Math.max(12, Math.min(width - 12, wing));
      const march = Math.sin(time * 10 + index * 2.4);
      const size = rank.height * (1 - .15 * travel);
      const sx = target + (wing - target) * travel + march * stride * size / 60;
      const retreat = Math.min(ground + size * .2 - foot, 42);
      const verticalTravel = leaving ? retreat : -(36 + (j % 3) * 7);
      const sy = foot + verticalTravel * travel - Math.abs(march) * size / 29;
      // Use cached stamps even for distant ranks. A small shadow grounds the nearest feet.
      if (r < 4) {
        ctx.fillStyle = '#504b3a4d'; ctx.beginPath();
        ctx.ellipse(sx, sy - 1, size * .20, size * .055, 0, 0, TAU); ctx.fill();
      }
      const marked = (joining && elapsed < .88) || leaving;
      const stamp = r >= 10 ? (marked ? distantHighlight : distant) : (marked ? highlight : regular);
      if (stamp && leaving) {
        retreating.push({ stamp, x: sx, y: sy, size, alpha: ctx.globalAlpha });
      } else if (stamp) {
        ctx.drawImage(stamp, sx - size * ratio / 2, sy - size, size * ratio, size);
      }
      ctx.globalAlpha = 1;
    }
  }
  // March the retreating soldiers across the surviving formation and out of its ranks.
  for (const figure of retreating) {
    ctx.globalAlpha = figure.alpha;
    ctx.drawImage(figure.stamp, figure.x - figure.size * ratio / 2, figure.y - figure.size, figure.size * ratio, figure.size);
  }
  ctx.globalAlpha = 1;
  // A commander impact must remain legible even when the exact squad is far
  // above the individual render budget. Draw up to five truthful casualties
  // over the surviving ranks; shield blocks and dodges never set `impact`.
  if (impactLoss && regular) {
    const fallen = uniform(sprite, guarding, 'loss');
    const fall = Math.min(1, elapsed / .68);
    const fade = elapsed > .82 ? Math.max(0, (1 - elapsed) / .18) : 1;
    const size = 58;
    const stampRatio = fallen.width / fallen.height;
    for (let i = 0; i < impactLoss; i++) {
      const side = i % 2 ? 1 : -1;
      const lane = Math.floor(i / 2);
      const startX = x + side * (13 + lane * 25);
      const px = startX + side * (20 + lane * 5) * fall;
      const py = base - 34 + (i % 3) * 5 + 24 * fall;
      const angle = side * (.12 + 1.28 * fall);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.drawImage(fallen, -size * stampRatio / 2, -size / 2, size * stampRatio, size);
      ctx.restore();
    }
  }
  if (counterattack && attackerCount && regular) {
    const phase = Math.max(0, Math.min(1, counterattack.progress));
    // Rush, brace at the commander for a readable spear hit, then return.
    // Holding contact also prevents the soldiers from visually snapping home
    // on the same frame as the commander's HP feedback.
    const rush = phase < .34
      ? phase / .34
      : phase < .72 ? 1 : Math.max(0, 1 - (phase - .72) / .28);
    const contact = phase >= .3 && phase <= .75 ? 1 : 0;
    const bodySize = 68;
    const bodyRatio = regular.width / regular.height;
    for (let i = 0; i < attackerCount; i++) {
      const side = i ? 1 : -1;
      const startX = x + side * 17;
      const startY = base - 34 - i * 4;
      const targetX = counterattack.targetX + side * 18;
      const targetY = counterattack.targetY + 27;
      const px = startX + (targetX - startX) * rush * .82;
      const py = startY + (targetY - startY) * rush * .82;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((targetX - startX) * .0014 * rush);
      ctx.drawImage(regular, -bodySize * bodyRatio / 2, -bodySize, bodySize * bodyRatio, bodySize);
      const spearTipX = (targetX - px) * .86;
      const spearTipY = (targetY - py) * .86 - bodySize * .42;
      ctx.strokeStyle = '#573a20';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 4, -bodySize * .52);
      ctx.lineTo(spearTipX, spearTipY);
      ctx.stroke();
      ctx.fillStyle = '#fff0bd';
      ctx.beginPath();
      ctx.moveTo(spearTipX, spearTipY - 7);
      ctx.lineTo(spearTipX - 4, spearTipY + 2);
      ctx.lineTo(spearTipX + 4, spearTipY + 2);
      ctx.fill();
      ctx.restore();
    }
    if (counterattack.hit && contact > 0) {
      ctx.save();
      ctx.translate(counterattack.targetX, counterattack.targetY + 10);
      ctx.globalAlpha = contact;
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const angle = i * TAU / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
        ctx.lineTo(Math.cos(angle) * 23, Math.sin(angle) * 23);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Beyond the individual draw budget a standard carries the remaining soldiers.
  // An incoming reserve company marches in with its own strength before merging.
  const liveSlots = Math.max(0, MAX_INDIVIDUALS - impactLoss);
  const reserve = Math.max(0, count - liveSlots);
  const lostReserve = departing && !change?.impact
    ? Math.max(0, change.before - MAX_INDIVIDUALS) - Math.max(0, change.after - MAX_INDIVIDUALS)
    : 0;
  if ((reserve || lostReserve) && distant) {
    const recruits = moving && gain > 0 ? Math.min(reserve, gain) : 0;
    const merging = recruits > 0 && elapsed < .9;
    const companies = merging ? [reserve - recruits, recruits] : [reserve, elapsed < .9 ? lostReserve : 0];
    const flank = x < width / 2 ? 1 : -1;
    companies.forEach((strength, i) => {
      if (!strength) return;
      const approach = i ? (departing ? elapsed / .9 : Math.max(0, 1 - elapsed / .9)) : 0;
      const cx = x + flank * (62 + 63 * approach);
      const foot = base - lastRank.depth - (i ? 12 : 0) - 25 * approach;
      ctx.font = 'bold 13px system-ui, sans-serif';
      const text = (departing && i ? '−' : '+') + strength;
      const w = Math.ceil(ctx.measureText(text).width) + 10;
      ctx.fillStyle = '#60462a'; ctx.fillRect(cx - 1, foot - 31, 2, 20);
      ctx.fillStyle = i ? (departing ? '#ffc5b0' : '#ffe095') : '#ccead7'; ctx.fillRect(cx - w / 2, foot - 40, w, 17);
      ctx.fillStyle = '#25392e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, cx, foot - 31);
    });
  }
  if (shieldFlash > 0) {
    // The barrier breaks outward around the rank that held its ground.
    const impact = 1 - shieldFlash / 1.25;
    const rx = Math.min(halfSpan + 16, 138);
    const ry = 25 + lastRank.depth * .5;
    const centerY = base - ry + 2;
    ctx.globalAlpha = Math.min(1, shieldFlash * 3);
    for (const side of [-1, 1]) {
      const angle = side < 0 ? Math.PI : 0;
      const span = 1.35 - .80 * impact;
      ctx.beginPath();
      ctx.ellipse(x + side * impact * 14, centerY, rx, ry, 0, angle - span, angle + span);
      ctx.strokeStyle = '#23668b'; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = '#93f2ff'; ctx.lineWidth = 3.5; ctx.stroke();
    }
  }
  ctx.restore();

  const label = String(count);
  const badgeWidth = Math.max(37, label.length * 15 + 13);
  const badgeY = inMelee ? base + 3 : base - lastRank.depth - lastRank.height - 4;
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
    ctx.globalAlpha = Math.min(1, change.remaining * 3);
    ctx.fillStyle = gain >= 0 ? '#ffe4a0' : '#ffd7be';
    ctx.strokeStyle = gain >= 0 ? '#845910' : '#7b3628';
    ctx.beginPath(); ctx.roundRect(left, badgeY - 22, pill, 23, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#302b21'; ctx.fillText(delta, left + pill / 2, badgeY - 10);
    ctx.restore();
  }
}

/** Ochre hide stretched across a wooden crossbar for the commander's field signals. */
export function drawWarStandard(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): void {
  const left = x - width / 2;
  const right = x + width / 2;
  const bottom = y + height;
  ctx.save();
  ctx.fillStyle = '#473322';
  ctx.fillRect(left - 4, y - 2, width + 8, 6);
  ctx.strokeStyle = '#37241b';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#783929';
  ctx.beginPath();
  ctx.moveTo(left, y + 2);
  ctx.lineTo(right, y + 2);
  ctx.lineTo(right - 2, bottom - 2);
  ctx.lineTo(x + 9, bottom);
  ctx.lineTo(x, bottom + 5);
  ctx.lineTo(x - 9, bottom);
  ctx.lineTo(left + 3, bottom - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#edcf99';
  for (const end of [left + 4, right - 7]) {
    ctx.beginPath();
    ctx.moveTo(end, y - 3);
    ctx.lineTo(end + 3, y + 5);
    ctx.stroke();
  }
  ctx.restore();
}
