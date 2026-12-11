import { TOWER_DEFS, type TowerKind } from './TowerDefenseEngine';
import { defenseAssetUrl } from './treasuryRoster';

type Point = { x: number; y: number };
type AimingTowerKind = Exclude<TowerKind, 'drum'>;

// The atlas has two rows of bodies, then the matching two rows of throwing arms.
// Rig coordinates are measured on the original 512 px character cells.
const CELL = 192;
const RIG_SIZE = 512;
const RIG = {
  sling:  { index: 0, elbow: [325, 218], palm: [410, 210], deck: [.12, -.44], height: .45, reach: .26 },
  cannon: { index: 1, elbow: [346, 230], palm: [421, 211], deck: [-.05, -.27], height: .49, reach: .17 },
  ice:    { index: 2, elbow: [316, 216], palm: [394, 210], deck: [-.04, -.15], height: .45, reach: .21 },
  spear:  { index: 3, elbow: [326, 222], palm: [412, 206], deck: [-.04, -.24], height: .46, reach: .39 },
  ember:  { index: 4, elbow: [345, 230], palm: [422, 207], deck: [-.08, -.22], height: .46, reach: .20 },
  drum:   { index: 5, elbow: [361, 238], palm: [442, 210], deck: [.12, -.25], height: .47, reach: .23 },
} as const;

export const DRUM_ANGLE = Math.PI + .33;

const images = new Map<string, HTMLImageElement>();
function bitmap(url: string) {
  let img = images.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    images.set(url, img);
  }
  return img.complete && img.naturalWidth ? img : undefined;
}

function baseImage(kind: TowerKind) {
  return bitmap(defenseAssetUrl('crew/' + kind + '-base'));
}

function drawBase(ctx: CanvasRenderingContext2D, kind: TowerKind, x: number, feetY: number, size: number) {
  const base = baseImage(kind);
  const cast = bitmap(defenseAssetUrl('crew/defenders'));
  const image = (base && cast) ? base : bitmap(defenseAssetUrl(TOWER_DEFS[kind].icon));
  if (!image) return;
  const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
  ctx.drawImage(image, x - w / 2, feetY - h, w, h);
}

const INK = '#423024';
function line(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, ink: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.stroke();
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// Draw in the weapon's own axis. The point at 'reach' is also the projectile origin.
function equipment(ctx: CanvasRenderingContext2D, kind: TowerKind, grip: number, reach: number) {
  ctx.lineCap = ctx.lineJoin = 'round';
  if (kind === 'spear') {
    line(ctx, -.21, 0, reach, 0, INK, .032);
    line(ctx, -.21, -.002, reach - .045, -.002, '#d3a56a', .018);
    ctx.beginPath();
    ctx.moveTo(reach, 0);
    ctx.lineTo(reach - .10, -.034);
    ctx.lineTo(reach - .074, 0);
    ctx.lineTo(reach - .10, .032);
    ctx.closePath();
    ctx.fillStyle = '#ece4ca';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = .009;
    ctx.stroke();
  } else if (kind === 'sling') {
    ctx.beginPath();
    ctx.moveTo(grip, -.005);
    ctx.quadraticCurveTo(reach * .65, -.10, reach, 0);
    ctx.quadraticCurveTo(reach * .72, .07, grip, .015);
    ctx.strokeStyle = INK;
    ctx.lineWidth = .034;
    ctx.stroke();
    ctx.strokeStyle = '#e2c48e';
    ctx.lineWidth = .016;
    ctx.stroke();
    oval(ctx, reach, 0, .037, .031, '#59564c');
  } else if (kind === 'ice') {
    line(ctx, grip, 0, reach, 0, '#4b4f3c', .030);
    ctx.beginPath();
    ctx.moveTo(grip, 0);
    ctx.quadraticCurveTo(reach - .04, -.055, reach, -.10);
    ctx.quadraticCurveTo(reach + .068, 0, reach, .10);
    ctx.closePath();
    ctx.fillStyle = '#52867de8';
    ctx.fill();
    ctx.strokeStyle = '#d4ddbf';
    ctx.lineWidth = .014;
    ctx.stroke();
    line(ctx, grip + .035, -.015, reach + .012, .050, '#b8caaa', .012);
  } else if (kind === 'cannon') {
    oval(ctx, reach, 0, .072, .065, '#423d35');
    oval(ctx, reach -.005, -.008, .059, .048, '#908a78');
    oval(ctx, reach -.019, -.027, .031, .016, '#c6bda1');
  } else {
    line(ctx, grip - .04, 0, reach, 0, INK, .039);
    line(ctx, grip - .04, 0, reach, 0, '#c09058', .024);
    if (kind === 'drum') {
      oval(ctx, reach, 0, .040, .052, '#563d2e');
      oval(ctx, reach -.005, -.008, .031, .038, '#e1c89d');
    } else {
      oval(ctx, reach, 0, .047, .035, '#9a3921');
      oval(ctx, reach, -.012, .035, .028, '#ffb24c');
      oval(ctx, reach + .008, -.019, .015, .014, '#ffe29a');
    }
  }
}

function kick(size: number, stroke: number) {
  return Math.max(-size * .04, Math.min(size * .04, stroke));
}

export function crewPivot(kind: TowerKind, x: number, feetY: number, size: number): Point {
  const { deck, elbow, height } = RIG[kind];
  return { x: x + size * deck[0], y: feetY + size * (deck[1] - height * (1 - elbow[1] / RIG_SIZE)) };
}

export function crewMuzzle(kind: AimingTowerKind, x: number, feetY: number, size: number, angle: number, stroke = 0): Point {
  const pivot = crewPivot(kind, x, feetY, size);
  const distance = RIG[kind].reach * size - kick(size, stroke);
  return { x: pivot.x + Math.cos(angle) * distance, y: pivot.y + Math.sin(angle) * distance };
}

function drawCrew(ctx: CanvasRenderingContext2D, kind: TowerKind, x: number, feetY: number, size: number, angle: number, stroke = 0) {
  const cast = bitmap(defenseAssetUrl('crew/defenders'));
  if (!cast || !baseImage(kind)) return;
  const { index, elbow, palm, height, reach } = RIG[kind];
  const pivot = crewPivot(kind, x, feetY, size);
  const sx = index % 3 * CELL, sy = Math.floor(index / 3) * CELL;
  const unit = height / RIG_SIZE;
  const shift = kick(size, stroke) / size;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const side = dx < 0 ? -1 : 1;
  const localX = -elbow[0] * unit, localY = -elbow[1] * unit;
  const armAngle = kind === 'drum' ? angle + stroke * .72 : angle;
  const restAngle = Math.atan2(palm[1] - elbow[1], palm[0] - elbow[0]);

  ctx.save();
  ctx.translate(pivot.x, pivot.y);
  ctx.scale(size, size);
  ctx.save();
  // Lean from the feet and compress the knees on release; the feet stay on the platform.
  const leg = (RIG_SIZE - elbow[1]) * unit;
  ctx.transform(side, 0, dx * shift / leg, 1 + dy * shift / leg, -dx * shift, -dy * shift);
  ctx.drawImage(cast, sx, sy, CELL, CELL, localX, localY, height, height);
  ctx.restore();

  ctx.translate(-dx * shift, -dy * shift);
  ctx.rotate(armAngle);
  ctx.scale(1, side);
  const grip = Math.hypot(palm[0] - elbow[0], palm[1] - elbow[1]) * unit;
  equipment(ctx, kind, grip, reach);
  ctx.rotate(-restAngle);
  ctx.drawImage(cast, sx, sy + 2 * CELL, CELL, CELL, localX, localY, height, height);
  ctx.restore();
}

export function createCrewRenderer() {
  return { drawBase, draw: drawCrew };
}
