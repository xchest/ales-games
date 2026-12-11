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
  ctx.drawImage(image, 0, 0, width, height);
  // Cool the shadows and subdue the orange road once, outside the animation loop.
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = 'rgba(126,126,126,.36)'; ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  const air = ctx.createLinearGradient(0, 0, 0, height);
  air.addColorStop(0, '#d4e5e23d'); air.addColorStop(.38, '#ece1c716');
  air.addColorStop(1, '#71624c13');
  ctx.fillStyle = air; ctx.fillRect(0, 0, width, height);
  return layer;
}

export interface TrainingCrossing {
  before: number;
  after: number;
  remaining: number;
}

const TAU = Math.PI * 2;

function visibleHunters(count: number): number {
  return count <= 24 ? count : Math.min(64, 24 + Math.floor(8 * Math.log2(count / 24)));
}

function drawStandard(ctx: CanvasRenderingContext2D, x: number, foot: number, gold: boolean) {
  const top = foot - 50;
  ctx.fillStyle = '#624933'; ctx.fillRect(x - 1.5, top - 2, 3, 51);
  ctx.beginPath(); ctx.moveTo(x + 1, top); ctx.lineTo(x + 18, top + 2);
  ctx.lineTo(x + 14, top + 8); ctx.lineTo(x + 17, top + 14);
  ctx.lineTo(x + 1, top + 12); ctx.closePath();
  ctx.fillStyle = gold ? '#edb64d' : '#258b86'; ctx.fill();
  ctx.strokeStyle = gold ? '#684516' : '#163f40'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff0bd'; ctx.fillRect(x + 5, top + 3, 2, 7);
}

export function drawTrainingSquad(
  ctx: CanvasRenderingContext2D, sprite: HTMLImageElement, x: number, ground: number,
  count: number, time: number, guarding: boolean, crossing: TrainingCrossing | null,
): void {
  if (count < 1) return;
  // Small squads show every hunter. Beyond 24, thinner back ranks represent reserves.
  const visible = visibleHunters(count);
  const previousVisible = crossing ? visibleHunters(crossing.before) : visible;
  const columns = Math.min(9, Math.ceil(Math.sqrt(visible * (guarding ? 1.55 : 1))));
  const rows = Math.ceil(visible / columns);
  const step = columns <= 4 ? 23 : 17;
  const rowStep = rows <= 3 ? 15 : 10;
  const rear = ground - 13;
  const front = rear - (rows - 1) * rowStep;
  const height = visible <= 9 ? 53 : 39;
  const ratio = sprite.naturalHeight ? sprite.naturalWidth / sprite.naturalHeight : .57;
  const radius = Math.max(19, columns * step / 2 + 3);
  const centerY = (front + rear) / 2 - 3;
  const rise = crossing ? Math.max(0, 1 - crossing.remaining / 1.5) : 1;
  const gain = crossing ? crossing.after >= crossing.before : true;
  ctx.fillStyle = '#2944375c'; ctx.beginPath();
  ctx.ellipse(x, centerY, radius, 6 + (rear - front) / 2, 0, 0, TAU); ctx.fill();
  if (crossing && rise < .65) {
    ctx.save(); ctx.globalAlpha = 1 - rise / .65;
    ctx.strokeStyle = gain ? '#baffcb' : '#ffae95'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, centerY, radius * (.86 + .5 * rise), 8 + (rear - front) / 2, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // Standards mark whole hundreds; larger forces also get broader, deeper formations.
  const flags = Math.min(5, Math.floor(count / 100));
  for (let i = 0; i < flags; i++) drawStandard(ctx, x + (i - (flags - 1) / 2) * 22, front - 4, true);
  for (let i = 0; i < visible; i++) {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, visible - row * columns);
    const spread = guarding || rows < 2 ? 1 : .65 + .35 * row / (rows - 1);
    const col = i % columns - (inRow - 1) / 2;
    const join = crossing && gain && i >= previousVisible ? Math.max(0, 1 - rise * 3) : 0;
    const sx = x + col * step * spread + Math.sign(col || 1) * join * 15;
    const sy = front + row * rowStep + Math.sin(time * 10 + i * 1.7) * 1.15 + join * 6;
    const sh = height * (rows > 2 ? .82 + .18 * row / (rows - 1) : 1);
    const sw = sh * ratio;
    ctx.fillStyle = '#35372775'; ctx.beginPath(); ctx.ellipse(sx, sy, step * .40, 2.8, 0, 0, TAU); ctx.fill();
    if (sprite.naturalWidth) ctx.drawImage(sprite, sx - sw / 2, sy - sh, sw, sh);
    // Turquoise shields are carried on the back on attack and raised at the flank on defense.
    const shieldX = sx - sw * (guarding ? .29 : .08);
    const shieldY = sy - sh * .46;
    ctx.beginPath(); ctx.ellipse(shieldX, shieldY, sh * (guarding ? .13 : .09), sh * .145, -.18, 0, TAU);
    ctx.fillStyle = '#247877'; ctx.fill(); ctx.strokeStyle = '#e6c58e'; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.fillStyle = '#ead6a4'; ctx.fillRect(shieldX - 1, shieldY - 2, 2, 4);
  }
  const label = String(count);
  const badgeWidth = Math.max(37, label.length * 15 + 13);
  const badgeY = front - height - (flags ? 19 : 6);
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillStyle = '#123d3a'; ctx.strokeStyle = '#b7e5cd'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x - badgeWidth / 2, badgeY - 23, badgeWidth, 25, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff9df'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, badgeY - 10);
  if (crossing && crossing.remaining > 0) {
    const change = crossing.after - crossing.before;
    const delta = change > 0 ? `+${change}` : String(change);
    ctx.save();
    ctx.font = '800 18px system-ui, sans-serif';
    const width = Math.ceil(ctx.measureText(delta).width) + 12;
    const right = x + badgeWidth / 2 + 4;
    const left = right + width <= ctx.canvas.width - 4 ? right : x - badgeWidth / 2 - width - 4;
    ctx.globalAlpha = Math.min(1, crossing.remaining * 3);
    ctx.fillStyle = change >= 0 ? '#c1f3c9' : '#ffd7be';
    ctx.strokeStyle = change >= 0 ? '#235446' : '#7b3628';
    ctx.beginPath();
    ctx.roundRect(left, badgeY - 22, width, 23, 7);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e302d';
    ctx.fillText(delta, left + width / 2, badgeY - 10);
    ctx.restore();
  }
}
