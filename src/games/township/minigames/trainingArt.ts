/** A cloth banner between two lashed timber posts. Numbers stay legible on a busy trail. */
export function drawTrainingGate(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number,
  depth: number, label: string, gain: boolean,
): void {
  const height = 26 + 14 * depth;
  const top = y - height / 2;
  for (let side = 0; side < 2; side++) {
    const post = side === 0 ? x : x + width - 5;
    ctx.fillStyle = '#51351e';
    ctx.fillRect(post, top - 4, 5, height + 12);
    ctx.fillStyle = '#cea56d';
    ctx.fillRect(post + 1, top - 3, 2, height + 9);
  }
  ctx.beginPath();
  ctx.moveTo(x + 3, top);
  ctx.lineTo(x + width - 3, top);
  ctx.lineTo(x + width - 4, y + height / 2 - 3);
  ctx.lineTo(x + width / 2, y + height / 2 + 2);
  ctx.lineTo(x + 4, y + height / 2 - 3);
  ctx.closePath();
  ctx.fillStyle = gain ? '#155857' : '#872f2a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = gain ? '#a4e1bc' : '#ffba9a';
  ctx.stroke();
  ctx.fillStyle = '#ffefc1';
  ctx.fillRect(x - 1, top + 1, 7, 3);
  ctx.fillRect(x + width - 6, top + 1, 7, 3);
  ctx.font = `900 ${Math.round(20 + 10 * depth)}px system-ui, sans-serif`;
  ctx.fillStyle = '#fff9df';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width / 2, y, width - 10);
}

export function drawTrainingSquad(
  ctx: CanvasRenderingContext2D, sprite: HTMLImageElement, x: number, ground: number,
  count: number, time: number,
): void {
  if (count < 1) return;
  const visible = Math.min(count, 36);
  const columns = Math.ceil(Math.sqrt(visible));
  const rows = Math.ceil(visible / columns);
  const step = columns <= 3 ? 17 : 15;
  const height = columns <= 3 ? 45 : 38;
  const width = sprite.naturalHeight ? height * sprite.naturalWidth / sprite.naturalHeight : 0;
  const front = ground - 20 - (rows - 1) * 10;

  ctx.fillStyle = '#13483c94';
  ctx.beginPath();
  ctx.ellipse(x, ground - 18 - (rows - 1) * 4, columns * step / 2 + 6, 6 + rows * 4, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < visible; i++) {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, visible - row * columns);
    const sx = x + (i % columns - (inRow - 1) / 2) * step;
    const sy = front + row * 10 + Math.sin(time * 13 + i) * 1.6;
    ctx.fillStyle = '#82c6aa';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 1, step * 0.39, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (width > 0) ctx.drawImage(sprite, sx - width / 2, sy - height, width, height);
  }

  const label = String(count);
  ctx.font = '900 23px system-ui, sans-serif';
  const badgeWidth = Math.max(39, label.length * 17 + 12);
  const base = front - height - 4;
  ctx.fillStyle = '#103c36';
  ctx.strokeStyle = '#b7e5b6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - badgeWidth / 2, base - 25, badgeWidth, 25, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8db';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, base - 12);
}
