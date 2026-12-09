import { BUILDINGS, CROPS, ITEMS } from '../data/catalog';
import { getEra, type EraDef, type RoadStyle } from '../data/eras';
import {
  isRailTile,
  isTileOccupied,
  isTileUnlocked,
  isWaterTile,
  MAP_SIZE,
} from '../state/engine';
import type { PlacedBuilding, TownshipState } from '../state/types';

export const TILE_W = 88;
export const TILE_H = 44;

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

const SPRITE_FILES = [
  'barn',
  'bakery',
  'feed_mill',
  'cowshed',
  'cottage',
  'house',
  'station',
  'helipad',
  'tree',
  'ship',
  'field_empty',
  'field_wheat',
  'field_corn',
  'train',
  'africa_hut',
  'africa_totem',
  'africa_baobab',
  'africa_barn',
  'africa_bakery',
  'africa_mill',
  'africa_courier',
  'africa_caravan_post',
  'africa_caravan',
  'africa_corral',
  'africa_canoe',
  'meso_ziggurat',
  'meso_house',
  'mil_barracks',
  'mil_watchtower',
  'mil_armory',
  'mil_palisade',
  'spec_town_hall',
  'spec_mine',
  'decor_campfire',
  'decor_well',
] as const;

export class Town25DRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private camX = 0;
  private camY = 120;
  private zoom = 1;
  private dpr = 1;
  private width = 800;
  private height = 600;
  private camAngleIdx = 0;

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

  private sprites = new Map<string, HTMLImageElement>();
  private grassPattern: CanvasPattern | null = null;
  private savannaPattern: CanvasPattern | null = null;
  private waterPattern: CanvasPattern | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: IsoCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas not supported');
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.preloadAssets();
    this.resize();
    this.centerCamera();
    this.bindEvents();
  }

  private preloadAssets(): void {
    for (const key of SPRITE_FILES) {
      const img = new Image();
      img.src = `./sprites/${key}.png?v=3`;
      img.onload = () => {
        this.sprites.set(key, img);
      };
    }

    const grass = new Image();
    grass.src = './sprites/grass_tile.jpg';
    grass.onload = () => {
      this.grassPattern = this.ctx.createPattern(grass, 'repeat');
    };

    const water = new Image();
    water.src = './sprites/water_tile.jpg';
    water.onload = () => {
      this.waterPattern = this.ctx.createPattern(water, 'repeat');
    };

    const savanna = new Image();
    savanna.src = './sprites/savanna_tile.jpg';
    savanna.onload = () => {
      this.savannaPattern = this.ctx.createPattern(savanna, 'repeat');
    };
  }

  public rotateCamera(): void {
    this.camAngleIdx = (this.camAngleIdx + 1) % 4;
    this.centerCamera();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, rect.width || window.innerWidth);
    this.height = Math.max(300, rect.height || window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.clampCamera();
  }

  public centerCamera(): void {
    const c = this.gridToWorld(14.5, 13.5);
    this.zoom = this.width < 600 ? 0.85 : 1.05;
    this.camX = this.width / 2 - c.x * this.zoom;
    this.camY = this.height / 2 - c.y * this.zoom - 20;
    this.clampCamera();
  }

  private clampCamera(): void {
    const c = this.gridToWorld(15, 14);
    const idealX = this.width / 2 - c.x * this.zoom;
    const idealY = this.height / 2 - c.y * this.zoom;
    const maxOffsetX = 950 * this.zoom;
    const maxOffsetY = 580 * this.zoom;
    this.camX = Math.max(idealX - maxOffsetX, Math.min(idealX + maxOffsetX, this.camX));
    this.camY = Math.max(idealY - maxOffsetY, Math.min(idealY + maxOffsetY, this.camY));
  }

  public setDragActionMode(enabled: boolean): void {
    this.dragActionMode = enabled;
  }

  public addFloatingText(gridX: number, gridY: number, text: string, color = '#fef08a'): void {
    const p = this.gridToWorld(gridX, gridY);
    this.floatingTexts.push({
      id: this.floatId++,
      wx: p.x,
      wy: p.y - 28,
      text,
      color,
      createdAt: performance.now(),
    });
  }

  private rotateGrid(gx: number, gy: number): { rx: number; ry: number } {
    const max = MAP_SIZE - 1;
    if (this.camAngleIdx === 1) return { rx: max - gy, ry: gx };
    if (this.camAngleIdx === 2) return { rx: max - gx, ry: max - gy };
    if (this.camAngleIdx === 3) return { rx: gy, ry: max - gx };
    return { rx: gx, ry: gy };
  }

  private unrotateGrid(rx: number, ry: number): { x: number; y: number } {
    const max = MAP_SIZE - 1;
    if (this.camAngleIdx === 1) return { x: ry, y: max - rx };
    if (this.camAngleIdx === 2) return { x: max - rx, y: max - ry };
    if (this.camAngleIdx === 3) return { x: max - ry, y: rx };
    return { x: rx, y: ry };
  }

  public gridToWorld(gx: number, gy: number): { x: number; y: number } {
    const { rx, ry } = this.rotateGrid(gx, gy);
    return {
      x: (rx - ry) * (TILE_W / 2),
      y: (rx + ry) * (TILE_H / 2),
    };
  }

  public screenToGrid(sx: number, sy: number): { x: number; y: number } {
    const wx = (sx - this.camX) / this.zoom;
    const wy = (sy - this.camY) / this.zoom;
    const rx = Math.floor((wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2);
    const ry = Math.floor((wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2);
    return this.unrotateGrid(rx, ry);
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
      this.clampCamera();
    });

    const onUp = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) this.lastPinchDist = 0;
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
    const nextZoom = Math.max(0.5, Math.min(2.0, this.zoom * factor));
    const ratio = nextZoom / this.zoom;
    this.camX = pivotX - (pivotX - this.camX) * ratio;
    this.camY = pivotY - (pivotY - this.camY) * ratio;
    this.zoom = nextZoom;
    this.clampCamera();
  }

  private drawDiamond(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    fill: string | CanvasPattern,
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

  public render(state: TownshipState, opts: RenderOptions, nowMs: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Dark natural backdrop so no neon or bright sky corners ever bleed through
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.translate(this.camX, this.camY);
    ctx.scale(this.zoom, this.zoom);

    const t = nowMs / 1000;
    const era = getEra(state.eraIndex ?? 0);
    const terrainFill =
      era.terrainTexture === 'savanna_tile.jpg'
        ? this.savannaPattern ?? '#c2a655'
        : this.grassPattern ?? '#68b85d';

    // 1a. Infinite surrounding terrain beyond the 32x32 map edges
    ctx.fillStyle = terrainFill;
    ctx.fillRect(-12000, -12000, 24000, 24000);
    if (era.groundTint && era.groundTint !== 'rgba(0,0,0,0)') {
      ctx.fillStyle = era.groundTint;
      ctx.fillRect(-12000, -12000, 24000, 24000);
    }
    ctx.fillStyle = 'rgba(12, 32, 18, 0.42)';
    ctx.fillRect(-12000, -12000, 24000, 24000);

    // 1b. Seamless painterly terrain base across the entire 32x32 diamond (era-aware)
    const topP = this.gridToWorld(0, 0);
    const rightP = this.gridToWorld(MAP_SIZE, 0);
    const botP = this.gridToWorld(MAP_SIZE, MAP_SIZE);
    const leftP = this.gridToWorld(0, MAP_SIZE);

    ctx.beginPath();
    ctx.moveTo(topP.x, topP.y);
    ctx.lineTo(rightP.x, rightP.y);
    ctx.lineTo(botP.x, botP.y);
    ctx.lineTo(leftP.x, leftP.y);
    ctx.closePath();
    ctx.fillStyle = terrainFill;
    ctx.fill();
    if (era.groundTint && era.groundTint !== 'rgba(0,0,0,0)') {
      ctx.fillStyle = era.groundTint;
      ctx.fill();
    }

    // 2. Continuous painterly river (x >= 26) with scrolling water texture & sandy shoreline
    this.drawRiver(ctx, t);

    // 2b. Continuous railway embankment or trade trail (y = 7), river bridge, locked forest tint, and optional build grid
    this.drawRailway(ctx, era);
    this.drawBridge(ctx, era, t);
    const showGrid = Boolean(opts.buildDefId || opts.moveUid);
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        if (isWaterTile(x, y) || isRailTile(x, y)) continue;
        const unlocked = isTileUnlocked(state, x, y);
        if (!unlocked) {
          this.drawDiamond(ctx, x, y, 'rgba(18, 52, 28, 0.38)');
        } else if (showGrid) {
          this.drawDiamond(ctx, x, y, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.22)', 1);
        }
      }
    }

    // 2c. Dashed 4x4 outline around locked expansion squares
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    for (const zone of state.expansions) {
      if (zone.unlocked) continue;
      const p1 = this.gridToWorld(zone.x1, zone.y1);
      const p2 = this.gridToWorld(zone.x2 + 1, zone.y1);
      const p3 = this.gridToWorld(zone.x2 + 1, zone.y2 + 1);
      const p4 = this.gridToWorld(zone.x1, zone.y2 + 1);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();

    // 3. Build / Move preview highlight + live floating ghost sprite
    if (opts.hoverTile && (opts.buildDefId || opts.moveUid)) {
      const { x, y } = opts.hoverTile;
      if (x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE) {
        const valid =
          isTileUnlocked(state, x, y) && !isTileOccupied(state, x, y, opts.moveUid ?? undefined);
        this.drawDiamond(
          ctx,
          x,
          y,
          valid ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)',
          valid ? '#15803d' : '#b91c1c',
          2.5
        );
        const previewDefId =
          opts.buildDefId ?? state.buildings.find((b) => b.uid === opts.moveUid)?.defId ?? null;
        if (previewDefId && previewDefId !== 'road') {
          const previewKey =
            previewDefId === 'field' ? 'field_empty' : this.getSpriteKeyForBuilding(previewDefId, era);
          const bobOffset = Math.sin(t * 5) * 0.08;
          this.drawSpriteAt(ctx, previewKey, x, y - bobOffset, 1.15, valid ? 0.82 : 0.45);
        }
      }
    }

    // 4. Auto-connecting Roads (era-aware style) + living cars/carts
    const roads = state.buildings.filter((b) => b.defId === 'road');
    this.drawRoadNetwork(ctx, roads, era.roadStyle);
    this.drawRoadCars(ctx, roads, t, era.roadStyle);

    // 5. Pier & Illustrated Cargo Ship / Canoe
    this.drawPierAndShip(ctx, state, t, nowMs, era);

    // 6. Collect renderables (station, train, buildings, forest trees) sorted back-to-front
    // and defer signs/badges to overlays so they are never hidden behind trees or buildings
    interface RenderItem {
      depth: number;
      draw: () => void;
    }
    const items: RenderItem[] = [];
    const overlays: Array<() => void> = [];

    // Train / Caravan on y = 7 (in front of station which is drawn at y - 1.5)
    items.push({
      depth: this.rotateGrid(13, 7).rx + this.rotateGrid(13, 7).ry + 0.1,
      draw: () => this.drawTrain(ctx, state, t, nowMs, era),
    });

    // Locked forest wild trees, bushes/rocks & expansion locks
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        if (isWaterTile(x, y) || isRailTile(x, y) || isTileUnlocked(state, x, y)) continue;
        if ((x + y * 3) % 7 === 0) {
          const { rx, ry } = this.rotateGrid(x, y);
          const treeKey = era.spriteOverrides?.tree ?? 'tree';
          items.push({
            depth: rx + ry,
            draw: () => this.drawSpriteAt(ctx, treeKey, x, y, 0.95, 0.8),
          });
        } else if ((x * 5 + y * 2) % 11 === 0) {
          const { rx, ry } = this.rotateGrid(x, y);
          items.push({
            depth: rx + ry - 0.1,
            draw: () => this.drawWildDetail(ctx, x, y, t),
          });
        }
      }
    }

    for (const zone of state.expansions) {
      if (zone.unlocked) continue;
      const cx = Math.floor((zone.x1 + zone.x2) / 2);
      const cy = Math.floor((zone.y1 + zone.y2) / 2);
      overlays.push(() => this.drawExpansionSign(ctx, cx, cy, zone.costCoins));
    }

    // Era Monument at town plaza (15, 10)
    const monPos = this.rotateGrid(15, 10);
    items.push({
      depth: monPos.rx + monPos.ry,
      draw: () => {
        const monKey = era.spriteOverrides?.monument ?? 'house';
        this.drawSpriteAt(ctx, monKey, 15, 10, 1.12);
      },
    });
    overlays.push(() => {
      const mp = this.gridToWorld(15, 10);
      this.drawReadyBubble(ctx, mp.x, mp.y - 96, `${state.monumentStage ?? 0}/3`, t, '#fde68a');
    });

    for (const b of state.buildings) {
      if (b.defId === 'road') continue;
      // Offset station cleanly north of the trail/railway so caravan/train never overlaps it
      const drawY = b.defId === 'station' ? b.y - 1.5 : b.y;
      const { rx, ry } = this.rotateGrid(b.x, drawY);
      items.push({
        depth: rx + ry,
        draw: () => this.drawBuilding(ctx, b, t, nowMs, state, era, overlays),
      });
    }

    items.sort((a, b) => a.depth - b.depth);
    for (const it of items) {
      it.draw();
    }
    for (const ov of overlays) {
      ov();
    }

    // 8. Flying Messenger Eagle (ancient eras) or Helicopter (modern eras)
    if (state.heliFlightUntil && state.heliFlightUntil > nowMs) {
      const progress = 1 - (state.heliFlightUntil - nowMs) / 4500;
      const helipad = state.buildings.find((b) => b.defId === 'helipad');
      const origin = helipad ? this.gridToWorld(helipad.x, helipad.y) : { x: 0, y: 0 };
      const hx = origin.x + Math.sin(progress * Math.PI) * 220;
      const hy = origin.y - 45 - Math.sin(progress * Math.PI) * 130;
      this.drawFlyingHelicopter(ctx, hx, hy, t, era);
    }

    // 9. Floating texts
    const alive: FloatingText[] = [];
    const perfNow = performance.now();
    for (const ft of this.floatingTexts) {
      const age = (perfNow - ft.createdAt) / 1100;
      if (age >= 1) continue;
      alive.push(ft);
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(ft.text, ft.wx, ft.wy - age * 34);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.wx, ft.wy - age * 34);
      ctx.restore();
    }
    this.floatingTexts = alive;

    // 10. Atmospheric polish: drifting cloud shadows & flying bird flock
    this.drawAtmosphere(ctx, t);

    ctx.restore();

    // Soft warm sunlight vignette in screen space
    const vig = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      Math.min(this.width, this.height) * 0.35,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.78
    );
    vig.addColorStop(0, 'rgba(255, 248, 220, 0.04)');
    vig.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  private drawRailway(ctx: CanvasRenderingContext2D, era: EraDef): void {
    const pStart = this.gridToWorld(-24, 7.5);
    const pEnd = this.gridToWorld(25.8, 7.5);
    ctx.save();
    ctx.lineCap = 'butt';

    if (era.index < 5) {
      // Ancient caravan trade trail (sand/earth path with stone markers, no steel rails)
      ctx.strokeStyle = '#a6864f';
      ctx.lineWidth = 32;
      ctx.beginPath();
      ctx.moveTo(pStart.x, pStart.y);
      ctx.lineTo(pEnd.x, pEnd.y);
      ctx.stroke();

      ctx.strokeStyle = '#c8a870';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(pStart.x, pStart.y);
      ctx.lineTo(pEnd.x, pEnd.y);
      ctx.stroke();

      ctx.fillStyle = '#78716c';
      for (let x = -22; x < 25; x += 2.2) {
        const m1 = this.gridToWorld(x, 7.12);
        const m2 = this.gridToWorld(x + 1.1, 7.88);
        ctx.beginPath();
        ctx.arc(m1.x, m1.y, 2.8, 0, Math.PI * 2);
        ctx.arc(m2.x, m2.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Continuous gravel embankment
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();

    ctx.strokeStyle = '#a8a29e';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();

    // Wooden sleepers
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 3.5;
    for (let x = -23.8; x < 25.6; x += 0.36) {
      const a = this.gridToWorld(x, 7.22);
      const b = this.gridToWorld(x, 7.78);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Twin gleaming steel rails
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 2.4;
    for (const yOff of [7.34, 7.66]) {
      const ra = this.gridToWorld(-24, yOff);
      const rb = this.gridToWorld(25.8, yOff);
      ctx.beginPath();
      ctx.moveTo(ra.x, ra.y);
      ctx.lineTo(rb.x, rb.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBridge(ctx: CanvasRenderingContext2D, era: EraDef, t: number): void {
    const startX = 25.6;
    const endX = 46;
    const pStart = this.gridToWorld(startX, 7.5);
    const pEnd = this.gridToWorld(endX, 7.5);
    const isAncient = era.index < 5;

    ctx.save();
    // Pilings sunk into the river with animated water ripples
    for (let px = 27; px <= 44; px += 2.8) {
      const p = this.gridToWorld(px, 7.6);
      const ripple = Math.sin(t * 3 + px) * 1.5;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18, 12 + ripple, 5 + ripple * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isAncient ? '#5c3a21' : '#475569';
      ctx.fillRect(p.x - 5, p.y + 4, 10, 15);
    }

    // Bridge shadow on water
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y + 8);
    ctx.lineTo(pEnd.x, pEnd.y + 8);
    ctx.stroke();

    // Bridge deck
    ctx.strokeStyle = isAncient ? '#8b5a2b' : '#64748b';
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();

    ctx.strokeStyle = isAncient ? '#a16207' : '#94a3b8';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();

    if (isAncient) {
      // Wooden cross-planks
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      for (let x = startX + 0.3; x < endX; x += 0.45) {
        const a = this.gridToWorld(x, 7.22);
        const b = this.gridToWorld(x, 7.78);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else {
      // Steel rails continuing across the railway bridge
      ctx.strokeStyle = '#57534e';
      ctx.lineWidth = 3;
      for (let x = startX + 0.2; x < endX; x += 0.4) {
        const a = this.gridToWorld(x, 7.25);
        const b = this.gridToWorld(x, 7.75);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 2.4;
      for (const yOff of [7.34, 7.66]) {
        const ra = this.gridToWorld(startX, yOff);
        const rb = this.gridToWorld(endX, yOff);
        ctx.beginPath();
        ctx.moveTo(ra.x, ra.y);
        ctx.lineTo(rb.x, rb.y);
        ctx.stroke();
      }
    }

    // Side railings
    ctx.strokeStyle = isAncient ? '#451a03' : '#334155';
    ctx.lineWidth = 2.6;
    for (const yOff of [7.15, 7.85]) {
      const ra = this.gridToWorld(startX, yOff);
      const rb = this.gridToWorld(endX, yOff);
      ctx.beginPath();
      ctx.moveTo(ra.x, ra.y - 4);
      ctx.lineTo(rb.x, rb.y - 4);
      ctx.stroke();
    }

    // Stone abutment at shore x = 25.6
    const abut = this.gridToWorld(25.6, 7.5);
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.roundRect(abut.x - 14, abut.y - 10, 28, 20, 4);
    ctx.fill();
    ctx.restore();
  }

  private drawRiver(ctx: CanvasRenderingContext2D, t: number): void {
    const rTopLeft = this.gridToWorld(26, -80);
    const rTopRight = this.gridToWorld(MAP_SIZE + 80, -80);
    const rBotRight = this.gridToWorld(MAP_SIZE + 80, MAP_SIZE + 80);
    const rBotLeft = this.gridToWorld(26, MAP_SIZE + 80);

    ctx.save();

    // Continuous river water polygon extending infinitely past screen edges
    ctx.beginPath();
    ctx.moveTo(rTopLeft.x, rTopLeft.y);
    ctx.lineTo(rTopRight.x, rTopRight.y);
    ctx.lineTo(rBotRight.x, rBotRight.y);
    ctx.lineTo(rBotLeft.x, rBotLeft.y);
    ctx.closePath();

    if (this.waterPattern) {
      ctx.save();
      ctx.clip();
      const shiftX = (t * 8) % 512;
      const shiftY = (t * 14) % 512;
      ctx.translate(shiftX, shiftY);
      ctx.fillStyle = this.waterPattern;
      ctx.fillRect(-12000 - shiftX, -12000 - shiftY, 24000, 24000);
      ctx.restore();
    } else {
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
    }

    // Layered soft shoreline along x = 26: sand -> shallow turquoise -> longitudinal foam line
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d6b97b';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(rTopLeft.x, rTopLeft.y);
    ctx.lineTo(rBotLeft.x, rBotLeft.y);
    ctx.stroke();

    const sTop = this.gridToWorld(26.25, -80);
    const sBot = this.gridToWorld(26.25, MAP_SIZE + 80);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(sTop.x, sTop.y);
    ctx.lineTo(sBot.x, sBot.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = -80; y <= MAP_SIZE + 80; y += 1.5) {
      const wave = Math.sin(t * 2.2 + y * 0.7) * 0.08;
      const fp = this.gridToWorld(26.32 + wave, y);
      if (y === -80) ctx.moveTo(fp.x, fp.y);
      else ctx.lineTo(fp.x, fp.y);
    }
    ctx.stroke();

    // Shoreline rocks & swaying reeds along bank (skip bridge & pier zones)
    for (let y = 1; y < MAP_SIZE - 1; y += 2) {
      if ((y >= 6 && y <= 9) || (y >= 15 && y <= 17)) continue;
      const bp = this.gridToWorld(25.85, y + 0.3);
      if (y % 4 === 1) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(bp.x, bp.y + 3, 9, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78716c';
        ctx.beginPath();
        ctx.ellipse(bp.x - 2, bp.y, 7, 4.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.ellipse(bp.x + 4, bp.y + 1, 4.5, 3, 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const sway = Math.sin(t * 2.2 + y) * 2.5;
        ctx.strokeStyle = '#3f6212';
        ctx.lineWidth = 2;
        for (const ox of [-4, 0, 4]) {
          ctx.beginPath();
          ctx.moveTo(bp.x + ox, bp.y + 3);
          ctx.lineTo(bp.x + ox + sway, bp.y - 10);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  private drawRoadNetwork(ctx: CanvasRenderingContext2D, roads: PlacedBuilding[], style: RoadStyle): void {
    const roadSet = new Set(roads.map((r) => `${r.x},${r.y}`));
    const palette =
      style === 'trail'
        ? { curb: '#a16207', surface: '#854d0e', line: 'rgba(254, 243, 199, 0.35)' }
        : style === 'clay'
        ? { curb: '#d97706', surface: '#b45309', line: 'rgba(254, 243, 199, 0.5)' }
        : style === 'stone' || style === 'cobble'
        ? { curb: '#94a3b8', surface: '#64748b', line: 'rgba(241, 245, 249, 0.6)' }
        : style === 'smart'
        ? { curb: '#38bdf8', surface: '#334155', line: 'rgba(125, 211, 252, 0.9)' }
        : { curb: '#e2e8f0', surface: '#475569', line: 'rgba(254, 249, 195, 0.9)' };

    const getCenter = (gx: number, gy: number) => {
      const p = this.gridToWorld(gx, gy);
      return { x: p.x, y: p.y + TILE_H / 2 };
    };

    const getEdgeMid = (gx: number, gy: number, nx: number, ny: number) => {
      const c1 = getCenter(gx, gy);
      const c2 = getCenter(nx, ny);
      return { x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 };
    };

    // Pass 1: Sleek continuous curb
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of roads) {
      const c = getCenter(r.x, r.y);
      ctx.fillStyle = palette.curb;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 17, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = palette.curb;
      ctx.lineWidth = 24;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (roadSet.has(`${r.x + dx},${r.y + dy}`)) {
          const mid = getEdgeMid(r.x, r.y, r.x + dx, r.y + dy);
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(mid.x, mid.y);
          ctx.stroke();
        }
      }
    }

    // Pass 2: Smooth road surface
    for (const r of roads) {
      const c = getCenter(r.x, r.y);
      ctx.fillStyle = palette.surface;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 12, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 17;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (roadSet.has(`${r.x + dx},${r.y + dy}`)) {
          const mid = getEdgeMid(r.x, r.y, r.x + dx, r.y + dy);
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(mid.x, mid.y);
          ctx.stroke();
        }
      }
    }

    // Pass 3: Center lines only for modern/paved roads (omit on ancient dirt/clay trails)
    if (style !== 'trail' && style !== 'clay') {
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      for (const r of roads) {
        const c = getCenter(r.x, r.y);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (roadSet.has(`${r.x + dx},${r.y + dy}`)) {
            const mid = getEdgeMid(r.x, r.y, r.x + dx, r.y + dy);
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(mid.x, mid.y);
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private drawRoadCars(ctx: CanvasRenderingContext2D, roads: PlacedBuilding[], t: number, style: RoadStyle): void {
    if (roads.length < 2) return;
    const roadSet = new Map(roads.map((r) => [`${r.x},${r.y}`, r]));
    const pairs: Array<[PlacedBuilding, PlacedBuilding]> = [];
    for (const r of roads) {
      const next = roadSet.get(`${r.x + 1},${r.y}`) ?? roadSet.get(`${r.x},${r.y + 1}`);
      if (next) pairs.push([r, next]);
    }
    if (pairs.length === 0) return;

    const isWalkers = style === 'trail' || style === 'clay' || style === 'stone' || style === 'cobble';
    const tunicColors = ['#d97706', '#059669', '#dc2626', '#2563eb'];
    const count = Math.min(4, pairs.length);

    for (let i = 0; i < count; i++) {
      const [a, b] = pairs[(i * 2) % pairs.length];
      const ping = Math.abs(((t * 0.45 + i * 0.37) % 2) - 1);
      const gx = a.x + (b.x - a.x) * ping;
      const gy = a.y + (b.y - a.y) * ping;
      const p = this.gridToWorld(gx, gy);
      const cy = p.y + TILE_H * 0.5;
      ctx.save();
      if (isWalkers) {
        const stepBob = Math.abs(Math.sin(t * 7 + i * 2)) * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(p.x, cy + 2, 4, 2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = tunicColors[i % tunicColors.length];
        ctx.beginPath();
        ctx.roundRect(p.x - 2.5, cy - 8 - stepBob, 5, 7, 2);
        ctx.fill();

        ctx.fillStyle = '#fed7aa';
        ctx.beginPath();
        ctx.arc(p.x, cy - 10.5 - stepBob, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = tunicColors[i % tunicColors.length];
        ctx.beginPath();
        ctx.roundRect(p.x - 7, cy - 5, 14, 8, 3);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(p.x - 3.5, cy - 3.5, 7, 3.5);
      }
      ctx.restore();
    }
  }

  private drawPierAndShip(ctx: CanvasRenderingContext2D, state: TownshipState, t: number, nowMs: number, era: EraDef): void {
    // Isometric wooden pier on pilings extending into water at (25.4..26.8, 16)
    const pShore = this.gridToWorld(25.4, 16);
    const pTip = this.gridToWorld(26.8, 16);
    ctx.save();
    for (const px of [25.8, 26.3, 26.8]) {
      const post = this.gridToWorld(px, 16);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(post.x - 3, post.y + 4, 6, 12);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(post.x, post.y + 15, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pShore.x, pShore.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.stroke();

    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(pShore.x, pShore.y);
    ctx.lineTo(pTip.x, pTip.y);
    ctx.stroke();
    ctx.restore();

    let sx = 27.4;
    let sy = 16;
    if (state.ship?.status === 'sailing' && state.ship.returnAt) {
      const frac = 1 - Math.max(0, state.ship.returnAt - nowMs) / 180_000;
      sy = 16 + Math.sin(frac * Math.PI) * 14;
      sx = 27.6 + Math.sin(frac * Math.PI) * 2;
    }

    const sp = this.gridToWorld(sx, sy);
    const bob = Math.sin(t * 2.4) * 3;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y + TILE_H * 0.52, 42, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const shipKey = era.spriteOverrides?.ship ?? 'ship';
    const shipImg = this.sprites.get(shipKey);
    if (shipImg) {
      const w = 135;
      const h = (shipImg.height / shipImg.width) * w;
      ctx.drawImage(shipImg, sp.x - w / 2, sp.y + TILE_H * 0.5 - h * 0.72 + bob, w, h);
    }
  }

  private drawWildDetail(ctx: CanvasRenderingContext2D, gx: number, gy: number, t: number): void {
    const p = this.gridToWorld(gx, gy);
    const cx = p.x;
    const cy = p.y + TILE_H * 0.55;
    ctx.save();
    if ((gx + gy) % 2 === 0) {
      const sway = Math.sin(t * 1.8 + gx) * 1.2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.arc(cx - 5 + sway, cy - 2, 7, 0, Math.PI * 2);
      ctx.arc(cx + 5 + sway, cy - 1, 6, 0, Math.PI * 2);
      ctx.arc(cx + sway, cy - 6, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 8, 5, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawAtmosphere(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    // 3 soft drifting cloud shadows across the valley
    for (let i = 0; i < 3; i++) {
      const cx = (((t * 18 + i * 520) % 2200) - 1100);
      const cy = 220 + i * 240;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.055)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 170, 68, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + 90, cy + 16, 110, 48, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small flock of birds gliding over the landscape
    const fx = (((t * 32) % 2000) - 1000);
    const fy = 180 + Math.sin(t * 0.4) * 90;
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (let b = 0; b < 4; b++) {
      const bx = fx - b * 22;
      const by = fy + (b % 2 === 0 ? -b * 8 : b * 7);
      const flap = Math.sin(t * 9 + b * 1.4) * 3.5;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by - flap);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + 6, by - flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTrain(ctx: CanvasRenderingContext2D, state: TownshipState, t: number, nowMs: number, era: EraDef): void {
    let trainX = 12.2;
    if (state.train.status === 'traveling' && state.train.returnAt) {
      const frac = 1 - Math.max(0, state.train.returnAt - nowMs) / 75000;
      if (frac < 0.25) trainX = 12.2 + frac * 4 * 14;
      else if (frac > 0.75) trainX = -3 + (frac - 0.75) * 4 * 15.2;
      else return;
    }

    const p = this.gridToWorld(trainX, 7.5);
    const trainKey = era.spriteOverrides?.train ?? 'train';
    const trainImg = this.sprites.get(trainKey);
    ctx.save();
    if (trainImg) {
      const w = trainKey === 'africa_caravan' ? 120 : 138;
      const h = (trainImg.height / trainImg.width) * w;
      ctx.drawImage(trainImg, p.x - w / 2, p.y - h * 0.76, w, h);
    }

    // Steam puff only for steam/modern train, not ancient caravan
    if (trainKey !== 'africa_caravan') {
      const puff = (t * 16) % 18;
      ctx.globalAlpha = Math.max(0.1, 1 - puff / 18);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x + 20, p.y - 38 - puff, 5 + puff * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawExpansionSign(ctx: CanvasRenderingContext2D, gx: number, gy: number, cost: number): void {
    const p = this.gridToWorld(gx, gy);
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x - 32, p.y + 4, 64, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🔒 ${cost}`, p.x, p.y + 16);
    ctx.restore();
  }

  private drawSpriteAt(
    ctx: CanvasRenderingContext2D,
    spriteKey: string,
    gx: number,
    gy: number,
    scale = 1.35,
    alpha = 1
  ): void {
    const img = this.sprites.get(spriteKey);
    const p = this.gridToWorld(gx, gy);
    const anchorMul = spriteKey === 'cowshed' ? 0.90 : spriteKey === 'helipad' ? 0.96 : 0.94;
    const groundY = p.y + TILE_H * anchorMul;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Subtle courtyard pad for major buildings so they sit firmly planted
    if (spriteKey !== 'tree' && spriteKey !== 'cowshed' && !spriteKey.startsWith('field_')) {
      ctx.fillStyle = 'rgba(217, 179, 130, 0.34)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + TILE_H * 0.56, TILE_W * 0.38, TILE_H * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft radial contact shadow directly beneath building base
    const rx = TILE_W * 0.42 * scale * 0.72;
    const ry = TILE_H * 0.36 * scale * 0.72;
    const cy = p.y + TILE_H * 0.62;
    const grad = ctx.createRadialGradient(p.x, cy, rx * 0.15, p.x, cy, rx);
    grad.addColorStop(0, 'rgba(15, 35, 18, 0.38)');
    grad.addColorStop(1, 'rgba(15, 35, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      let drawW = TILE_W * scale;
      let drawH = (img.height / img.width) * drawW;
      const maxH = TILE_W * scale * 1.38;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = (img.width / img.height) * drawH;
      }
      ctx.drawImage(img, p.x - drawW / 2, groundY - drawH, drawW, drawH);
    }
    ctx.restore();
  }

  private getSpriteKeyForBuilding(defId: string, era: EraDef): string {
    if (defId === 'barn') return era.spriteOverrides?.barn ?? 'barn';
    if (defId === 'bakery' || defId === 'pizzeria' || defId === 'chocolatier') {
      return era.spriteOverrides?.bakery ?? 'bakery';
    }
    if (defId === 'feed_mill' || defId === 'dairy' || defId === 'sugar_factory' || defId === 'textile' || defId === 'windmill') {
      return era.spriteOverrides?.feed_mill ?? 'feed_mill';
    }
    if (defId === 'cowshed' || defId === 'chicken_coop' || defId === 'sheep_farm' || defId === 'apiary') {
      return era.spriteOverrides?.cowshed ?? 'cowshed';
    }
    if (defId === 'cottage') return era.spriteOverrides?.cottage ?? 'cottage';
    if (defId === 'house' || defId === 'townhouse' || defId === 'villa' || defId === 'apartment' || defId === 'mansion' || defId === 'cafe' || defId === 'grocery' || defId === 'school' || defId === 'post_office' || defId === 'cinema' || defId === 'fire_station' || defId === 'police_station' || defId === 'hospital' || defId === 'university') {
      return era.spriteOverrides?.house ?? 'house';
    }
    if (defId === 'station') return era.spriteOverrides?.station ?? 'station';
    if (defId === 'helipad') return era.spriteOverrides?.helipad ?? 'helipad';
    if (defId === 'tree') return era.spriteOverrides?.tree ?? 'tree';
    if (defId === 'barracks' || defId === 'war_camp') return 'mil_barracks';
    if (defId === 'watchtower') return 'mil_watchtower';
    if (defId === 'armory' || defId === 'siege_workshop') return 'mil_armory';
    if (defId === 'palisade' || defId === 'defense_fort' || defId === 'stone_wall' || defId === 'fence') return 'mil_palisade';
    if (defId === 'town_hall' || defId === 'academy' || defId === 'city_market' || defId === 'house_of_luck' || defId === 'zoo') return 'spec_town_hall';
    if (defId === 'mine' || defId === 'foundry' || defId === 'laboratory') return 'spec_mine';
    if (defId === 'campfire' || defId === 'lamp_post') return 'decor_campfire';
    if (defId === 'well' || defId === 'park') return 'decor_well';
    return 'cottage';
  }

  private drawBuilding(
    ctx: CanvasRenderingContext2D,
    b: PlacedBuilding,
    t: number,
    nowMs: number,
    state: TownshipState,
    era: EraDef,
    overlays: Array<() => void>
  ): void {
    const def = BUILDINGS[b.defId];
    if (!def) return;
    const p = this.gridToWorld(b.x, b.y);

    // Illustrated Fields
    if (b.defId === 'field' && b.field) {
      if (!b.field.cropId) {
        this.drawSpriteAt(ctx, 'field_empty', b.x, b.y, 1.08);
        return;
      }

      const crop = CROPS.find((c) => c.id === b.field!.cropId);
      const total = (crop?.growTimeSec ?? 15) * 1000;
      const progress = b.field.readyAt
        ? Math.min(1, Math.max(0.1, 1 - (b.field.readyAt - nowMs) / total))
        : 1;
      const ready = progress >= 1;

      if (ready) {
        const cropSprite =
          crop?.id === 'corn' || crop?.id === 'carrot' || crop?.id === 'potato'
            ? 'field_corn'
            : 'field_wheat';
        this.drawSpriteAt(ctx, cropSprite, b.x, b.y, 1.12);

        if (crop?.id === 'strawberry' || crop?.id === 'tomato') {
          ctx.fillStyle = '#ef4444';
          for (const [ox, oy] of [[-12, 16], [8, 12], [-2, 24], [14, 22]]) {
            ctx.beginPath();
            ctx.arc(p.x + ox, p.y + oy, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(p.x + 16, p.y + 4 + Math.sin(t * 5) * 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        this.drawSpriteAt(ctx, 'field_empty', b.x, b.y, 1.08);
        ctx.save();
        ctx.fillStyle = progress < 0.45 ? '#86efac' : '#22c55e';
        const count = progress < 0.45 ? 4 : 6;
        for (let s = 0; s < count; s++) {
          const sx = p.x - 14 + (s % 3) * 14;
          const sy = p.y + 16 + Math.floor(s / 3) * 9;
          ctx.beginPath();
          ctx.arc(sx, sy, progress < 0.45 ? 3 : 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - 16, p.y + TILE_H - 7, 32, 5);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(p.x - 16, p.y + TILE_H - 7, 32 * progress, 5);
        ctx.restore();
      }
      return;
    }

    // Park fountain
    if (b.defId === 'park') {
      this.drawDiamond(ctx, b.x, b.y, '#86efac', '#16a34a', 1.5);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 22, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const splash = Math.abs(Math.sin(t * 4)) * 8;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y + 13 - splash, 3.5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Draw high-res 2.5D illustrated sprite
    const spriteKey = this.getSpriteKeyForBuilding(b.defId, era);
    const scale =
      b.defId === 'station'
        ? 1.32
        : b.defId === 'barn'
        ? 1.24
        : b.defId === 'cowshed' || b.defId === 'chicken_coop' || b.defId === 'sheep_farm' || b.defId === 'apiary'
        ? 1.28
        : b.defId === 'bakery' || b.defId === 'feed_mill' || def.kind === 'factory'
        ? 1.16
        : b.defId === 'cottage' || b.defId === 'house'
        ? 1.10
        : b.defId === 'helipad'
        ? 1.16
        : b.defId === 'tree'
        ? 0.95
        : def.kind === 'community' || b.defId === 'apartment'
        ? 1.22
        : 1.15;

    const drawY = b.defId === 'station' ? b.y - 1.5 : b.y;
    this.drawSpriteAt(ctx, spriteKey, b.x, drawY, scale);

    // Active factory smoke puffs
    if (b.factory && b.factory.queue.length > 0) {
      const smokeY = (t * 22) % 24;
      ctx.save();
      ctx.globalAlpha = Math.max(0.1, 1 - smokeY / 24);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x + 14, p.y - 44 - smokeY, 5 + smokeY * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ready product bubbles (deferred to overlays so never hidden behind nearby buildings)
    if (b.factory && b.factory.finished.length > 0) {
      const item = ITEMS[b.factory.finished[0]];
      overlays.push(() => this.drawReadyBubble(ctx, p.x, p.y - 52, item?.icon ?? '✅', t));
    } else if (b.animalFarm && b.animalFarm.slots.some((s) => s.state === 'ready')) {
      overlays.push(() => this.drawReadyBubble(ctx, p.x, p.y - 44, '✨', t));
    } else if (b.defId === 'helipad') {
      const readyCount = state.orders.filter(
        (o) =>
          o.cooldownUntil === null &&
          Object.entries(o.items).every(([id, qty]) => (state.inventory[id] || 0) >= qty)
      ).length;
      if (readyCount > 0) {
        overlays.push(() => this.drawReadyBubble(ctx, p.x, p.y - 44, `${readyCount}`, t, '#22c55e'));
      }
    }
  }

  private drawReadyBubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    t: number,
    bg = '#fef08a'
  ): void {
    const bob = Math.sin(t * 4) * 3.5;
    ctx.save();
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + bob, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + bob + 1);
    ctx.restore();
  }

  private drawFlyingHelicopter(ctx: CanvasRenderingContext2D, hx: number, hy: number, t: number, era: EraDef): void {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 48, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (era.index < 5) {
      // Messenger eagle/falcon for ancient eras
      const flap = Math.sin(t * 14) * 9;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - 18, hy - flap);
      ctx.quadraticCurveTo(hx - 7, hy - 8, hx, hy);
      ctx.quadraticCurveTo(hx + 7, hy - 8, hx + 18, hy - flap);
      ctx.stroke();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 1, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(hx + 6, hy - 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    const bladeW = 24 * Math.cos(t * 28);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - bladeW, hy - 12);
    ctx.lineTo(hx + bladeW, hy - 12);
    ctx.stroke();
    ctx.restore();
  }
}
