import { lastBagCarrier, TD_PATH, towerRange, TOWER_PADS, type TdMonkey, type TdState } from './TowerDefenseEngine';
import { defenseAssetUrl, RAIDER_ART, raiderSkin } from './treasuryRoster';
import { hitMask, paintedPose } from './treasuryMotion';
import { createCrewRenderer, crewMuzzle, crewPivot, DRUM_ANGLE } from './treasuryCrew';
import { drawContact, drawFlight } from './treasuryShots';
import type { PlacedTower, TdPoint, TdProjectile } from './TowerDefenseEngine';

const SPRITES = [
  ...Object.values(RAIDER_ART).flatMap(role => [...role.skins]),
  'clan-cache', 'hide-sack', 'fieldstones',
];
const TAU = Math.PI * 2;
const CAMP_SIZE = 12.3;
const campFeetY = (pad: TdPoint) => Math.max(pad.y + 1.6, CAMP_SIZE + .7);

export const LAST_BAG_MARKER_OFFSET = 8.7;

// Separate overlapping silhouettes without changing movement or tower range.
export function raiderFootY(m: Pick<TdMonkey, 'id' | 'y'>, lesson: boolean) {
  return m.y + (lesson ? 0 : (m.id % 3 - 1) * 1.15);
}

type RaiderPosition = Pick<TdMonkey, 'id' | 'kind' | 'x' | 'y'>;
function chest(m: RaiderPosition, lesson: boolean): TdPoint {
  const height = RAIDER_ART[m.kind].size;
  return { x: m.x, y: raiderFootY(m, lesson) + 2.4 - height * (m.kind === 'runner' ? .38 : .5) };
}

function facingLeft(m: Pick<TdMonkey, 'x' | 'segIdx' | 'carryingGold'>) {
  const goal = TD_PATH[m.segIdx];
  return goal && (goal.x === m.x ? m.carryingGold : goal.x < m.x);
}

function loadImage(name: string): HTMLImageElement {
  const img = new Image();
  img.src = defenseAssetUrl(name);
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
  const terrain = loadImage('mammoth-trail');
  const sprites = new Map(SPRITES.map(name => [name, loadImage(name)]));
  const backdrop = document.createElement('canvas');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const attackTimes = new WeakMap<PlacedTower, number>();
  const facing = new WeakMap<PlacedTower, number>();
  const launches = new WeakMap<TdProjectile, TdPoint>();
  const crews = createCrewRenderer();
  let backgroundReady = false;

  function sprite(name: string, x: number, feetY: number, size: number, flip = false, motion?: number,
    tint?: { color: string; alpha: number }) {
    const img = sprites.get(name)!;
    if (!img.complete || !img.naturalWidth) return;
    const scale = size / Math.max(img.naturalWidth, img.naturalHeight);
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;
    ctx.save();
    ctx.translate(x, feetY);
    if (flip) ctx.scale(-1, 1);
    const pose = motion !== undefined && !reducedMotion.matches ? paintedPose(img, motion) : img;
    ctx.drawImage(pose, -width / 2, -height, width, height);
    if (tint && tint.alpha > 0) {
      ctx.save();
      ctx.globalAlpha *= tint.alpha;
      ctx.drawImage(hitMask(pose, tint.color), -width / 2, -height, width, height);
      ctx.restore();
    }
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
    const animate = !reducedMotion.matches;
    const raiders = new Map(state.monkeys.map(m => [m.id, m]));
    for (const shot of state.projectiles) {
      if (shot.sourceKind === 'drum' || shot.phase !== 'flying') continue;
      const target = raiders.get(shot.targetId);
      const tower = state.towers.find(t => t.padId === shot.sourcePadId);
      if (!target || !tower) continue;
      const pad = TOWER_PADS[tower.padId], feet = campFeetY(pad);
      const pivot = crewPivot(shot.sourceKind, pad.x, feet, CAMP_SIZE);
      const aim = chest(target, state.rescueLesson);
      facing.set(tower, Math.atan2(aim.y - pivot.y, aim.x - pivot.x));
      if (launches.has(shot)) continue;
      const firstAim = chest({ ...target, x: shot.launchTargetX, y: shot.launchTargetY }, state.rescueLesson);
      const angle = Math.atan2(firstAim.y - pivot.y, firstAim.x - pivot.x);
      launches.set(shot, crewMuzzle(shot.sourceKind, pad.x, feet, CAMP_SIZE, angle));
      attackTimes.set(tower, time);
      for (const drum of state.towers) {
        if (drum.kind !== 'drum' || time - (attackTimes.get(drum) ?? -Infinity) < .36) continue;
        const origin = TOWER_PADS[drum.padId];
        if (Math.hypot(pad.x - origin.x, pad.y - origin.y) <= towerRange(drum)) attackTimes.set(drum, time);
      }
    }
    ctx.setTransform(canvas.width / 100, 0, 0, canvas.height / 100, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    paintMap();
    const end = TD_PATH[TD_PATH.length - 1];
    ellipse(ctx, end.x + .7, end.y + 2.4, 5.3, 1.45, '#47341b66');
    sprite('clan-cache', end.x, end.y + 3.2, 13);

    const drummer = state.towers.find(t => t.padId === selected && t.kind === 'drum');
    for (const pad of TOWER_PADS) {
      const tower = state.towers.find(t => t.padId === pad.id);
      if (state.rescueLesson && !tower) continue;
      const active = selected === pad.id && !state.rescueLesson;
      if (active && tower) {
        const radius = towerRange(tower);
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, radius, 0, TAU);
        ctx.fillStyle = drummer ? '#8ae7c71c' : '#fff6a710';
        ctx.fill();
        ctx.strokeStyle = drummer ? '#bdebd2' : '#ffefaccc';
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
      sprite('fieldstones', pad.x, pad.y + 2.85, 8.8);
      if (tower) {
        if (drummer && tower.kind !== 'drum') {
          const origin = TOWER_PADS[drummer.padId];
          if (Math.hypot(pad.x - origin.x, pad.y - origin.y) <= towerRange(drummer)) {
            ctx.beginPath();
            ctx.ellipse(pad.x, pad.y + .5, 5, 2.3, 0, 0, TAU);
            ctx.strokeStyle = '#bdebd2';
            ctx.lineWidth = .55;
            ctx.stroke();
          }
        }
        const beat = (time - (attackTimes.get(tower) ?? -Infinity)) / .38;
        const stroke = animate && beat >= 0 && beat < 1 ? Math.sin(beat * TAU) * (1 - beat) * 1.6 : 0;
        // The northern pad sits close to the map edge. Keep its operator in view.
        const campFeet = campFeetY(pad);
        const angle = tower.kind === 'drum' ? DRUM_ANGLE : facing.get(tower) ?? -.25;
        crews.drawBase(ctx, tower.kind, pad.x, campFeet, CAMP_SIZE);
        crews.draw(ctx, tower.kind, pad.x, campFeet, CAMP_SIZE, angle, stroke);
        if (animate && tower.kind === 'drum' && beat > 0 && beat < 1) {
          ctx.beginPath();
          ctx.ellipse(pad.x, campFeet - 3.6, 2.4 + 3 * beat, 1 + 1.2 * beat, 0, 0, TAU);
          ctx.strokeStyle = `rgba(255,222,151,${.72 * (1 - beat)})`;
          ctx.lineWidth = .34;
          ctx.stroke();
        }
        if (tower.level > 1) label(ctx, tower.level === 2 ? 'Ⅱ' : 'Ⅲ', pad.x, campFeet + .4, 2.4, '#ffe29c');
      } else {
        label(ctx, String(pad.id + 1), pad.x, pad.y + .1, 3.8, active ? '#fff1be' : '#f6e8cb');
      }
    }

    const activeHits = new Map<number, { alpha: number; primary: boolean }>();
    const defeatedHits = new Map<number, {
      monkey: TdProjectile['impactTargets'][number];
      life: number;
      primary: boolean;
      strength: number;
    }>();
    for (const shot of state.projectiles) {
      if (shot.phase !== 'impact') continue;
      const life = Math.max(0, 1 - shot.impactAge / shot.impactDuration);
      for (const hit of shot.impactTargets) {
        const primary = hit.id === shot.targetId;
        if (hit.defeated) {
          const strength = life * (primary ? (animate ? .78 : .34) : (animate ? .45 : .22));
          const previous = defeatedHits.get(hit.id);
          if (!previous || strength > previous.strength) {
            defeatedHits.set(hit.id, { monkey: hit, life, primary, strength });
          }
          continue;
        }
        if (!raiders.has(hit.id)) continue;
        const alpha = life * (primary ? (animate ? .7 : .32) : (animate ? .4 : .2));
        const previous = activeHits.get(hit.id);
        if (!previous || alpha > previous.alpha) activeHits.set(hit.id, { alpha, primary });
      }
    }

    const formation = [
      ...state.monkeys.map(monkey => ({ monkey, defeatedHit: undefined })),
      ...[...defeatedHits.values()]
        .filter(defeatedHit => !raiders.has(defeatedHit.monkey.id))
        .map(defeatedHit => ({ monkey: defeatedHit.monkey, defeatedHit })),
    ].sort((a, b) => raiderFootY(a.monkey, state.rescueLesson) - raiderFootY(b.monkey, state.rescueLesson));
    for (const { monkey: m, defeatedHit } of formation) {
      if (defeatedHit) {
        const step = time * (m.kind === 'runner' || m.kind === 'swarm' ? 13 : 9) + m.id * 2.4;
        ctx.save();
        ctx.globalAlpha = defeatedHit.life;
        sprite(raiderSkin(m), m.x, raiderFootY(m, state.rescueLesson) + 2.4,
          RAIDER_ART[m.kind].size, facingLeft(m), animate ? Math.sin(step) : 0,
          { color: defeatedHit.primary ? '#ffd59a' : '#f3a064', alpha: defeatedHit.primary ? (animate ? .78 : .34) : (animate ? .45 : .22) });
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.translate(0, raiderFootY(m, state.rescueLesson) - m.y);
      const facesLeft = facingLeft(m);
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
      ellipse(ctx, m.x + .3, m.y + 2.2, RAIDER_ART[m.kind].size * .28, .62, '#34271c65');
      const moving = !(state.rescueLesson && m.carryingGold && !state.markUsed && m.x <= 77);
      const step = time * (m.kind === 'runner' || m.kind === 'swarm' ? 13 : 9) + m.id * 2.4;
      const walking = animate && moving;
      const foot = m.y + 2.4 - (walking ? Math.abs(Math.cos(step)) * .24 : 0);
      const { size } = RAIDER_ART[m.kind];
      const hit = activeHits.get(m.id);
      const tint = hit ? { color: hit.primary ? '#ffd59a' : '#f3a064', alpha: hit.alpha } : undefined;
      sprite(raiderSkin(m), m.x, foot, size, facesLeft, walking ? Math.sin(step) : 0, tint);
      if (m.slowTimer > 0) {
        ctx.strokeStyle = '#9ed3c6';
        ctx.lineWidth = .38;
        ctx.beginPath();
        for (const offset of [-1.6, 0, 1.6]) {
          ctx.moveTo(m.x + offset - 1.3, foot - 3.7);
          ctx.lineTo(m.x + offset + 1.3, foot - .7);
          ctx.moveTo(m.x + offset + 1.3, foot - 3.7);
          ctx.lineTo(m.x + offset - 1.3, foot - .7);
        }
        ctx.stroke();
      }
      if (m.carryingGold) sprite('hide-sack', m.x + (facesLeft ? 2.9 : -2.9), foot - 1.1, 5);
      if (m.hp < m.maxHp) {
        ctx.fillStyle = '#322d22';
        ctx.fillRect(m.x - 2.7, foot - size - 1.25, 5.4, .8);
        ctx.fillStyle = m.slowTimer ? '#a9effa' : '#f6c777';
        ctx.fillRect(m.x - 2.5, foot - size - 1.1, 5 * Math.max(0, m.hp / m.maxHp), .45);
      }
      ctx.restore();
    }

    for (const shot of state.projectiles) {
      const kind = shot.sourceKind;
      if (kind === 'drum') continue;
      if (shot.phase === 'flying') {
        const from = launches.get(shot);
        const target = raiders.get(shot.targetId);
        if (from && target) drawFlight(ctx, kind, from, chest(target, state.rescueLesson), Math.min(1, shot.elapsed / shot.flightTime));
        continue;
      }
      const life = Math.max(0, 1 - shot.impactAge / shot.impactDuration);
      for (const hit of shot.impactTargets) {
        const survivor = raiders.get(hit.id);
        if (!survivor && !hit.defeated) continue;
        drawContact(ctx, kind, chest(survivor ?? hit, state.rescueLesson), life, hit.id === shot.targetId, !animate);
      }
    }
    for (const pop of state.popups) {
      const text = 'thief' in pop ? `${RAIDER_ART[pop.thief].single} sebral vak!` : pop.text;
      label(ctx, text, Math.min(83, Math.max(13, pop.x)), pop.y - 5, 2.85, '#fff0b0');
    }

    const carrier = lastBagCarrier(state);
    if (carrier) {
      const x = carrier.x;
      const y = raiderFootY(carrier, state.rescueLesson) + LAST_BAG_MARKER_OFFSET;
      ctx.fillStyle = '#fff0af';
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 1.8, y - 2);
      ctx.lineTo(x - 1.8, y - 2);
      ctx.fill();
      ellipse(ctx, x, y, 3.3, 3.3, '#fff0af');
      ellipse(ctx, x, y, 2.85, 2.85, '#392817');
      sprite('hide-sack', x, y + 2.15, 4.5);
    }
  };
}
