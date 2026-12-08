import * as THREE from 'three';
import { BUILDINGS, CROPS, ITEMS } from '../data/catalog';
import {
  isRailTile,
  isTileOccupied,
  isTileUnlocked,
  isWaterTile,
  MAP_SIZE,
} from '../state/engine';
import type { PlacedBuilding, TownshipState } from '../state/types';

export interface FloatingText {
  id: number;
  wx: number;
  wy: number;
  wz: number;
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

const HALF = MAP_SIZE / 2;
function gridTo3D(gx: number, gy: number): { x: number; z: number } {
  return { x: gx - HALF + 0.5, z: gy - HALF + 0.5 };
}

export class Town3DRenderer {
  private canvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;

  private width = 800;
  private height = 600;
  private dpr = 1;
  private frustumSize = 15;
  private camAngleIdx = 0;
  private target = new THREE.Vector3(0, 0, 0);
  private camDist = 26;

  private groundGroup = new THREE.Group();
  private buildingsGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private previewMesh: THREE.Mesh;

  private buildingMeshes = new Map<string, { sig: string; group: THREE.Group }>();
  private groundSig = '';

  private waterMesh!: THREE.Mesh;
  private trainGroup = new THREE.Group();
  private shipGroup = new THREE.Group();
  private heliGroup = new THREE.Group();
  private heliRotor!: THREE.Mesh;
  private carMeshes: THREE.Group[] = [];
  private smokePuffs: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private windmillBlades: THREE.Object3D[] = [];
  private wanderingAnimals: { mesh: THREE.Object3D; cx: number; cz: number; phase: number }[] = [];

  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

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
    this.callbacks = callbacks;

    // Create 2D overlay canvas for sharp Retina badges & floating texts
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.className = 'ts-overlay-canvas';
    canvas.parentElement?.appendChild(this.overlayCanvas);
    this.overlayCtx = this.overlayCanvas.getContext('2d')!;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#93c5fd');
    this.scene.fog = new THREE.Fog('#bae6fd', 32, 62);

    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 120);
    this.setupLights();

    this.scene.add(this.groundGroup);
    this.scene.add(this.buildingsGroup);
    this.scene.add(this.dynamicGroup);

    // Build preview highlight tile
    this.previewMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.08, 0.96),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55 })
    );
    this.previewMesh.visible = false;
    this.scene.add(this.previewMesh);

    this.buildDynamicProps();
    this.resize();
    this.centerCamera();
    this.bindEvents();
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 1.55);
    sun.position.set(18, 28, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 75;
    const d = 20;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xbae6fd, 0.35);
    fill.position.set(-14, 12, -14);
    this.scene.add(fill);
  }

  private buildDynamicProps(): void {
    // 3D Steam Locomotive + Wagons
    const loco = new THREE.Group();
    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.72, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );
    boiler.rotation.z = Math.PI / 2;
    boiler.position.set(0.05, 0.32, 0);
    boiler.castShadow = true;
    loco.add(boiler);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.45, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 })
    );
    cab.position.set(-0.24, 0.38, 0);
    cab.castShadow = true;
    loco.add(cab);

    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.06, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
    );
    funnel.position.set(0.26, 0.56, 0);
    loco.add(funnel);
    this.trainGroup.add(loco);
    this.dynamicGroup.add(this.trainGroup);

    // 3D Cargo Ship
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.42, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 })
    );
    hull.position.y = 0.22;
    hull.castShadow = true;
    this.shipGroup.add(hull);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
    );
    deck.position.y = 0.46;
    this.shipGroup.add(deck);

    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.45, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    bridge.position.set(0, 0.72, -0.55);
    bridge.castShadow = true;
    this.shipGroup.add(bridge);

    const cargo1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.32, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
    );
    cargo1.position.set(0, 0.66, 0.35);
    this.shipGroup.add(cargo1);
    this.dynamicGroup.add(this.shipGroup);

    // 3D Flying Helicopter
    const heliBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
    );
    heliBody.scale.set(1.4, 0.85, 0.9);
    heliBody.castShadow = true;
    this.heliGroup.add(heliBody);

    const heliTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.08, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd97706 })
    );
    heliTail.position.set(-0.42, 0.04, 0);
    this.heliGroup.add(heliTail);

    this.heliRotor = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.03, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    this.heliRotor.position.y = 0.28;
    this.heliGroup.add(this.heliRotor);
    this.heliGroup.visible = false;
    this.dynamicGroup.add(this.heliGroup);

    // 3 small 3D cars for roads
    const carColors = [0xef4444, 0xfacc15, 0x3b82f6];
    for (const col of carColors) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.2),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      body.position.y = 0.11;
      body.castShadow = true;
      car.add(body);
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.1, 0.17),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2 })
      );
      top.position.y = 0.21;
      car.add(top);
      car.visible = false;
      this.carMeshes.push(car);
      this.dynamicGroup.add(car);
    }
  }

  public rotateCamera(): void {
    this.camAngleIdx = (this.camAngleIdx + 1) % 4;
    this.updateCameraTransform();
  }

  public centerCamera(): void {
    const c = gridTo3D(14.5, 13.5);
    this.target.set(c.x, 0, c.z);
    this.frustumSize = 14;
    this.updateCameraTransform();
  }

  private updateCameraTransform(): void {
    const aspect = this.width / this.height;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();

    const angles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
    const theta = angles[this.camAngleIdx];
    this.camera.position.set(
      this.target.x + Math.cos(theta) * this.camDist,
      this.camDist * 0.85,
      this.target.z + Math.sin(theta) * this.camDist
    );
    this.camera.lookAt(this.target);
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, rect.width || window.innerWidth);
    this.height = Math.max(300, rect.height || window.innerHeight);

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);

    this.overlayCanvas.width = Math.floor(this.width * this.dpr);
    this.overlayCanvas.height = Math.floor(this.height * this.dpr);
    this.overlayCanvas.style.width = `${this.width}px`;
    this.overlayCanvas.style.height = `${this.height}px`;

    this.updateCameraTransform();
  }

  public setDragActionMode(enabled: boolean): void {
    this.dragActionMode = enabled;
  }

  public addFloatingText(gridX: number, gridY: number, text: string, color = '#fef08a'): void {
    const p = gridTo3D(gridX, gridY);
    this.floatingTexts.push({
      id: this.floatId++,
      wx: p.x,
      wy: 1.4,
      wz: p.z,
      text,
      color,
      createdAt: performance.now(),
    });
  }

  private screenToGrid(sx: number, sy: number): { x: number; y: number } {
    const ndc = new THREE.Vector2((sx / this.width) * 2 - 1, -(sy / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return {
        x: Math.floor(hit.x + HALF),
        y: Math.floor(hit.z + HALF),
      };
    }
    return { x: -1, y: -1 };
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
          this.frustumSize = Math.max(7, Math.min(28, this.frustumSize * (this.lastPinchDist / dist)));
          this.updateCameraTransform();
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

      // Pan along camera ground right/forward vectors
      const scale = (this.frustumSize / this.height) * 1.15;
      const right = new THREE.Vector3();
      this.camera.getWorldDirection(right);
      right.y = 0;
      right.normalize();
      const side = new THREE.Vector3(-right.z, 0, right.x);
      this.target.addScaledVector(side, -dx * scale);
      this.target.addScaledVector(right, dy * scale);
      this.target.x = Math.max(-HALF + 2, Math.min(HALF - 2, this.target.x));
      this.target.z = Math.max(-HALF + 2, Math.min(HALF - 2, this.target.z));
      this.updateCameraTransform();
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
        const factor = e.deltaY < 0 ? 0.9 : 1.1;
        this.frustumSize = Math.max(7, Math.min(28, this.frustumSize * factor));
        this.updateCameraTransform();
      },
      { passive: false }
    );
  }

  private rebuildGround(state: TownshipState): void {
    const sig = state.expansions.map((z) => (z.unlocked ? '1' : '0')).join('');
    if (sig === this.groundSig) return;
    this.groundSig = sig;
    this.groundGroup.clear();

    // Base grass/forest instanced boxes for 32x32
    const tileGeo = new THREE.BoxGeometry(0.98, 0.24, 0.98);
    const grassMatA = new THREE.MeshStandardMaterial({ color: 0x74c67a, roughness: 0.9 });
    const grassMatB = new THREE.MeshStandardMaterial({ color: 0x65b96b, roughness: 0.9 });
    const lockedMat = new THREE.MeshStandardMaterial({ color: 0x3b6647, roughness: 0.95 });
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 });
    const railBedMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.95 });

    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const lockMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });

    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        if (isWaterTile(x, y)) continue;
        const p = gridTo3D(x, y);
        const unlocked = isTileUnlocked(state, x, y);
        const isRail = isRailTile(x, y);

        const mat = isRail
          ? railBedMat
          : x === 25 && unlocked
          ? sandMat
          : unlocked
          ? (x + y) % 2 === 0
            ? grassMatA
            : grassMatB
          : lockedMat;

        const tile = new THREE.Mesh(tileGeo, mat);
        tile.position.set(p.x, unlocked ? -0.12 : -0.08, p.z);
        tile.receiveShadow = true;
        this.groundGroup.add(tile);

        if (isRail) {
          const tie = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.04, 0.72),
            new THREE.MeshStandardMaterial({ color: 0x451a03 })
          );
          tie.position.set(p.x, 0.02, p.z);
          this.groundGroup.add(tie);
        } else if (!unlocked && (x + y * 3) % 5 === 0) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.25, 6), treeTrunkMat);
          trunk.position.set(p.x, 0.14, p.z);
          trunk.castShadow = true;
          this.groundGroup.add(trunk);

          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 6), treeLeafMat);
          cone.position.set(p.x, 0.5, p.z);
          cone.castShadow = true;
          this.groundGroup.add(cone);
        }
      }
    }

    // Steel rails along y = 7
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
    for (const zOff of [-0.22, 0.22]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(26, 0.04, 0.06), railMat);
      const rp = gridTo3D(12.5, 7);
      rail.position.set(rp.x, 0.05, rp.z + zOff);
      this.groundGroup.add(rail);
    }

    // Lock markers on locked expansion centers
    for (const zone of state.expansions) {
      if (zone.unlocked) continue;
      const cx = (zone.x1 + zone.x2) / 2;
      const cy = (zone.y1 + zone.y2) / 2;
      const p = gridTo3D(cx, cy);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.45), lockMat);
      pillar.position.set(p.x, 0.3, p.z);
      pillar.castShadow = true;
      this.groundGroup.add(pillar);
    }

    // Animated River Water plane
    const waterGeo = new THREE.PlaneGeometry(6.5, MAP_SIZE, 8, 24);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(29 - HALF, -0.14, 0);
    this.waterMesh.receiveShadow = true;
    this.groundGroup.add(this.waterMesh);

    // Wooden port pier at x=25..26.3, y=16
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.1, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
    );
    const pierPos = gridTo3D(25.4, 16);
    pier.position.set(pierPos.x, 0.06, pierPos.z);
    pier.castShadow = true;
    this.groundGroup.add(pier);
  }

  private buildBuildingMesh(b: PlacedBuilding, nowMs: number): THREE.Group {
    const g = new THREE.Group();
    const p = gridTo3D(b.x, b.y);
    g.position.set(p.x, 0, p.z);
    const def = BUILDINGS[b.defId];
    if (!def) return g;

    if (b.defId === 'road') {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.05, 0.98),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
      );
      road.position.y = 0.025;
      road.receiveShadow = true;
      g.add(road);
      return g;
    }

    if (b.defId === 'field' && b.field) {
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.09, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 })
      );
      bed.position.y = 0.04;
      bed.receiveShadow = true;
      g.add(bed);

      if (b.field.cropId) {
        const crop = CROPS.find((c) => c.id === b.field!.cropId);
        const total = (crop?.growTimeSec ?? 15) * 1000;
        const progress = b.field.readyAt
          ? Math.min(1, Math.max(0.1, 1 - (b.field.readyAt - nowMs) / total))
          : 1;
        const ready = progress >= 1;
        const h = ready ? 0.42 : 0.1 + progress * 0.25;
        const stalkColor = ready ? new THREE.Color(crop?.color ?? '#eab308') : new THREE.Color(0x4ade80);
        const stalkMat = new THREE.MeshStandardMaterial({ color: stalkColor, roughness: 0.75 });

        for (const ox of [-0.24, 0, 0.24]) {
          for (const oz of [-0.24, 0, 0.24]) {
            const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, h, 5), stalkMat);
            stalk.position.set(ox, 0.08 + h / 2, oz);
            stalk.castShadow = true;
            g.add(stalk);
          }
        }
      }
      return g;
    }

    if (b.defId === 'tree') {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 0.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x78350f })
      );
      trunk.position.y = 0.2;
      trunk.castShadow = true;
      g.add(trunk);
      const foliage = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 })
      );
      foliage.position.y = 0.56;
      foliage.castShadow = true;
      g.add(foliage);
      return g;
    }

    if (b.defId === 'park') {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.44, 0.12, 16),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
      );
      base.position.y = 0.06;
      g.add(base);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.13, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15 })
      );
      water.position.y = 0.07;
      g.add(water);
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.1, 0.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })
      );
      spire.position.y = 0.24;
      spire.castShadow = true;
      g.add(spire);
      return g;
    }

    if (b.defId === 'windmill') {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.3, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
      );
      tower.position.y = 0.45;
      tower.castShadow = true;
      g.add(tower);
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.26, 8),
        new THREE.MeshStandardMaterial({ color: 0xb45309 })
      );
      cap.position.y = 1.02;
      g.add(cap);
      const hub = new THREE.Group();
      hub.position.set(0, 0.78, 0.25);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.03), bladeMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.03), bladeMat);
      hub.add(b1, b2);
      g.add(hub);
      this.windmillBlades.push(hub);
      return g;
    }

    if (b.defId === 'helipad') {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.1, 0.92),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
      );
      pad.position.y = 0.05;
      pad.receiveShadow = true;
      g.add(pad);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.36, 20),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.11;
      g.add(ring);
      return g;
    }

    if (b.defId === 'barn') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.56, 0.76),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 })
      );
      body.position.y = 0.28;
      body.castShadow = true;
      g.add(body);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.58, 0.42, 4),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 0.77;
      roof.castShadow = true;
      g.add(roof);
      const silo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.78, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
      );
      silo.position.set(0.36, 0.39, -0.25);
      silo.castShadow = true;
      g.add(silo);
      return g;
    }

    if (def.kind === 'animal_farm') {
      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.06, 0.92),
        new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.9 })
      );
      grass.position.y = 0.03;
      grass.receiveShadow = true;
      g.add(grass);

      // Wooden fence posts
      const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
      for (const [fx, fz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), postMat);
        post.position.set(fx, 0.15, fz);
        g.add(post);
      }

      // Low-poly animals inside pen
      const animalColor =
        b.defId === 'cowshed' ? 0xf8fafc : b.defId === 'chicken_coop' ? 0xfef08a : b.defId === 'sheep_farm' ? 0xe2e8f0 : 0xfacc15;
      for (let i = 0; i < 2; i++) {
        const animal = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.18, 0.3),
          new THREE.MeshStandardMaterial({ color: animalColor, roughness: 0.7 })
        );
        animal.position.set((i - 0.5) * 0.3, 0.16, 0);
        animal.castShadow = true;
        g.add(animal);
        this.wanderingAnimals.push({ mesh: animal, cx: (i - 0.5) * 0.2, cz: 0, phase: b.x + i * 2.1 });
      }
      return g;
    }

    if (def.kind === 'house') {
      const h = b.defId === 'apartment' ? 0.95 : b.defId === 'villa' ? 0.62 : 0.42;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, h, 0.7),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
      );
      body.position.y = h / 2;
      body.castShadow = true;
      g.add(body);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.36, 4),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(def.color), roughness: 0.6 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = h + 0.18;
      roof.castShadow = true;
      g.add(roof);
      // Glowing warm windows
      const winMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.72), winMat);
      win.position.y = h * 0.55;
      g.add(win);
      return g;
    }

    // Factories, Community, Station
    const boxH = def.kind === 'community' ? 0.78 : 0.6;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, boxH, 0.8),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(def.color), roughness: 0.55 })
    );
    body.position.y = boxH / 2;
    body.castShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.1, 0.84),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(def.accent), roughness: 0.6 })
    );
    roof.position.y = boxH + 0.05;
    roof.castShadow = true;
    g.add(roof);

    if (def.kind === 'factory') {
      const chimney = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.35, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569 })
      );
      chimney.position.set(0.22, boxH + 0.22, -0.2);
      chimney.castShadow = true;
      g.add(chimney);

      if (b.defId === 'feed_mill') {
        const hub = new THREE.Group();
        hub.position.set(0, boxH + 0.02, 0.44);
        const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });
        hub.add(
          new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.03), bladeMat),
          new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.03), bladeMat)
        );
        g.add(hub);
        this.windmillBlades.push(hub);
      }

      if (b.factory && b.factory.queue.length > 0) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
        );
        puff.position.set(0.22, boxH + 0.42, -0.2);
        g.add(puff);
        this.smokePuffs.push({ mesh: puff, baseY: boxH + 0.42, phase: b.x * 0.7 });
      }
    }

    return g;
  }

  private syncBuildings(state: TownshipState, nowMs: number): void {
    const activeUids = new Set<string>();
    let rebuiltAny = false;

    for (const b of state.buildings) {
      activeUids.add(b.uid);
      let stageKey = '';
      if (b.field) {
        const crop = CROPS.find((c) => c.id === b.field!.cropId);
        const total = (crop?.growTimeSec ?? 15) * 1000;
        const pct = b.field.readyAt ? Math.min(1, Math.max(0, 1 - (b.field.readyAt - nowMs) / total)) : 0;
        const stage = !b.field.cropId ? 0 : pct >= 1 ? 3 : pct > 0.5 ? 2 : 1;
        stageKey = `${b.field.cropId ?? ''}_${stage}`;
      } else if (b.factory) {
        stageKey = `${b.factory.queue.length > 0 ? 1 : 0}_${b.factory.finished.length}`;
      }
      const sig = `${b.defId}_${b.x}_${b.y}_${stageKey}`;
      const existing = this.buildingMeshes.get(b.uid);

      if (!existing || existing.sig !== sig) {
        if (existing) this.buildingsGroup.remove(existing.group);
        const meshGroup = this.buildBuildingMesh(b, nowMs);
        this.buildingsGroup.add(meshGroup);
        this.buildingMeshes.set(b.uid, { sig, group: meshGroup });
        rebuiltAny = true;
      }
    }

    for (const [uid, entry] of this.buildingMeshes.entries()) {
      if (!activeUids.has(uid)) {
        this.buildingsGroup.remove(entry.group);
        this.buildingMeshes.delete(uid);
        rebuiltAny = true;
      }
    }

    if (rebuiltAny) {
      // Rebuild animation refs cleanly from current scene
      this.smokePuffs = this.smokePuffs.filter((s) => s.mesh.parent !== null);
      this.windmillBlades = this.windmillBlades.filter((w) => w.parent !== null);
      this.wanderingAnimals = this.wanderingAnimals.filter((a) => a.mesh.parent !== null);
    }
  }

  public render(state: TownshipState, opts: RenderOptions, nowMs: number): void {
    const t = nowMs / 1000;
    this.rebuildGround(state);
    this.syncBuildings(state, nowMs);

    // Water wave shimmer
    if (this.waterMesh) {
      this.waterMesh.position.y = -0.14 + Math.sin(t * 2) * 0.025;
    }

    // Windmill sails
    for (const hub of this.windmillBlades) {
      hub.rotation.z = t * 1.8;
    }

    // Smoke puffs
    for (const puff of this.smokePuffs) {
      const cycle = ((t * 0.8 + puff.phase) % 1);
      puff.mesh.position.y = puff.baseY + cycle * 0.65;
      puff.mesh.scale.setScalar(0.8 + cycle * 0.9);
      (puff.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - cycle * 0.8);
    }

    // Wandering animals
    for (const a of this.wanderingAnimals) {
      a.mesh.position.x = a.cx + Math.sin(t * 1.2 + a.phase) * 0.16;
      a.mesh.position.z = a.cz + Math.cos(t * 0.9 + a.phase) * 0.16;
    }

    // Train animation along y = 7
    let trainX = 13;
    let trainVisible = true;
    if (state.train.status === 'traveling' && state.train.returnAt) {
      const frac = 1 - Math.max(0, state.train.returnAt - nowMs) / 75000;
      if (frac < 0.25) trainX = 13 + frac * 4 * 14;
      else if (frac > 0.75) trainX = -3 + (frac - 0.75) * 4 * 16;
      else trainVisible = false;
    }
    this.trainGroup.visible = trainVisible;
    const tp = gridTo3D(trainX, 7);
    this.trainGroup.position.set(tp.x, 0, tp.z);

    // Cargo Ship animation at x=27.2, y=16
    const shipP = gridTo3D(27.2, 16);
    if (state.ship?.status === 'sailing' && state.ship.returnAt) {
      const frac = 1 - Math.max(0, state.ship.returnAt - nowMs) / 180_000;
      this.shipGroup.position.set(shipP.x + Math.sin(frac * Math.PI) * 3, Math.sin(t * 2.5) * 0.04, shipP.z + frac * 18 - (frac > 0.5 ? 18 : 0));
    } else {
      this.shipGroup.position.set(shipP.x, Math.sin(t * 2.5) * 0.04, shipP.z);
    }

    // Flying helicopter
    if (state.heliFlightUntil && state.heliFlightUntil > nowMs) {
      const progress = 1 - (state.heliFlightUntil - nowMs) / 4500;
      const helipad = state.buildings.find((b) => b.defId === 'helipad');
      const origin = helipad ? gridTo3D(helipad.x, helipad.y) : { x: 0, z: 0 };
      this.heliGroup.visible = true;
      this.heliGroup.position.set(
        origin.x + Math.sin(progress * Math.PI) * 5,
        1.2 + Math.sin(progress * Math.PI) * 2.5,
        origin.z - Math.sin(progress * Math.PI) * 3
      );
      this.heliRotor.rotation.y = t * 28;
    } else {
      this.heliGroup.visible = false;
    }

    // Living cars on roads
    const roads = state.buildings.filter((b) => b.defId === 'road');
    this.carMeshes.forEach((car, idx) => {
      if (roads.length < 2 || idx >= Math.floor(roads.length / 2)) {
        car.visible = false;
        return;
      }
      car.visible = true;
      const r = roads[Math.floor((t * 1.4 + idx * 2.3) % roads.length)];
      const rp = gridTo3D(r.x, r.y);
      car.position.set(rp.x, 0, rp.z);
    });

    // Build / Move preview tile
    if (opts.hoverTile && (opts.buildDefId || opts.moveUid)) {
      const { x, y } = opts.hoverTile;
      if (x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE) {
        const valid = isTileUnlocked(state, x, y) && !isTileOccupied(state, x, y, opts.moveUid ?? undefined);
        const hp = gridTo3D(x, y);
        this.previewMesh.visible = true;
        this.previewMesh.position.set(hp.x, 0.06, hp.z);
        (this.previewMesh.material as THREE.MeshBasicMaterial).color.setHex(valid ? 0x22c55e : 0xef4444);
      } else {
        this.previewMesh.visible = false;
      }
    } else {
      this.previewMesh.visible = false;
    }

    this.renderer.render(this.scene, this.camera);
    this.renderOverlay(state, nowMs);
  }

  private projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number } {
    const v = new THREE.Vector3(wx, wy, wz).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
    };
  }

  private renderOverlay(state: TownshipState, nowMs: number): void {
    const ctx = this.overlayCtx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const t = nowMs / 1000;

    // Ready badges over factories, animal farms, ripe fields, helipad
    for (const b of state.buildings) {
      let badge: string | null = null;
      let bg = '#fef08a';

      if (b.factory && b.factory.finished.length > 0) {
        badge = ITEMS[b.factory.finished[0]]?.icon ?? '✅';
      } else if (b.animalFarm && b.animalFarm.slots.some((s) => s.state === 'ready')) {
        badge = '✨';
      } else if (b.field && b.field.cropId && b.field.readyAt !== null && b.field.readyAt <= nowMs) {
        badge = CROPS.find((c) => c.id === b.field!.cropId)?.icon ?? '🌾';
      } else if (b.defId === 'helipad') {
        const readyOrders = state.orders.filter(
          (o) => o.cooldownUntil === null && Object.entries(o.items).every(([id, q]) => (state.inventory[id] || 0) >= q)
        ).length;
        if (readyOrders > 0) {
          badge = `${readyOrders}`;
          bg = '#22c55e';
        }
      }

      if (badge) {
        const p3 = gridTo3D(b.x, b.y);
        const s = this.projectToScreen(p3.x, 1.15 + Math.sin(t * 4) * 0.08, p3.z);
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge, s.x, s.y + 1);
      }
    }

    // Floating texts
    const alive: FloatingText[] = [];
    const perfNow = performance.now();
    for (const ft of this.floatingTexts) {
      const age = (perfNow - ft.createdAt) / 1100;
      if (age >= 1) continue;
      alive.push(ft);
      const s = this.projectToScreen(ft.wx, ft.wy + age * 1.1, ft.wz);
      ctx.globalAlpha = 1 - age;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(ft.text, s.x, s.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, s.x, s.y);
    }
    this.floatingTexts = alive;

    ctx.restore();
  }
}
