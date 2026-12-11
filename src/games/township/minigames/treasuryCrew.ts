import type { TowerKind } from './TowerDefenseEngine';

export type AimingTowerKind = Exclude<TowerKind, 'drum'>;

export interface CrewRenderer {
  drawBase(ctx: CanvasRenderingContext2D, kind: AimingTowerKind, x: number, feetY: number, size: number): void;
  draw(
    ctx: CanvasRenderingContext2D,
    kind: AimingTowerKind,
    x: number,
    feetY: number,
    size: number,
    angleRad: number,
    stroke?: number,
  ): void;
}

type Point = { x: number; y: number };

const TAU = Math.PI * 2;
const OUTLINE = '#382417';
const WOOD_LIGHT = '#b8783e';
const HIDE = '#c98245';
const FUR = '#e5c28c';
const SKIN = '#bd7045';
const HAIR = '#39251d';

const CREW_ANCHOR: Record<AimingTowerKind, Point> = {
  sling: { x: 0, y: -0.46 },
  ice: { x: -0.05, y: -0.28 },
  cannon: { x: -0.02, y: -0.29 },
  spear: { x: 0, y: -0.35 },
  ember: { x: -0.02, y: -0.27 },
};

const MUZZLE_REACH: Record<AimingTowerKind, number> = {
  sling: 0.28,
  ice: 0.25,
  cannon: 0.20,
  spear: 0.38,
  ember: 0.24,
};

const BASE_ASSET: Record<AimingTowerKind, string> = {
  sling: './defense/crew/sling-base.webp',
  ice: './defense/crew/ice-base.webp',
  cannon: './defense/crew/cannon-base.webp',
  spear: './defense/crew/spear-base.webp',
  ember: './defense/crew/ember-base.webp',
};

const baseImages = new Map<AimingTowerKind, HTMLImageElement>();

function paintedBase(kind: AimingTowerKind): HTMLImageElement | undefined {
  if (typeof Image === 'undefined') return undefined;
  const cached = baseImages.get(kind);
  if (cached) return cached;
  const image = new Image();
  image.decoding = 'async';
  image.src = BASE_ASSET[kind];
  baseImages.set(kind, image);
  return image;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalized(angle: number): number {
  angle %= TAU;
  return angle < -Math.PI ? angle + TAU : angle > Math.PI ? angle - TAU : angle;
}

function recoil(size: number, stroke: number): number {
  return clamp(stroke, -size * 0.08, size * 0.08);
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  stroke = OUTLINE,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function line(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string, width: number): void {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function beam(ctx: CanvasRenderingContext2D, from: Point, to: Point, width = 0.045): void {
  line(ctx, [from, to], OUTLINE, width + 0.025);
  line(ctx, [from, to], WOOD_LIGHT, width);
}

function drawHidePanel(ctx: CanvasRenderingContext2D, y: number): void {
  ctx.beginPath();
  ctx.moveTo(-0.31, y - 0.11);
  ctx.lineTo(0.31, y - 0.11);
  ctx.lineTo(0.27, y + 0.11);
  ctx.lineTo(-0.27, y + 0.11);
  ctx.closePath();
  ctx.fillStyle = HIDE;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  line(ctx, [{ x: -0.09, y }, { x: 0, y: y + 0.045 }, { x: 0.09, y }], '#f3d09a', 0.025);
}

function drawFallbackBase(ctx: CanvasRenderingContext2D, kind: AimingTowerKind, x: number, feetY: number, size: number): void {
  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(size, size);
  ctx.lineWidth = 0.018;
  ellipse(ctx, 0.03, -0.015, 0.42, 0.09, '#34271855', '');

  if (kind === 'sling' || kind === 'spear') {
    beam(ctx, { x: -0.33, y: -0.04 }, { x: -0.25, y: -0.55 }, 0.055);
    beam(ctx, { x: 0.33, y: -0.04 }, { x: 0.25, y: -0.55 }, 0.055);
    beam(ctx, { x: -0.29, y: -0.48 }, { x: 0.29, y: -0.48 }, 0.055);
    beam(ctx, { x: -0.31, y: -0.22 }, { x: 0.31, y: -0.22 }, 0.04);
    drawHidePanel(ctx, -0.29);
    if (kind === 'sling') {
      beam(ctx, { x: -0.14, y: -0.03 }, { x: -0.08, y: -0.25 }, 0.025);
      beam(ctx, { x: 0.02, y: -0.03 }, { x: 0.08, y: -0.25 }, 0.025);
      line(ctx, [{ x: -0.13, y: -0.09 }, { x: 0.04, y: -0.09 }], '#dfb66e', 0.018);
    } else {
      for (const ox of [-0.20, 0.20]) {
        beam(ctx, { x: ox, y: -0.09 }, { x: ox + 0.05, y: -0.66 }, 0.018);
        ctx.beginPath();
        ctx.moveTo(ox + 0.05, -0.70);
        ctx.lineTo(ox + 0.015, -0.62);
        ctx.lineTo(ox + 0.085, -0.63);
        ctx.closePath();
        ctx.fillStyle = '#d7c6a5';
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (kind === 'ice') {
    beam(ctx, { x: -0.34, y: -0.02 }, { x: -0.22, y: -0.56 }, 0.045);
    beam(ctx, { x: 0.34, y: -0.02 }, { x: 0.22, y: -0.56 }, 0.045);
    beam(ctx, { x: -0.22, y: -0.56 }, { x: 0.22, y: -0.56 }, 0.035);
    ctx.beginPath();
    ctx.moveTo(-0.22, -0.51);
    ctx.quadraticCurveTo(0, -0.16, 0.22, -0.51);
    ctx.lineTo(0.25, -0.11);
    ctx.quadraticCurveTo(0, 0.01, -0.25, -0.11);
    ctx.closePath();
    ctx.fillStyle = '#87b9b66b';
    ctx.fill();
    ctx.strokeStyle = '#bce2d8';
    ctx.stroke();
    for (let i = -2; i <= 2; i++) line(ctx, [{ x: i * 0.09, y: -0.43 + Math.abs(i) * 0.03 }, { x: i * 0.11, y: -0.08 }], '#bce2d8', 0.012);
  } else if (kind === 'cannon') {
    for (const [ox, oy, rx] of [[-0.25, -0.08, 0.16], [0, -0.11, 0.19], [0.25, -0.07, 0.15], [-0.12, -0.28, 0.18], [0.15, -0.29, 0.17]] as const) {
      ellipse(ctx, ox, oy, rx, rx * 0.72, '#78725f');
      ellipse(ctx, ox - 0.035, oy - 0.025, rx * 0.42, rx * 0.22, '#aaa083', '');
    }
    beam(ctx, { x: -0.32, y: -0.06 }, { x: 0.25, y: -0.45 }, 0.035);
    ellipse(ctx, 0.25, -0.45, 0.09, 0.075, '#817a67');
  } else {
    // Ember station: a fixed stone hearth. Only the fire-tender turns.
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      ellipse(ctx, Math.cos(a) * 0.27, -0.10 + Math.sin(a) * 0.10, 0.105, 0.065, i % 2 ? '#6d6654' : '#8b8067');
    }
    ellipse(ctx, 0, -0.12, 0.21, 0.08, '#351b17', '');
    ctx.beginPath();
    ctx.moveTo(-0.14, -0.15);
    ctx.quadraticCurveTo(-0.08, -0.46, 0, -0.20);
    ctx.quadraticCurveTo(0.09, -0.51, 0.15, -0.15);
    ctx.quadraticCurveTo(0, -0.04, -0.14, -0.15);
    ctx.fillStyle = '#ed6a29';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.07, -0.15);
    ctx.quadraticCurveTo(0, -0.36, 0.07, -0.15);
    ctx.fillStyle = '#ffd36e';
    ctx.fill();
  }
  ctx.restore();
}

function drawBase(ctx: CanvasRenderingContext2D, kind: AimingTowerKind, x: number, feetY: number, size: number): void {
  const image = paintedBase(kind);
  if (!image?.complete || image.naturalWidth === 0) {
    drawFallbackBase(ctx, kind, x, feetY, size);
    return;
  }
  const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  ctx.drawImage(image, x - width / 2, feetY - height, width, height);
}

function drawCrew(
  ctx: CanvasRenderingContext2D,
  kind: AimingTowerKind,
  x: number,
  feetY: number,
  size: number,
  angleRad: number,
  stroke = 0,
): void {
  const angle = normalized(angleRad);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const octant = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  const anchor = CREW_ANCHOR[kind];
  const kick = recoil(size, stroke);

  ctx.save();
  ctx.translate(x + anchor.x * size - dx * kick, feetY + anchor.y * size - dy * kick);
  ctx.scale(size, size);
  ctx.lineWidth = 0.019;

  // Eight stable silhouettes: side shift changes left/right, head height changes up/down.
  const side = Math.cos(octant * Math.PI / 4);
  const depth = Math.sin(octant * Math.PI / 4);
  const crouch = kind === 'ice' || kind === 'ember' ? 0.035 : 0;
  const hip = { x: -side * 0.014, y: 0.012 + crouch };
  const shoulder = { x: side * 0.018, y: -0.17 + crouch + depth * 0.012 };
  const head = { x: side * 0.035, y: -0.275 + crouch + depth * 0.022 };

  line(ctx, [{ x: hip.x - 0.025, y: hip.y }, { x: -0.09, y: 0.14 }], OUTLINE, 0.072);
  line(ctx, [{ x: hip.x + 0.025, y: hip.y }, { x: 0.08, y: 0.14 }], OUTLINE, 0.072);
  line(ctx, [{ x: hip.x - 0.025, y: hip.y }, { x: -0.09, y: 0.14 }], SKIN, 0.043);
  line(ctx, [{ x: hip.x + 0.025, y: hip.y }, { x: 0.08, y: 0.14 }], SKIN, 0.043);
  ctx.beginPath();
  ctx.moveTo(-0.095, -0.15 + crouch);
  ctx.quadraticCurveTo(shoulder.x, -0.22 + crouch, 0.105, -0.14 + crouch);
  ctx.lineTo(0.075, 0.015 + crouch);
  ctx.lineTo(-0.065, 0.025 + crouch);
  ctx.closePath();
  ctx.fillStyle = HIDE;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  line(ctx, [{ x: -0.08, y: -0.13 + crouch }, { x: 0.07, y: -0.03 + crouch }], FUR, 0.04);
  ellipse(ctx, head.x, head.y, 0.076, 0.088, SKIN);
  ctx.beginPath();
  ctx.arc(head.x - side * 0.012, head.y - 0.012, 0.076, Math.PI, TAU);
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = 0.052;
  ctx.stroke();
  if (depth > -0.45) {
    ellipse(ctx, head.x + side * 0.028, head.y - 0.004, 0.008, 0.006, '#231713', '');
  }

  const handBack = { x: shoulder.x + dx * 0.07 - dy * 0.035, y: shoulder.y + dy * 0.07 + dx * 0.035 };
  const handFront = { x: shoulder.x + dx * 0.15 + dy * 0.025, y: shoulder.y + dy * 0.15 - dx * 0.025 };
  line(ctx, [shoulder, handBack], OUTLINE, 0.058);
  line(ctx, [shoulder, handBack], SKIN, 0.034);
  line(ctx, [{ x: shoulder.x - side * 0.055, y: shoulder.y + 0.015 }, handFront], OUTLINE, 0.058);
  line(ctx, [{ x: shoulder.x - side * 0.055, y: shoulder.y + 0.015 }, handFront], SKIN, 0.034);

  const reach = MUZZLE_REACH[kind];
  const muzzle = { x: dx * reach, y: -0.14 + dy * reach };
  if (kind === 'spear') {
    const tail = { x: muzzle.x - dx * 0.72, y: muzzle.y - dy * 0.72 };
    line(ctx, [tail, muzzle], OUTLINE, 0.034);
    line(ctx, [tail, muzzle], '#b77b3f', 0.021);
    ctx.save();
    ctx.translate(muzzle.x, muzzle.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0.07, 0);
    ctx.lineTo(-0.02, -0.035);
    ctx.lineTo(-0.02, 0.035);
    ctx.closePath();
    ctx.fillStyle = '#d9d0b6';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'sling') {
    line(ctx, [handBack, muzzle], '#e7c883', 0.018);
    line(ctx, [handFront, muzzle], '#e7c883', 0.018);
    ellipse(ctx, muzzle.x, muzzle.y, 0.034, 0.028, '#777064');
  } else if (kind === 'ice') {
    ctx.save();
    ctx.translate(muzzle.x, muzzle.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0.02, -0.15);
    ctx.quadraticCurveTo(0.15, 0, 0.02, 0.15);
    ctx.lineTo(-0.06, 0.11);
    ctx.quadraticCurveTo(0.04, 0, -0.06, -0.11);
    ctx.closePath();
    ctx.fillStyle = '#77b4b28a';
    ctx.fill();
    ctx.strokeStyle = '#c5e8dc';
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'cannon') {
    line(ctx, [handBack, muzzle], OUTLINE, 0.045);
    line(ctx, [handBack, muzzle], WOOD_LIGHT, 0.025);
    ellipse(ctx, muzzle.x, muzzle.y, 0.07, 0.06, '#817a67');
  } else {
    line(ctx, [handBack, muzzle], OUTLINE, 0.034);
    line(ctx, [handBack, muzzle], WOOD_LIGHT, 0.018);
    ctx.beginPath();
    ctx.arc(muzzle.x, muzzle.y, 0.055, 0, TAU);
    ctx.fillStyle = '#ff8b38';
    ctx.shadowColor = '#ffb84f';
    ctx.shadowBlur = 0.08;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

export function crewMuzzle(
  kind: AimingTowerKind,
  x: number,
  feetY: number,
  size: number,
  angleRad: number,
  stroke = 0,
): Point {
  const angle = normalized(angleRad);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const pivot = crewPivot(kind, x, feetY, size);
  const kick = recoil(size, stroke);
  const reach = MUZZLE_REACH[kind] * size;
  return {
    x: pivot.x - dx * kick + dx * reach,
    y: pivot.y - dy * kick + dy * reach,
  };
}

// Rotation origin shared by target acquisition, the painted weapon and muzzle math.
export function crewPivot(kind: AimingTowerKind, x: number, feetY: number, size: number): Point {
  const anchor = CREW_ANCHOR[kind];
  return {
    x: x + anchor.x * size,
    y: feetY + (anchor.y - 0.14) * size,
  };
}

export function createCrewRenderer(): CrewRenderer {
  return { drawBase, draw: drawCrew };
}
