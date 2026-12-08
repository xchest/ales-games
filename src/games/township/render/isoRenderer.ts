import { BUILDINGS, CROPS, ITEMS } from '../data/catalog';
import {
  isRailTile,
  isTileOccupied,
  isTileUnlocked,
  isWaterTile,
  MAP_SIZE,
} from '../state/engine';
import type { PlacedBuilding, TownshipState } from '../state/types';

export const TILE_W = 72;
export const TILE_H = 36;

export interface FloatingText {
  id: number;
  wx: number;
  wy: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface IsoCallbacks {
  onTileTap: (x: number, y: number) => void;
  onTileDrag: (x: number, y: number) => void;
  onHoverTile: (x: number, y: number) => void;
}

export interface RenderOptions {
  buildDefId: string | null;
  moveUid: string | null;
  hoverTile: { x: number; y: number } | null;
  dragBrushCropId: string | null;
  dragHarvestActive: boolean;
}

export class IsoRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private camX = 0;
  private camY = 120;
  private zoom = 1;
  private dpr = 1;
  private width = 800;
  private height = 600;

  private isPointerDown = false;
  private pointerMoved = false;
  private lastPx = 0;
  private lastPy = 0;
  private startPx = 0;
  private startPy = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private dragActionMode = false;
  private lastDragTileKey = '';

  private floatingTexts: FloatingText[] = [];
  private floatId = 1;
  private callbacks: IsoCallbacks;

  constructor(canvas: HTMLCanvasElement, callbacks: IsoCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas not supported');
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.resize();
    this.centerCamera();
    this.bindEvents();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, rect.width || window.innerWidth);
    this.height = Math.max(300, rect.height || window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  public centerCamera(): void {
    const cx = (8.5 - 7.5) * (TILE_W / 2);
    const cy = (8.5 + 7.5) * (TILE_H / 2);
    this.camX = this.width / 2 - cx * this.zoom;
    this.camY = this.height / 2 - cy * this.zoom - 20;
  }

  public setDragActionMode(enabled: boolean): void {
    this.dragActionMode = enabled;
  }

  public addFloatingText(gridX: number, gridY: number, text: string, color = '#fef08a'): void {
    const p = this.gridToWorld(gridX, gridY);
    this.floatingTexts.push({
      id: this.floatId++,
      wx: p.x,
      wy: p.y - 24,
      text,
      color,
      createdAt: performance.now(),
    });
  }

  public gridToWorld(gx: number, gy: number): { x: number; y: number } {
    return {
      x: (gx - gy) * (TILE_W / 2),
      y: (gx + gy) * (TILE_H / 2),
    };
  }

  public screenToGrid(sx: number, sy: number): { x: number; y: number } {
    const wx = (sx - this.camX) / this.zoom;
    const wy = (sy - this.camY) / this.zoom;
    const gx = (wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2;
    const gy = (wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2;
    return {
      x: Math.floor(gx),
      y: Math.floor(gy),
    };
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.isPointerDown = true;
        this.pointerMoved = false;
        this.lastPx = e.clientX;
        this.lastPy = e.clientY;
        this.startPx = e.clientX;
        this.startPy = e.clientY;
        this.lastDragTileKey = '';

        if (this.dragActionMode) {
          const rect = this.canvas.getBoundingClientRect();
          const tile = this.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
          this.lastDragTileKey = `${tile.x},${tile.y}`;
          this.callbacks.onTileDrag(tile.x, tile.y);
        }
      } else if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const hover = this.screenToGrid(sx, sy);
      this.callbacks.onHoverTile(hover.x, hover.y);

      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.lastPinchDist > 0) {
          const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
          const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
          this.applyZoom(dist / this.lastPinchDist, midX, midY);
        }
        this.lastPinchDist = dist;
        this.pointerMoved = true;
        return;
      }

      if (!this.isPointerDown) return;

      if (this.dragActionMode) {
        const key = `${hover.x},${hover.y}`;
        if (key !== this.lastDragTileKey) {
          this.lastDragTileKey = key;
          this.callbacks.onTileDrag(hover.x, hover.y);
        }
        this.pointerMoved = true;
        return;
      }

      const dx = e.clientX - this.lastPx;
      const dy = e.clientY - this.lastPy;
      this.lastPx = e.clientX;
      this.lastPy = e.clientY;
      if (Math.hypot(e.clientX - this.startPx, e.clientY - this.startPy) > 7) {
        this.pointerMoved = true;
      }
      this.camX += dx;
      this.camY += dy;
    });

    const onUp = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = 0;
      }
      if (this.isPointerDown && this.activePointers.size === 0) {
        if (!this.pointerMoved && !this.dragActionMode) {
          const rect = this.canvas.getBoundingClientRect();
          const tile = this.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
          this.callbacks.onTileTap(tile.x, tile.y);
        }
        this.isPointerDown = false;
      }
    };

    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        this.applyZoom(factor, e.clientX - rect.left, e.clientY - rect.top);
      },
      { passive: false }
    );
  }

  private applyZoom(factor: number, pivotX: number, pivotY: number): void {
    const nextZoom = Math.max(0.55, Math.min(2.1, this.zoom * factor));
    const ratio = nextZoom / this.zoom;
    this.camX = pivotX - (pivotX - this.camX) * ratio;
    this.camY = pivotY - (pivotY - this.camY) * ratio;
    this.zoom = nextZoom;
  }

  public render(state: TownshipState, opts: RenderOptions, nowMs: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Rich sunlit valley sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(0.55, '#bae6fd');
    sky.addColorStop(1, '#bbf7d0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.translate(this.camX, this.camY);
    ctx.scale(this.zoom, this.zoom);

    const t = nowMs / 1000;

    // Ground tiles
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        this.drawGroundTile(ctx, state, x, y, t);
      }
    }

    // Build/move hover preview
    if (opts.hoverTile && (opts.buildDefId || opts.moveUid)) {
      const { x, y } = opts.hoverTile;
      if (x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE) {
        const valid =
          isTileUnlocked(state, x, y) && !isTileOccupied(state, x, y, opts.moveUid ?? undefined);
        this.drawDiamond(
          ctx,
          x,
          y,
          valid ? 'rgba(34, 197, 94, 0.48)' : 'rgba(239, 68, 68, 0.48)',
          valid ? '#15803d' : '#b91c1c',
          2
        );
      }
    }

    // Road tiles first + living cars
    const roads = state.buildings.filter((b) => b.defId === 'road');
    for (const r of roads) {
      this.drawRoadTile(ctx, r.x, r.y);
    }
    this.drawRoadCars(ctx, roads, t);

    // Railway train
    this.drawTrain(ctx, state, t, nowMs);

    // Painter's algorithm depth sort for remaining buildings
    const sorted = state.buildings
      .filter((b) => b.defId !== 'road')
      .sort((a, b) => a.x + a.y - (b.x + b.y));
    for (const b of sorted) {
      this.drawBuilding(ctx, b, t, nowMs, state);
    }

    // Flying helicopter animation
    if (state.heliFlightUntil && state.heliFlightUntil > nowMs) {
      const progress = 1 - (state.heliFlightUntil - nowMs) / 4500;
      const helipad = state.buildings.find((b) => b.defId === 'helipad');
      const origin = helipad ? this.gridToWorld(helipad.x, helipad.y) : { x: 0, y: 0 };
      const hx = origin.x + Math.sin(progress * Math.PI) * 190;
      const hy = origin.y - 42 - Math.sin(progress * Math.PI) * 115;
      this.drawFlyingHelicopter(ctx, hx, hy, t);
    }

    // Soft drifting cloud shadows
    this.drawCloudShadows(ctx, t);

    // Floating reward texts
    const alive: FloatingText[] = [];
    const perfNow = performance.now();
    for (const ft of this.floatingTexts) {
      const age = (perfNow - ft.createdAt) / 1100;
      if (age >= 1) continue;
      alive.push(ft);
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(ft.text, ft.wx, ft.wy - age * 30);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.wx, ft.wy - age * 30);
      ctx.restore();
    }
    this.floatingTexts = alive;

    ctx.restore();
  }

  private drawDiamond(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    fill: string,
    stroke?: string,
    lineWidth = 1
  ): void {
    const p = this.gridToWorld(gx, gy);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + TILE_W / 2, p.y + TILE_H / 2);
    ctx.lineTo(p.x, p.y + TILE_H);
    ctx.lineTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  private drawGroundTile(
    ctx: CanvasRenderingContext2D,
    state: TownshipState,
    x: number,
    y: number,
    t: number
  ): void {
    if (isWaterTile(x, y)) {
      const wave = Math.sin(t * 2.1 + x * 0.9 + y * 0.7) * 0.5 + 0.5;
      const fill = wave > 0.6 ? '#38bdf8' : wave > 0.3 ? '#0ea5e9' : '#0284c7';
      this.drawDiamond(ctx, x, y, fill, 'rgba(255,255,255,0.16)', 0.6);
      if (x === 18) {
        // Sandy river bank edge
        const p = this.gridToWorld(x, y);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(p.x - TILE_W / 2, p.y + TILE_H / 2);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      return;
    }

    if (isRailTile(x, y)) {
      this.drawDiamond(ctx, x, y, '#a8a29e', '#78716c', 0.7);
      const p = this.gridToWorld(x, y);
      // Wooden ties
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const ox = i * 8;
        const oy = i * 4;
        ctx.beginPath();
        ctx.moveTo(p.x - 8 + ox, p.y + 12 + oy);
        ctx.lineTo(p.x + 8 + ox, p.y + 24 + oy);
        ctx.stroke();
      }
      // Steel rails
      ctx.strokeStyle = '#d6d3d1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - TILE_W * 0.28, p.y + TILE_H * 0.25);
      ctx.lineTo(p.x + TILE_W * 0.22, p.y + TILE_H * 0.75);
      ctx.moveTo(p.x - TILE_W * 0.16, p.y + TILE_H * 0.15);
      ctx.lineTo(p.x + TILE_W * 0.34, p.y + TILE_H * 0.65);
      ctx.stroke();
      return;
    }

    const unlocked = isTileUnlocked(state, x, y);
    if (!unlocked) {
      const checker = (x + y) % 2 === 0 ? '#3f6b4b' : '#355c40';
      this.drawDiamond(ctx, x, y, checker, 'rgba(20, 40, 28, 0.3)', 0.7);
      const p = this.gridToWorld(x, y);
      if ((x === 1 && y === 8) || (x === 16 && y === 8) || (x === 4 && y === 17) || (x === 13 && y === 17)) {
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔒', p.x, p.y + TILE_H * 0.65);
      } else if ((x + y) % 3 === 0) {
        // Wild forest pine
        ctx.fillStyle = '#14532d';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 2);
        ctx.lineTo(p.x - 7, p.y + 18);
        ctx.lineTo(p.x + 7, p.y + 18);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    const grass = (x + y) % 2 === 0 ? '#74c67a' : '#65b96b';
    this.drawDiamond(ctx, x, y, grass, 'rgba(34, 90, 46, 0.16)', 0.7);
  }

  private drawRoadTile(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    this.drawDiamond(ctx, x, y, '#64748b', '#475569', 1);
    const p = this.gridToWorld(x, y);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p.x - TILE_W * 0.22, p.y + TILE_H * 0.28);
    ctx.lineTo(p.x + TILE_W * 0.22, p.y + TILE_H * 0.72);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawRoadCars(ctx: CanvasRenderingContext2D, roads: PlacedBuilding[], t: number): void {
    if (roads.length < 2) return;
    const carColors = ['#ef4444', '#facc15', '#3b82f6'];
    const count = Math.min(3, Math.floor(roads.length / 2));
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((t * 1.4 + i * 2.1) % roads.length);
      const r = roads[idx];
      const p = this.gridToWorld(r.x, r.y);
      const bob = Math.sin(t * 8 + i) * 0.8;
      ctx.save();
      ctx.fillStyle = carColors[i % carColors.length];
      ctx.beginPath();
      ctx.roundRect(p.x - 6, p.y + TILE_H * 0.42 + bob, 12, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(p.x - 3, p.y + TILE_H * 0.42 + bob + 1, 6, 3);
      ctx.restore();
    }
  }

  private drawTrain(ctx: CanvasRenderingContext2D, state: TownshipState, t: number, nowMs: number): void {
    let trainX = 7;
    if (state.train.status === 'traveling' && state.train.returnAt) {
      const left = Math.max(0, state.train.returnAt - nowMs);
      const frac = 1 - left / 75000;
      if (frac < 0.25) {
        trainX = 7 + frac * 4 * 11;
      } else if (frac > 0.75) {
        trainX = -3 + (frac - 0.75) * 4 * 10;
      } else {
        return;
      }
    }

    const p = this.gridToWorld(trainX, 1);
    ctx.save();
    // Locomotive body
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(p.x - 14, p.y + 2, 28, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(p.x + 2, p.y - 4, 8, 8);
    // Steam puff
    const puff = (t * 14) % 14;
    ctx.globalAlpha = Math.max(0.15, 1 - puff / 14);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x + 6, p.y - 8 - puff, 4 + puff * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    const crates = state.train.crates;
    for (let i = 0; i < crates.length; i++) {
      const wp = this.gridToWorld(trainX - (i + 1) * 0.9, 1);
      ctx.fillStyle = crates[i].filled ? '#f59e0b' : '#94a3b8';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(wp.x - 10, wp.y + 6, 20, 13, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawFlyingHelicopter(ctx: CanvasRenderingContext2D, hx: number, hy: number, t: number): void {
    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 46, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(hx + 5, hy - 1, 5, 0, Math.PI * 2);
    ctx.fill();
    // Spinning rotor
    const bladeW = 20 * Math.cos(t * 28);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hx - bladeW, hy - 11);
    ctx.lineTo(hx + bladeW, hy - 11);
    ctx.stroke();
    ctx.restore();
  }

  private drawCloudShadows(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
    for (let i = 0; i < 3; i++) {
      const cx = ((t * 18 + i * 380) % 1400) - 700;
      const cy = 120 + i * 160;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90, 42, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawIsoBox(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    height: number,
    topColor: string,
    leftColor: string,
    rightColor: string
  ): void {
    const p = this.gridToWorld(gx, gy);
    const hw = TILE_W * 0.39;
    const hh = TILE_H * 0.39;
    const cy = p.y + TILE_H * 0.5;

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + 5, cy + 4, hw * 0.95, hh * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left face
    ctx.beginPath();
    ctx.moveTo(p.x - hw, cy);
    ctx.lineTo(p.x, cy + hh);
    ctx.lineTo(p.x, cy + hh - height);
    ctx.lineTo(p.x - hw, cy - height);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(p.x + hw, cy);
    ctx.lineTo(p.x, cy + hh);
    ctx.lineTo(p.x, cy + hh - height);
    ctx.lineTo(p.x + hw, cy - height);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();

    // Top face
    ctx.beginPath();
    ctx.moveTo(p.x, cy - hh - height);
    ctx.lineTo(p.x + hw, cy - height);
    ctx.lineTo(p.x, cy + hh - height);
    ctx.lineTo(p.x - hw, cy - height);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  private drawPitchedRoof(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    baseHeight: number,
    roofHeight: number,
    leftRoof: string,
    rightRoof: string
  ): void {
    const p = this.gridToWorld(gx, gy);
    const hw = TILE_W * 0.42;
    const hh = TILE_H * 0.42;
    const cy = p.y + TILE_H * 0.5 - baseHeight;
    const peakY = cy - roofHeight;

    // Left slope
    ctx.beginPath();
    ctx.moveTo(p.x - hw, cy);
    ctx.lineTo(p.x, cy + hh);
    ctx.lineTo(p.x, peakY);
    ctx.closePath();
    ctx.fillStyle = leftRoof;
    ctx.fill();

    // Right slope
    ctx.beginPath();
    ctx.moveTo(p.x + hw, cy);
    ctx.lineTo(p.x, cy + hh);
    ctx.lineTo(p.x, peakY);
    ctx.closePath();
    ctx.fillStyle = rightRoof;
    ctx.fill();

    // Back ridge
    ctx.beginPath();
    ctx.moveTo(p.x - hw, cy);
    ctx.lineTo(p.x, cy - hh);
    ctx.lineTo(p.x + hw, cy);
    ctx.lineTo(p.x, peakY);
    ctx.closePath();
    ctx.fillStyle = leftRoof;
    ctx.fill();
  }

  private drawBuilding(
    ctx: CanvasRenderingContext2D,
    b: PlacedBuilding,
    t: number,
    nowMs: number,
    state: TownshipState
  ): void {
    const def = BUILDINGS[b.defId];
    if (!def) return;
    const p = this.gridToWorld(b.x, b.y);

    // 1. Field with 4 growth stages
    if (b.defId === 'field' && b.field) {
      this.drawDiamond(ctx, b.x, b.y, '#7c4a21', '#5a3312', 1.2);
      // Furrows
      ctx.strokeStyle = '#5a3312';
      ctx.lineWidth = 1.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(p.x - 16 + i * 7, p.y + 14 + i * 3);
        ctx.lineTo(p.x + 8 + i * 7, p.y + 26 + i * 3);
        ctx.stroke();
      }

      if (b.field.cropId) {
        const crop = CROPS.find((c) => c.id === b.field!.cropId);
        const ready = b.field.readyAt !== null && b.field.readyAt <= nowMs;
        const total = (crop?.growTimeSec ?? 15) * 1000;
        const progress = b.field.readyAt
          ? Math.min(1, Math.max(0.1, 1 - (b.field.readyAt - nowMs) / total))
          : 1;

        ctx.save();
        if (ready) {
          const sway = Math.sin(t * 4 + b.x) * 2.5;
          ctx.font = '22px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(crop?.icon ?? '🌾', p.x + sway, p.y + TILE_H * 0.62);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(p.x + 14, p.y + 4 + Math.sin(t * 5) * 2, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Early sprout / mid leafy / growing bar
          ctx.fillStyle = progress < 0.45 ? '#86efac' : '#22c55e';
          const count = progress < 0.45 ? 3 : 5;
          for (let s = 0; s < count; s++) {
            const sx = p.x - 10 + (s % 3) * 10;
            const sy = p.y + 14 + Math.floor(s / 3) * 7;
            ctx.beginPath();
            ctx.arc(sx, sy, progress < 0.45 ? 2.5 : 4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(p.x - 14, p.y + TILE_H - 6, 28, 4);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(p.x - 14, p.y + TILE_H - 6, 28 * progress, 4);
        }
        ctx.restore();
      }
      return;
    }

    // 2. Tree
    if (b.defId === 'tree') {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 20, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(p.x - 3, p.y + 6, 6, 14);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(p.x, p.y + 1, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 3. Park
    if (b.defId === 'park') {
      this.drawDiamond(ctx, b.x, b.y, '#86efac', '#22c55e', 1.2);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const splash = Math.abs(Math.sin(t * 4)) * 6;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y + 11 - splash, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // 4. Helipad
    if (b.defId === 'helipad') {
      this.drawIsoBox(ctx, b.x, b.y, 6, '#64748b', '#475569', '#334155');
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 16, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('H', p.x, p.y + 16);
      if (!state.heliFlightUntil || state.heliFlightUntil <= nowMs) {
        ctx.font = '20px sans-serif';
        ctx.fillText('🚁', p.x, p.y + 4);
      }
      ctx.restore();
      const readyCount = state.orders.filter(
        (o) =>
          o.cooldownUntil === null &&
          Object.entries(o.items).every(([id, qty]) => (state.inventory[id] || 0) >= qty)
      ).length;
      if (readyCount > 0) {
        this.drawReadyBubble(ctx, p.x, p.y - 24, `${readyCount}`, t, '#22c55e');
      }
      return;
    }

    // 5. Barn (classic red barn with pitched roof & X-doors)
    if (b.defId === 'barn') {
      this.drawIsoBox(ctx, b.x, b.y, 20, '#ef4444', '#b91c1c', '#dc2626');
      this.drawPitchedRoof(ctx, b.x, b.y, 20, 14, '#7f1d1d', '#991b1b');
      // White door X
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(p.x + 4, p.y + 6, 10, 11);
      ctx.beginPath();
      ctx.moveTo(p.x + 4, p.y + 6);
      ctx.lineTo(p.x + 14, p.y + 17);
      ctx.moveTo(p.x + 14, p.y + 6);
      ctx.lineTo(p.x + 4, p.y + 17);
      ctx.stroke();
      return;
    }

    // 6. Animal Farms (fenced pasture + wandering animal)
    if (def.kind === 'animal_farm') {
      this.drawDiamond(ctx, b.x, b.y, '#86efac', '#854d0e', 2);
      // Fence posts
      ctx.fillStyle = '#92400e';
      ctx.fillRect(p.x - 18, p.y + 8, 3, 10);
      ctx.fillRect(p.x + 15, p.y + 8, 3, 10);
      ctx.fillRect(p.x - 1, p.y - 2, 3, 10);
      // Wandering animal icon
      const wanderX = Math.sin(t * 1.4 + b.x) * 7;
      const wanderY = Math.cos(t * 1.1 + b.y) * 3;
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(def.icon, p.x + wanderX, p.y + 20 + wanderY);
      if (b.animalFarm && b.animalFarm.slots.some((s) => s.state === 'ready')) {
        this.drawReadyBubble(ctx, p.x, p.y - 14, '✨', t);
      }
      return;
    }

    // 7. Houses (pitched roof + warm windows)
    if (def.kind === 'house') {
      const h = b.defId === 'villa' ? 22 : 16;
      this.drawIsoBox(ctx, b.x, b.y, h, '#fef3c7', '#e2e8f0', '#cbd5e1');
      this.drawPitchedRoof(ctx, b.x, b.y, h, 13, def.accent, def.color);
      // Warm windows
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(p.x - 12, p.y + 6, 5, 5);
      ctx.fillRect(p.x + 6, p.y + 6, 5, 5);
      return;
    }

    // 8. Factories & Community & Station
    const boxHeight = def.kind === 'factory' ? 24 : def.kind === 'community' ? 26 : 18;
    this.drawIsoBox(ctx, b.x, b.y, boxHeight, def.color, def.accent, def.color);

    // Chimney for factories
    if (def.kind === 'factory') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(p.x + 8, p.y - boxHeight - 6, 6, 12);
    }

    ctx.save();
    ctx.font = '21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.icon, p.x, p.y + TILE_H * 0.45 - boxHeight * 0.62);

    // Animated smoke if factory working
    if (b.factory && b.factory.queue.length > 0) {
      const smokeY = (t * 18) % 20;
      ctx.globalAlpha = Math.max(0.1, 1 - smokeY / 20);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x + 11, p.y - boxHeight - 8 - smokeY, 4 + smokeY * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Ready badge
    if (b.factory && b.factory.finished.length > 0) {
      const firstId = b.factory.finished[0];
      const item = ITEMS[firstId];
      this.drawReadyBubble(ctx, p.x, p.y - boxHeight - 16, item?.icon ?? '✅', t);
    }

    ctx.restore();
  }

  private drawReadyBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    t: number,
    bg = '#fef08a'
  ): void {
    const bob = Math.sin(t * 4) * 3;
    ctx.save();
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + bob + 1);
    ctx.restore();
  }
}
