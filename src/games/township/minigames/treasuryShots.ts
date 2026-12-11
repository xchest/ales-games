import type { TdPoint, TowerKind } from './TowerDefenseEngine';

type AttackKind = Exclude<TowerKind, 'drum'>;
const INK = '#44372d';
const LIGHT: Record<AttackKind, string> = {
  spear: '#e8d8a4', sling: '#dfcfad', cannon: '#e1c49b', ice: '#b3d5ca', ember: '#fcbe75',
};

/** Both the tip and its short wake follow the same arc, including on vertical throws. */
export function drawFlight(ctx: CanvasRenderingContext2D, kind: AttackKind, from: TdPoint, to: TdPoint, progress: number) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const lift = Math.min(kind === 'cannon' ? 3.8 : 2.4, Math.hypot(dx, dy) * .13);
  const height = (t: number) => from.y + dy * t - 4 * lift * t * (1 - t);
  const tail = Math.max(0, progress - .21);
  const x = from.x + dx * progress, y = height(progress);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x + dx * tail, height(tail));
  ctx.lineTo(x, y);
  ctx.strokeStyle = '#49382d91';
  ctx.lineWidth = .73;
  ctx.stroke();
  ctx.strokeStyle = LIGHT[kind];
  ctx.lineWidth = .31;
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy - 4 * lift * (1 - 2 * progress), dx));
  if (kind === 'spear') {
    // The flint tip is the contact point. The shaft trails behind it.
    ctx.beginPath();
    ctx.moveTo(-3.9, 0);
    ctx.lineTo(-.3, 0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = .68;
    ctx.stroke();
    ctx.strokeStyle = '#d7aa69';
    ctx.lineWidth = .29;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-1.28, -.57);
    ctx.lineTo(-.98, 0);
    ctx.lineTo(-1.28, .57);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = .27;
    ctx.stroke();
    ctx.fillStyle = '#eee1c5';
    ctx.fill();
  } else if (kind === 'ice') {
    ctx.beginPath();
    ctx.moveTo(1.05, 0);
    ctx.lineTo(-.1, -.92);
    ctx.lineTo(-1.12, .02);
    ctx.lineTo(-.1, .92);
    ctx.closePath();
    ctx.moveTo(-1, .02);
    ctx.lineTo(.9, 0);
    ctx.moveTo(-.1, -.88);
    ctx.lineTo(-.1, .88);
    ctx.strokeStyle = INK;
    ctx.lineWidth = .53;
    ctx.stroke();
    ctx.strokeStyle = LIGHT.ice;
    ctx.lineWidth = .25;
    ctx.stroke();
  } else {
    const r = kind === 'cannon' ? 1.14 : .76;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * .82, -.25, 0, Math.PI * 2);
    ctx.fillStyle = kind === 'ember' ? '#c76931' : '#817367';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = .32;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * .45, -r * .25);
    ctx.lineTo(r * .17, -r * .49);
    ctx.strokeStyle = LIGHT[kind];
    ctx.lineWidth = .32;
    ctx.stroke();
  }
  ctx.restore();
}

/** A small contact spark sticks to its victim as the rest of the group keeps moving. */
export function drawContact(ctx: CanvasRenderingContext2D, kind: AttackKind, at: TdPoint, life: number, primary: boolean, reduced: boolean) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.globalAlpha = Math.min(1, life * 1.8) * (primary ? 1 : .72);
  const radius = (primary ? 1.24 : .75) + (reduced ? 0 : (1 - life) * .86);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - .19, r = i % 2 ? radius * .28 : radius;
    const x = r * Math.cos(a), y = r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = .34;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = LIGHT[kind];
  ctx.fill();
  ctx.restore();
}
