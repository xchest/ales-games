import { TD_PATH, TOWER_DEFS, TOWER_PADS, type TdState } from './TowerDefenseEngine';

const SPRITES = ['sling', 'ice', 'cannon', 'chest', 'bandit', 'scout', 'brute', 'sack', 'foundation'] as const;
type Sprite = typeof SPRITES[number];
const TAU = Math.PI * 2;

function loadImage(name: string): HTMLImageElement {
  const img = new Image();
  img.src = `./defense/${name}.webp`;
  return img;
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function label(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, color: string) {
  ctx.font = `bold ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = .65;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#29251e';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function createTreasuryBattlefield(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const terrain = loadImage('woodland');
  const sprites = new Map<Sprite, HTMLImageElement>(SPRITES.map(name => [name, loadImage(name)]));
  const backdrop = document.createElement('canvas');
  let backgroundReady = false;

  function sprite(name: Sprite, x: number, feetY: number, size: number, flip = false) {
    const img = sprites.get(name)!;
    if (!img.complete || !img.naturalWidth) return;
    const scale = size / Math.max(img.naturalWidth, img.naturalHeight);
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;
    ctx.save();
    ctx.translate(x, feetY);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -width / 2, -height, width, height);
    ctx.restore();
  }

  function paintMap() {
    const ready = terrain.complete && terrain.naturalWidth > 0;
    if (backdrop.width !== canvas.width || backdrop.height !== canvas.height || ready !== backgroundReady) {
      backdrop.width = canvas.width;
      backdrop.height = canvas.height;
      backgroundReady = ready;
      const g = backdrop.getContext('2d')!;
      if (ready) g.drawImage(terrain, 0, 0, backdrop.width, backdrop.height);
      else {
        g.scale(backdrop.width / 100, backdrop.height / 100);
        g.fillStyle = '#70804d';
        g.fillRect(0, 0, 100, 100);
        g.beginPath();
        g.moveTo(0, TD_PATH[0].y);
        for (const point of TD_PATH) g.lineTo(point.x, point.y);
        g.strokeStyle = '#b39669';
        g.lineWidth = 7;
        g.lineJoin = g.lineCap = 'round';
        g.stroke();
      }
    }
    ctx.drawImage(backdrop, 0, 0, 100, 100);
  }

  return (state: TdState, selected: number | null, time: number) => {
    ctx.setTransform(canvas.width / 100, 0, 0, canvas.height / 100, 0, 0);
    paintMap();
    const end = TD_PATH[TD_PATH.length - 1];
    ellipse(ctx, end.x + .7, end.y + 2.4, 5.3, 1.45, '#47341b66');
    sprite('chest', end.x, end.y + 2.8, 11);

    for (const pad of TOWER_PADS) {
      const tower = state.towers.find(t => t.padId === pad.id);
      if (state.rescueLesson && !tower) continue;
      const active = selected === pad.id && !state.rescueLesson;
      if (active && tower) {
        const radius = TOWER_DEFS[tower.kind].range + (tower.level - 1) * 3;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, radius, 0, TAU);
        ctx.fillStyle = '#fff6a710';
        ctx.fill();
        ctx.strokeStyle = '#ffefaccc';
        ctx.lineWidth = .33;
        ctx.setLineDash([1, .7]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ellipse(ctx, pad.x + .55, pad.y + 1, 4.1, 1.65, '#352f2150');
      if (active) {
        ctx.beginPath();
        ctx.ellipse(pad.x, pad.y + .2, 4.85, 3.25, 0, 0, TAU);
        ctx.strokeStyle = '#ffdb72';
        ctx.lineWidth = .55;
        ctx.stroke();
      }
      sprite('foundation', pad.x, pad.y + 2.85, 8.8);
      if (tower) {
        sprite(tower.kind, pad.x, pad.y + 1.4, 13);
        if (tower.level > 1) label(ctx, tower.level === 2 ? 'Ⅱ' : 'Ⅲ', pad.x, pad.y + 2, 2.4, '#ffe29c');
      } else {
        label(ctx, String(pad.id + 1), pad.x, pad.y + .1, 3.8, active ? '#fff1be' : '#f6e8cb');
      }
    }

    for (const m of state.monkeys) {
      const goal = TD_PATH[m.segIdx];
      const facesLeft = goal && (goal.x === m.x ? m.carryingGold : goal.x < m.x);
      const marked = state.markedId === m.id;
      const color = marked ? '#ff9468' : '#ffdf77';
      if (m.carryingGold) {
        const radius = 5.15 + .22 * Math.sin(time * 4);
        for (const [width, ink] of [[.98, '#54371c'], [.55, color]] as const) {
          ctx.beginPath();
          ctx.arc(m.x, m.y, radius, 0, TAU);
          ctx.lineWidth = width;
          ctx.strokeStyle = ink;
          ctx.stroke();
        }
      }
      ellipse(ctx, m.x + .4, m.y + 2.2, 2.8, .82, m.slowTimer ? '#9aebffcf' : '#34271c70');
      const moving = !(state.rescueLesson && m.carryingGold && !state.markUsed && m.x <= 77);
      const bob = moving ? Math.sin(time * (m.kind === 'runner' ? 16 : 11) + m.id) * .28 : 0;
      const foot = m.y + 2.4 + bob;
      const size = m.kind === 'gorilla' ? 11 : m.kind === 'runner' ? 8.6 : 8;
      sprite(m.kind === 'gorilla' ? 'brute' : m.kind === 'runner' ? 'scout' : 'bandit', m.x, foot, size, facesLeft);
      if (m.carryingGold) sprite('sack', m.x + (facesLeft ? 2.6 : -2.6), foot - 1.4, 4.8);
      if (m.hp < m.maxHp) {
        ctx.fillStyle = '#322d22';
        ctx.fillRect(m.x - 2.7, foot - size - 1.25, 5.4, .8);
        ctx.fillStyle = m.slowTimer ? '#a9effa' : '#f6c777';
        ctx.fillRect(m.x - 2.5, foot - size - 1.1, 5 * Math.max(0, m.hp / m.maxHp), .45);
      }
    }

    for (const shot of state.projectiles) {
      const progress = 1 - Math.min(1, shot.ttl / .18);
      const fromY = shot.fromY - 5;
      const x = shot.fromX + (shot.toX - shot.fromX) * progress;
      const y = fromY + (shot.toY - fromY) * progress - Math.sin(Math.PI * progress) * 2.5;
      const tail = Math.max(0, progress - .16);
      ctx.beginPath();
      ctx.moveTo(shot.fromX + (shot.toX - shot.fromX) * tail, fromY + (shot.toY - fromY) * tail - Math.sin(Math.PI * tail) * 2.5);
      ctx.lineTo(x, y);
      ctx.strokeStyle = shot.kind === 'ice' ? '#b1f4ff' : '#ffe4a8';
      ctx.lineWidth = .45;
      ctx.stroke();
      ellipse(ctx, x, y, shot.kind === 'cannon' ? 1 : .45, shot.kind === 'cannon' ? .85 : .45, shot.kind === 'ice' ? '#dffcff' : '#604935');
    }
    for (const pop of state.popups) {
      label(ctx, pop.text, Math.min(83, Math.max(13, pop.x)), pop.y - 5, 2.85, '#fff0b0');
    }
  };
}
