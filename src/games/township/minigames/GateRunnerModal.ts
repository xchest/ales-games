import { audio } from '../../../shared/audio';

type WeaponType = 'basic' | 'spread' | 'rapid' | 'rocket';
type RewardKind = 'spread' | 'rapid' | 'rocket' | 'shield' | 'freeze' | 'gold' | 'reinforce';
type PickupKind = 'shield' | 'freeze' | 'gold' | 'reinforce';

interface GateObj {
  y: number;
  side: 'left' | 'right';
  op: 'add' | 'mul' | 'sub' | 'div';
  val: number;
  hit: boolean;
  moving: boolean;
  phase: number;
}

interface EnemyWave {
  y: number;
  x: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  flashUntil: number;
}

interface SupplyCrate {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  reward: RewardKind;
  flashUntil: number;
}

interface TrapObj {
  x: number;
  baseX: number;
  y: number;
  kind: 'spikes' | 'barrel' | 'saw';
  hp: number;
  maxHp: number;
  phase: number;
  flashUntil: number;
}

interface BonusPickup {
  x: number;
  y: number;
  kind: PickupKind;
  phase: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  isRocket: boolean;
}

interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  size: number;
}

interface FloatingMsg {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RunnerOptions {
  stage: number;
  eraName: string;
  unitName: string;
  enemyName: string;
  soldierSprite?: string;
  enemySprite?: string;
  militaryBonus?: number;
  onWin: (bonusCoins: number) => void;
  onClose: () => void;
}

const WEAPON_LABELS: Record<WeaponType, string> = {
  basic: '⚔️ Základní',
  spread: '🔫 Vějíř',
  rapid: '⚡ Rychlopalba',
  rocket: '🚀 Rakety',
};

const REWARD_ICONS: Record<RewardKind, string> = {
  spread: '🔫',
  rapid: '⚡',
  rocket: '🚀',
  shield: '🛡️',
  freeze: '❄️',
  gold: '🪙',
  reinforce: '➕',
};

export function openGateRunnerModal(container: HTMLElement, opts: RunnerOptions): void {
  const W = 460;
  const H = 560;
  const LANE_LEFT = 48;
  const LANE_RIGHT = W - 48;

  const milBonus = Math.min(18, Math.max(0, opts.militaryBonus ?? 0));
  let mode: 'attack' | 'defense' = 'attack';
  let squad = 4 + Math.floor(opts.stage / 2) + milBonus;
  let playerX = W / 2;
  let targetX = W / 2;
  let fireTimer = 0;
  let muzzleFlash = 0;
  let shakeTimer = 0;
  let distance = 0;
  const gateRows = 6 + Math.min(2, Math.floor(opts.stage / 2));
  const totalDistance = (gateRows + 1) * 290 + 110;
  let gameState: 'playing' | 'won' | 'lost' = 'playing';
  let rafId = 0;
  let lastTime = performance.now();

  let weapon: WeaponType = 'basic';
  let weaponTimer = 0;
  let shield = 0;
  let freezeTimer = 0;
  let bonusCoins = 0;
  let bossSpawnTimer = 0;

  const bullets: Bullet[] = [];
  const gates: GateObj[] = [];
  const enemies: EnemyWave[] = [];
  const crates: SupplyCrate[] = [];
  const traps: TrapObj[] = [];
  const pickups: BonusPickup[] = [];
  const particles: ExplosionParticle[] = [];
  const floatMsgs: FloatingMsg[] = [];
  const keys = new Set<string>();

  const loadImg = (src: string) => {
    const im = new Image();
    im.src = src;
    return im;
  };
  const soldierImg = loadImg(`./sprites/${opts.soldierSprite ?? 'soldier_blue'}.png`);
  const enemyImg = loadImg(`./sprites/${opts.enemySprite ?? 'enemy_red'}.png`);
  const bossImg = loadImg('./sprites/boss_red.png');
  const treeImg = loadImg('./sprites/africa_baobab.png');
  const crateImg = loadImg('./sprites/m3_crate.png');
  const terrainImg = loadImg('./sprites/savanna_tile.jpg');
  let terrainPat: CanvasPattern | null = null;
  terrainImg.onload = () => {
    terrainPat = ctx.createPattern(terrainImg, 'repeat');
  };

  function addFloatingMsg(x: number, y: number, text: string, color = '#fef08a'): void {
    floatMsgs.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
  }

  function spawnParticles(x: number, y: number, color: string, count = 10, size = 3.5): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 110;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 0.48,
        size,
      });
    }
  }

  function getRoadBounds(y: number): { left: number; right: number; prog: number } {
    const prog = Math.max(0, Math.min(1, (y - 50) / (H - 50)));
    const left = (W / 2 - 78) * (1 - prog) + (LANE_LEFT - 8) * prog;
    const right = (W / 2 + 78) * (1 - prog) + (LANE_RIGHT + 8) * prog;
    return { left, right, prog };
  }

  function grantReward(kind: RewardKind, x: number, y: number): void {
    if (kind === 'spread' || kind === 'rapid' || kind === 'rocket') {
      weapon = kind;
      weaponTimer = 14;
      addFloatingMsg(x, y, `${WEAPON_LABELS[kind]}!`, '#93c5fd');
      audio.playChime();
    } else if (kind === 'shield') {
      shield = Math.min(3, shield + 1);
      addFloatingMsg(x, y, '🛡️ Štít +1', '#38bdf8');
      audio.playChime();
    } else if (kind === 'freeze') {
      freezeTimer = 5;
      addFloatingMsg(x, y, '❄️ Zpomalení!', '#bae6fd');
      audio.playChime();
    } else if (kind === 'gold') {
      const coinsGain = 15 + opts.stage * 5;
      bonusCoins += coinsGain;
      addFloatingMsg(x, y, `+${coinsGain} 🪙`, '#fde047');
      audio.playCoin();
    } else {
      const addSquad = 4 + Math.min(4, opts.stage);
      squad += addSquad;
      addFloatingMsg(x, y, `+${addSquad} vojáků!`, '#4ade80');
      audio.playChime();
    }
    updateStatusBar();
  }

  function buildTrack(): void {
    gates.length = 0;
    enemies.length = 0;
    crates.length = 0;
    traps.length = 0;
    pickups.length = 0;
    bullets.length = 0;
    particles.length = 0;
    floatMsgs.length = 0;

    weapon = 'basic';
    weaponTimer = 0;
    shield = mode === 'defense' ? 1 : 0;
    freezeTimer = 0;
    bonusCoins = 0;
    bossSpawnTimer = 0;

    const crateRewards: RewardKind[] = ['spread', 'rapid', 'rocket', 'shield', 'freeze', 'gold', 'reinforce'];
    const pickupPool: PickupKind[] = ['gold', 'shield', 'freeze', 'reinforce'];

    for (let i = 1; i <= gateRows; i++) {
      const gy = -i * 290;
      const goodLeft = i % 2 === 1;
      const leftOp: GateObj['op'] = goodLeft ? (i % 3 === 0 ? 'mul' : 'add') : 'sub';
      const rightOp: GateObj['op'] = !goodLeft ? (i % 3 === 0 ? 'mul' : 'add') : i % 4 === 0 ? 'div' : 'sub';
      const moving = opts.stage >= 2 && i % 2 === 0;

      gates.push({
        y: gy,
        side: 'left',
        op: leftOp,
        val: leftOp === 'mul' ? 2 : leftOp === 'add' ? 4 + opts.stage * 2 : 3 + opts.stage,
        hit: false,
        moving,
        phase: i * 0.9,
      });
      gates.push({
        y: gy,
        side: 'right',
        op: rightOp,
        val: rightOp === 'mul' ? 2 : rightOp === 'add' ? 5 + opts.stage * 2 : rightOp === 'div' ? 2 : 4 + opts.stage,
        hit: false,
        moving,
        phase: i * 0.9 + 1.5,
      });

      // Enemy wave between gates
      const enemyX = i % 2 === 0 ? W * 0.34 : W * 0.66;
      const enemyHp = 7 + opts.stage * 5 + i * 2;
      enemies.push({
        y: gy - 145,
        x: enemyX,
        hp: enemyHp,
        maxHp: enemyHp,
        isBoss: false,
        flashUntil: 0,
      });

      // Supply crate on opposite lane
      const crateX = i % 2 === 0 ? W * 0.68 : W * 0.32;
      const reward = crateRewards[(i - 1 + opts.stage) % crateRewards.length];
      crates.push({
        x: crateX,
        y: gy - 95,
        hp: 3 + Math.floor(opts.stage / 2),
        maxHp: 3 + Math.floor(opts.stage / 2),
        reward,
        flashUntil: 0,
      });

      // Tactical trap or explosive barrel
      if (i % 3 === 1) {
        traps.push({
          x: i % 2 === 0 ? W * 0.35 : W * 0.65,
          baseX: i % 2 === 0 ? W * 0.35 : W * 0.65,
          y: gy - 210,
          kind: 'barrel',
          hp: 4 + opts.stage * 2,
          maxHp: 4 + opts.stage * 2,
          phase: i,
          flashUntil: 0,
        });
      } else if (i % 3 === 2) {
        traps.push({
          x: i % 2 === 0 ? W * 0.66 : W * 0.34,
          baseX: i % 2 === 0 ? W * 0.66 : W * 0.34,
          y: gy - 215,
          kind: 'spikes',
          hp: 999,
          maxHp: 999,
          phase: i,
          flashUntil: 0,
        });
      } else {
        traps.push({
          x: W / 2,
          baseX: W / 2,
          y: gy - 215,
          kind: 'saw',
          hp: 999,
          maxHp: 999,
          phase: i * 1.3,
          flashUntil: 0,
        });
      }

      // Bonus pickup every 2 rows
      if (i % 2 === 0) {
        pickups.push({
          x: i % 4 === 0 ? W * 0.5 : i % 2 === 0 ? W * 0.3 : W * 0.7,
          y: gy - 45,
          kind: pickupPool[(i / 2 + opts.stage) % pickupPool.length],
          phase: i * 0.7,
        });
      }
    }

    const bossHp = 38 + opts.stage * 24;
    enemies.push({
      y: -(gateRows + 1) * 290 - 110,
      x: W / 2,
      hp: bossHp,
      maxHp: bossHp,
      isBoss: true,
      flashUntil: 0,
    });
  }

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal runner-modal ts-modal-fullscreen">
      <div class="modal-head">
        <h3>⚔️ ${opts.unitName} — Vlna ${opts.stage}</h3>
        <button class="modal-close" id="run-close">✕</button>
      </div>
      <div class="shop-tabs" style="margin-bottom:8px">
        <button class="tab-btn active" id="mode-atk">⚔️ Útok</button>
        <button class="tab-btn" id="mode-def">🛡️ Obrana</button>
        <span class="muted" style="align-self:center;font-size:11px">vs ${opts.enemyName}</span>
      </div>
      <div class="runner-status-bar" id="run-status-bar"></div>
      <canvas id="run-canvas" width="${W}" height="${H}" class="runner-canvas"></canvas>
      <div id="run-footer" class="runner-footer">
        <span class="muted">Táhni myší/prstem nebo A/D • Rozbíjej bedny, sbírej zbraně a vyhýbej se pastím!</span>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('#run-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const footer = container.querySelector<HTMLElement>('#run-footer')!;
  const statusBar = container.querySelector<HTMLElement>('#run-status-bar')!;

  function updateStatusBar(): void {
    const wLabel = weapon === 'basic' ? WEAPON_LABELS.basic : `${WEAPON_LABELS[weapon]} (${Math.ceil(weaponTimer)}s)`;
    const defText =
      freezeTimer > 0
        ? `❄️ ${Math.ceil(freezeTimer)}s • 🛡️ ${shield}`
        : `🛡️ Štít: ${shield}`;
    statusBar.innerHTML = `
      <span class="runner-pill ${weapon !== 'basic' ? 'active-gold' : ''}">${wLabel}</span>
      <span class="runner-pill ${freezeTimer > 0 ? 'active-ice' : ''}">${defText}</span>
      <span class="runner-pill active-gold">🪙 +${bonusCoins}</span>
    `;
  }

  function cleanup(): void {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  function closeModal(): void {
    cleanup();
    opts.onClose();
  }

  container.querySelector('#run-close')?.addEventListener('click', closeModal);
  const btnAtk = container.querySelector<HTMLButtonElement>('#mode-atk');
  const btnDef = container.querySelector<HTMLButtonElement>('#mode-def');
  btnAtk?.addEventListener('click', () => {
    if (distance > 15) return;
    mode = 'attack';
    btnAtk.classList.add('active');
    btnDef?.classList.remove('active');
  });
  btnDef?.addEventListener('click', () => {
    if (distance > 15) return;
    mode = 'defense';
    btnDef.classList.add('active');
    btnAtk?.classList.remove('active');
    squad = Math.max(squad, 5 + Math.floor(opts.stage / 2) + milBonus);
    shield = Math.max(shield, 1);
    updateStatusBar();
  });

  const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let dragging = false;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    const rect = canvas.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width) * W;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = canvas.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width) * W;
  });
  canvas.addEventListener('pointerup', () => {
    dragging = false;
  });

  function formatGate(g: GateObj): string {
    if (g.op === 'add') return `+${g.val}`;
    if (g.op === 'mul') return `×${g.val}`;
    if (g.op === 'sub') return `-${g.val}`;
    return `÷${g.val}`;
  }

  function damageSquad(loss: number, hitX: number, hitY: number): void {
    if (shield > 0) {
      shield -= 1;
      spawnParticles(playerX, H - 72, '#38bdf8', 14, 4);
      addFloatingMsg(hitX, hitY - 12, '🛡️ Štít pohlcen!', '#38bdf8');
      shakeTimer = 0.12;
      audio.playPop();
      updateStatusBar();
      return;
    }
    squad -= loss;
    spawnParticles(playerX, H - 62, '#ef4444', 14, 4);
    addFloatingMsg(hitX, hitY - 12, `-${loss} vojáků`, '#fca5a5');
    shakeTimer = 0.22;
    audio.playError();
    if (squad <= 0) {
      squad = 0;
      gameState = 'lost';
      showResultButtons(false);
    }
  }

  function triggerBarrelExplosion(bx: number, by: number): void {
    const radius = 120;
    const dmg = 12 + opts.stage * 6;
    spawnParticles(bx, by, '#f97316', 26, 5.5);
    spawnParticles(bx, by, '#fde047', 14, 4);
    shakeTimer = 0.28;
    addFloatingMsg(bx, by - 16, '💥 BUM!', '#fb923c');
    audio.playPop();

    for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
      const en = enemies[eIdx];
      if (Math.hypot(en.x - bx, en.y - by) <= radius) {
        en.hp -= dmg;
        en.flashUntil = performance.now() + 90;
        if (en.hp <= 0) {
          const wasBoss = en.isBoss;
          spawnParticles(en.x, en.y, '#ef4444', wasBoss ? 26 : 12, 4.5);
          enemies.splice(eIdx, 1);
          if (wasBoss && gameState === 'playing') {
            winGame();
          }
        }
      }
    }
  }

  function triggerRocketSplash(rx: number, ry: number, now: number): void {
    const radius = 72;
    spawnParticles(rx, ry, '#fb923c', 16, 4.5);
    for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
      const en = enemies[eIdx];
      if (Math.hypot(en.x - rx, en.y - ry) <= radius) {
        en.hp -= 2;
        en.flashUntil = now + 70;
        if (en.hp <= 0) {
          const wasBoss = en.isBoss;
          spawnParticles(en.x, en.y, '#ef4444', wasBoss ? 24 : 12, 4);
          enemies.splice(eIdx, 1);
          if (wasBoss && gameState === 'playing') {
            winGame();
          }
        }
      }
    }
    for (let cIdx = crates.length - 1; cIdx >= 0; cIdx--) {
      const c = crates[cIdx];
      if (Math.hypot(c.x - rx, c.y - ry) <= radius) {
        c.hp -= 2;
        c.flashUntil = now + 70;
        if (c.hp <= 0) {
          spawnParticles(c.x, c.y, '#fde047', 14, 4);
          grantReward(c.reward, c.x, c.y);
          crates.splice(cIdx, 1);
        }
      }
    }
  }

  function winGame(): void {
    gameState = 'won';
    audio.playLevelUp();
    opts.onWin(bonusCoins);
    showResultButtons(true);
  }

  function showResultButtons(won: boolean): void {
    footer.innerHTML = won
      ? `<div class="m3-result win"><strong>🏆 Vlna ${opts.stage} dobyta!${bonusCoins > 0 ? ` (+${bonusCoins} 🪙 bonus)` : ''}</strong><button class="btn-primary btn-sm" id="run-done">Zpět do města</button></div>`
      : `<div class="m3-result lose"><strong>💀 Jednotka padla!</strong><button class="btn-secondary btn-sm" id="run-retry">Zkusit znovu</button></div>`;

    footer.querySelector('#run-done')?.addEventListener('click', closeModal);
    footer.querySelector('#run-retry')?.addEventListener('click', () => {
      squad = 4 + Math.floor(opts.stage / 2) + milBonus;
      weapon = 'basic';
      weaponTimer = 0;
      shield = mode === 'defense' ? 1 : 0;
      freezeTimer = 0;
      bonusCoins = 0;
      playerX = W / 2;
      targetX = W / 2;
      distance = 0;
      gameState = 'playing';
      footer.innerHTML = `<span class="muted">Táhni myší/prstem nebo A/D • Rozbíjej bedny, sbírej zbraně a vyhýbej se pastím!</span>`;
      buildTrack();
      updateStatusBar();
    });
  }

  function step(now: number): void {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    const t = now / 1000;
    lastTime = now;

    if (muzzleFlash > 0) muzzleFlash -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatMsgs.length - 1; i >= 0; i--) {
      const m = floatMsgs[i];
      m.y -= 26 * dt;
      m.life -= dt;
      if (m.life <= 0) floatMsgs.splice(i, 1);
    }

    if (gameState === 'playing') {
      if (weaponTimer > 0) {
        weaponTimer -= dt;
        if (weaponTimer <= 0 && weapon !== 'basic') {
          weapon = 'basic';
          updateStatusBar();
        }
      }
      if (freezeTimer > 0) {
        freezeTimer = Math.max(0, freezeTimer - dt);
        if (freezeTimer === 0) updateStatusBar();
      }

      const baseSpeed = mode === 'defense' ? 58 : 72;
      const speed = freezeTimer > 0 ? baseSpeed * 0.45 : baseSpeed;
      const bossInArena = enemies.some((e) => e.isBoss && e.y >= 135);
      if (!bossInArena) {
        distance = Math.min(totalDistance, distance + speed * dt);
      }

      if (keys.has('a') || keys.has('arrowleft')) targetX -= 250 * dt;
      if (keys.has('d') || keys.has('arrowright')) targetX += 250 * dt;
      targetX = Math.max(LANE_LEFT + 38, Math.min(LANE_RIGHT - 38, targetX));
      playerX += (targetX - playerX) * Math.min(1, dt * 14);

      fireTimer += dt;
      let fireRate = Math.max(0.1, 0.25 - Math.min(0.12, squad * 0.004));
      if (weapon === 'rapid') fireRate *= 0.5;
      else if (weapon === 'rocket') fireRate *= 1.35;

      if (fireTimer >= fireRate) {
        fireTimer = 0;
        muzzleFlash = 0.06;
        if (weapon === 'spread') {
          for (const ang of [-0.16, 0, 0.16]) {
            bullets.push({
              x: playerX,
              y: H - 92,
              vx: Math.sin(ang) * 440,
              vy: -Math.cos(ang) * 440,
              isRocket: false,
            });
          }
        } else if (weapon === 'rocket') {
          bullets.push({ x: playerX, y: H - 94, vx: 0, vy: -390, isRocket: true });
        } else {
          const shots = Math.min(3, 1 + Math.floor(squad / 12));
          for (let s = 0; s < shots; s++) {
            const offset = (s - (shots - 1) / 2) * 12;
            bullets.push({ x: playerX + offset, y: H - 92, vx: 0, vy: -450, isRocket: false });
          }
        }
      }

      // Bullets movement & collisions
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < 42 || b.x < 20 || b.x > W - 20) {
          bullets.splice(i, 1);
          continue;
        }

        let consumed = false;

        // Gates
        for (const g of gates) {
          if (g.hit) continue;
          const bounds = getRoadBounds(g.y);
          const shift = g.moving ? Math.sin(t * 1.4 + g.phase) * 14 : 0;
          const gx =
            g.side === 'left'
              ? (bounds.left + 6 + W / 2 - 4) / 2 + shift
              : (W / 2 + 4 + bounds.right - 6) / 2 + shift;
          if (Math.abs(b.y - g.y) < 18 && Math.abs(b.x - gx) < 68) {
            if (g.op === 'add') g.val += 1;
            else if (g.op === 'sub') {
              g.val -= 1;
              if (g.val <= 0) {
                g.op = 'add';
                g.val = 1;
              }
            }
            spawnParticles(b.x, g.y, '#93c5fd', 3, 2.5);
            consumed = true;
            break;
          }
        }
        if (consumed) {
          bullets.splice(i, 1);
          continue;
        }

        // Supply crates
        for (let cIdx = crates.length - 1; cIdx >= 0; cIdx--) {
          const c = crates[cIdx];
          if (Math.hypot(b.x - c.x, b.y - c.y) < 26) {
            c.hp -= b.isRocket ? 3 : 1;
            c.flashUntil = now + 70;
            spawnParticles(b.x, b.y, '#fde047', 4, 3);
            if (b.isRocket) triggerRocketSplash(b.x, b.y, now);
            bullets.splice(i, 1);
            consumed = true;
            if (c.hp <= 0) {
              spawnParticles(c.x, c.y, '#f59e0b', 14, 4);
              grantReward(c.reward, c.x, c.y);
              crates.splice(cIdx, 1);
            }
            break;
          }
        }
        if (consumed) continue;

        // Explosive barrels
        for (let tIdx = traps.length - 1; tIdx >= 0; tIdx--) {
          const tr = traps[tIdx];
          if (tr.kind !== 'barrel') continue;
          if (Math.hypot(b.x - tr.x, b.y - tr.y) < 22) {
            tr.hp -= b.isRocket ? 4 : 1;
            tr.flashUntil = now + 70;
            spawnParticles(b.x, b.y, '#fb923c', 4, 3);
            bullets.splice(i, 1);
            consumed = true;
            if (tr.hp <= 0) {
              traps.splice(tIdx, 1);
              triggerBarrelExplosion(tr.x, tr.y);
            }
            break;
          }
        }
        if (consumed) continue;

        // Enemies & Boss
        for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
          const en = enemies[eIdx];
          const rad = en.isBoss ? 42 : 26;
          if (Math.hypot(b.x - en.x, b.y - en.y) < rad) {
            en.hp -= b.isRocket ? 3 : 1;
            en.flashUntil = now + 70;
            spawnParticles(b.x, b.y, '#fde047', 4, 3);
            if (b.isRocket) triggerRocketSplash(b.x, b.y, now);
            bullets.splice(i, 1);
            if (en.hp <= 0) {
              const wasBoss = en.isBoss;
              spawnParticles(en.x, en.y, '#ef4444', wasBoss ? 26 : 12, 4.2);
              if (wasBoss) shakeTimer = 0.25;
              enemies.splice(eIdx, 1);
              audio.playPop();
              if (wasBoss && gameState === 'playing') {
                winGame();
              }
            }
            break;
          }
        }
      }

      // Scroll gates
      for (const g of gates) {
        if (!bossInArena) g.y += speed * dt;
        if (!g.hit && g.y >= H - 82 && g.y <= H - 42) {
          const isLeft = playerX < W / 2;
          if ((g.side === 'left' && isLeft) || (g.side === 'right' && !isLeft)) {
            g.hit = true;
            if (g.op === 'add') squad += g.val;
            else if (g.op === 'mul') squad *= g.val;
            else if (g.op === 'sub') squad -= g.val;
            else if (g.op === 'div') squad = Math.floor(squad / g.val);
            addFloatingMsg(playerX, H - 120, `${formatGate(g)} vojáků!`, g.op === 'add' || g.op === 'mul' ? '#4ade80' : '#fca5a5');
            if (g.op === 'add' || g.op === 'mul') audio.playChime();
            else audio.playError();
            if (squad <= 0) {
              squad = 0;
              gameState = 'lost';
              showResultButtons(false);
            }
          }
        }
      }

      // Scroll crates
      for (let i = crates.length - 1; i >= 0; i--) {
        const c = crates[i];
        if (!bossInArena) c.y += speed * dt;
        if (c.y > H + 40) crates.splice(i, 1);
      }

      // Scroll pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        if (!bossInArena) pk.y += speed * dt;
        if (Math.hypot(pk.x - playerX, pk.y - (H - 58)) < 38) {
          grantReward(pk.kind, pk.x, pk.y);
          spawnParticles(pk.x, pk.y, '#fde047', 10, 3.5);
          pickups.splice(i, 1);
        } else if (pk.y > H + 40) {
          pickups.splice(i, 1);
        }
      }

      // Scroll traps
      for (let i = traps.length - 1; i >= 0; i--) {
        const tr = traps[i];
        if (!bossInArena) tr.y += speed * dt;
        if (tr.kind === 'saw') {
          tr.x = tr.baseX + Math.sin(t * 1.8 + tr.phase) * 95;
        }
        if (Math.abs(tr.y - (H - 62)) < 26 && Math.abs(tr.x - playerX) < 34) {
          const loss = Math.max(2, Math.ceil(squad * 0.24));
          traps.splice(i, 1);
          damageSquad(loss, tr.x, tr.y);
        } else if (tr.y > H + 40) {
          traps.splice(i, 1);
        }
      }

      // Enemies & Boss movement
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        if (en.isBoss) {
          if (en.y < 135) {
            en.y += speed * dt;
          } else {
            en.y = 135;
            en.x = W / 2 + Math.sin(t * 1.25) * 118;
            bossSpawnTimer += dt;
            if (bossSpawnTimer >= 5.2) {
              bossSpawnTimer = 0;
              enemies.push({
                y: 168,
                x: en.x,
                hp: 5 + opts.stage * 2,
                maxHp: 5 + opts.stage * 2,
                isBoss: false,
                flashUntil: 0,
              });
            }
          }
        } else {
          en.y += speed * dt;
        }

        if (en.y >= H - 82 && Math.abs(en.x - playerX) < (en.isBoss ? 52 : 34)) {
          const loss = Math.max(1, Math.ceil(en.hp / 2));
          const wasBoss = en.isBoss;
          enemies.splice(i, 1);
          damageSquad(loss, en.x, en.y);
          if (wasBoss && squad > 0 && gameState === 'playing') {
            winGame();
          }
        } else if (en.y > H + 40) {
          enemies.splice(i, 1);
        }
      }
    }

    draw(now);
    rafId = requestAnimationFrame(step);
  }

  function draw(now: number): void {
    const t = now / 1000;
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }

    // Sunlit horizon sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 70);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, 70);

    // Textured scrolling terrain on both sides of the track
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 50, W, H - 50);
    ctx.clip();
    if (terrainPat) {
      const tShiftY = (distance * 0.85) % 512;
      ctx.translate(0, tShiftY);
      ctx.fillStyle = terrainPat;
      ctx.fillRect(0, -tShiftY, W, H + 512);
    } else {
      ctx.fillStyle = '#a38d4e';
      ctx.fillRect(0, 50, W, H - 50);
    }
    ctx.restore();

    // Soft atmospheric horizon haze
    const hazeGrad = ctx.createLinearGradient(0, 50, 0, 120);
    hazeGrad.addColorStop(0, 'rgba(186, 230, 253, 0.45)');
    hazeGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 50, W, 70);

    const roadTopHalf = 78;
    const roadBotLeft = LANE_LEFT - 8;
    const roadBotRight = LANE_RIGHT + 8;

    // Symmetrical perspective road surface
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(W / 2 - roadTopHalf, 50);
    ctx.lineTo(W / 2 + roadTopHalf, 50);
    ctx.lineTo(roadBotRight, H);
    ctx.lineTo(roadBotLeft, H);
    ctx.closePath();
    const roadGrad = ctx.createLinearGradient(0, 50, 0, H);
    roadGrad.addColorStop(0, '#b89b6a');
    roadGrad.addColorStop(1, '#9c7e4c');
    ctx.fillStyle = roadGrad;
    ctx.fill();
    ctx.clip();

    // Perspective scrolling center dashed line
    const dashStep = 44;
    const dashOff = (distance * 1.0) % dashStep;
    ctx.fillStyle = 'rgba(254, 243, 199, 0.52)';
    for (let y = 50 - dashStep + dashOff; y < H; y += dashStep) {
      const prog = Math.max(0, Math.min(1, (y - 50) / (H - 50)));
      const dw = 2 + prog * 3.5;
      const dh = 10 + prog * 14;
      ctx.fillRect(W / 2 - dw / 2, y, dw, dh);
    }
    ctx.restore();

    // Symmetrical stone curbs along both edges
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - roadTopHalf, 50);
    ctx.lineTo(roadBotLeft, H);
    ctx.moveTo(W / 2 + roadTopHalf, 50);
    ctx.lineTo(roadBotRight, H);
    ctx.stroke();

    ctx.strokeStyle = '#d6c7a9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - roadTopHalf, 50);
    ctx.lineTo(roadBotLeft, H);
    ctx.moveTo(W / 2 + roadTopHalf, 50);
    ctx.lineTo(roadBotRight, H);
    ctx.stroke();

    // Scrolling roadside trees cleanly outside curbs
    if (treeImg.complete && treeImg.naturalWidth > 0) {
      for (let i = 0; i < 6; i++) {
        const ty = 70 + ((i * 88 + distance * 0.85) % (H - 40));
        const { left: roadLeft, right: roadRight, prog } = getRoadBounds(ty);
        const tw = 28 + prog * 24;
        const th = (treeImg.height / treeImg.width) * tw;
        const leftX = roadLeft - tw * 0.55 - 8;
        const rightX = roadRight + tw * 0.55 + 8;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(leftX, ty - 2, tw * 0.36, 4 + prog * 3, 0, 0, Math.PI * 2);
        ctx.ellipse(rightX, ty - 2, tw * 0.36, 4 + prog * 3, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.drawImage(treeImg, leftX - tw / 2, ty - th, tw, th);
        ctx.drawImage(treeImg, rightX - tw / 2, ty - th, tw, th);
      }
    }

    // Multiplier gates fitted inside road
    for (const g of gates) {
      if (g.hit || g.y < 46 || g.y > H + 40) continue;
      const { left: roadLeft, right: roadRight, prog } = getRoadBounds(g.y);
      const shift = g.moving ? Math.sin(t * 1.4 + g.phase) * 14 : 0;
      const gx = (g.side === 'left' ? roadLeft + 6 : W / 2 + 4) + shift;
      const gw = Math.max(40, g.side === 'left' ? W / 2 - 4 - (roadLeft + 6) : roadRight - 6 - (W / 2 + 4));
      const isGood = g.op === 'add' || g.op === 'mul';

      const grad = ctx.createLinearGradient(gx, g.y - 22, gx, g.y + 22);
      grad.addColorStop(0, isGood ? 'rgba(59, 130, 246, 0.88)' : 'rgba(239, 68, 68, 0.88)');
      grad.addColorStop(1, isGood ? 'rgba(29, 78, 216, 0.68)' : 'rgba(153, 27, 27, 0.68)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(gx, g.y - 21, gw, 42, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(gx - 2, g.y - 23, 5, 46);
      ctx.fillRect(gx + gw - 3, g.y - 23, 5, 46);

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(16 + prog * 4)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatGate(g), gx + gw / 2, g.y);
    }

    // Traps & explosive barrels
    for (const tr of traps) {
      if (tr.y < 36 || tr.y > H + 40) continue;
      ctx.save();
      if (tr.kind === 'spikes') {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(tr.x - 24, tr.y - 8, 48, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        for (let sx = -18; sx <= 18; sx += 9) {
          ctx.beginPath();
          ctx.moveTo(tr.x + sx - 4, tr.y + 4);
          ctx.lineTo(tr.x + sx, tr.y - 12);
          ctx.lineTo(tr.x + sx + 4, tr.y + 4);
          ctx.fill();
        }
      } else if (tr.kind === 'barrel') {
        if (tr.flashUntil > now) ctx.filter = 'brightness(1.9)';
        ctx.fillStyle = '#b91c1c';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(tr.x - 15, tr.y - 18, 30, 36, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', tr.x, tr.y);
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(tr.x - 15, tr.y - 25, 30, 4);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(tr.x - 15, tr.y - 25, 30 * (tr.hp / tr.maxHp), 4);
      } else {
        ctx.translate(tr.x, tr.y);
        ctx.rotate(t * 7);
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const r = k % 2 === 0 ? 20 : 13;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Supply crates
    for (const c of crates) {
      if (c.y < 36 || c.y > H + 40) continue;
      ctx.save();
      if (c.flashUntil > now) ctx.filter = 'brightness(1.9)';
      if (crateImg.complete && crateImg.naturalWidth > 0) {
        ctx.drawImage(crateImg, c.x - 20, c.y - 20, 40, 40);
      } else {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(c.x - 18, c.y - 18, 36, 36);
      }
      ctx.restore();

      // Reward icon + HP bar above crate
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.arc(c.x, c.y - 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(REWARD_ICONS[c.reward], c.x, c.y - 23);

      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(c.x - 18, c.y + 22, 36, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(c.x - 18, c.y + 22, 36 * (c.hp / c.maxHp), 5);
    }

    // Floating bonus pickups
    for (const pk of pickups) {
      if (pk.y < 36 || pk.y > H + 40) continue;
      const bob = Math.sin(t * 5 + pk.phase) * 3;
      ctx.save();
      ctx.fillStyle = pk.kind === 'gold' ? 'rgba(234, 179, 8, 0.92)' : 'rgba(14, 165, 233, 0.92)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pk.x, pk.y + bob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(REWARD_ICONS[pk.kind], pk.x, pk.y + bob + 1);
      ctx.restore();
    }

    // Illustrated Enemies & Boss
    for (const en of enemies) {
      if (en.y < 36 || en.y > H + 50) continue;
      const sprite = en.isBoss ? bossImg : enemyImg;
      const drawW = en.isBoss ? 86 : 48;

      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(en.x, en.y + (en.isBoss ? 32 : 18), drawW * 0.4, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sprite.complete && sprite.naturalWidth > 0) {
        const drawH = (sprite.height / sprite.width) * drawW;
        ctx.save();
        if (en.flashUntil > now) ctx.filter = 'brightness(2)';
        ctx.drawImage(sprite, en.x - drawW / 2, en.y - drawH * 0.55, drawW, drawH);
        ctx.restore();
      }

      if (en.isBoss) {
        const bw = 96;
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(en.x - bw / 2, en.y - 52, bw, 10);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x - bw / 2, en.y - 52, bw * Math.max(0, en.hp / en.maxHp), 10);
      }
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.roundRect(en.x - 16, en.y + (en.isBoss ? 26 : 14), 32, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${en.hp}`, en.x, en.y + (en.isBoss ? 34 : 22));
    }

    // Bullets + Muzzle flash
    for (const b of bullets) {
      if (b.isRocket) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.4)';
        ctx.fillRect(b.x - 2, b.y, 4, 12);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (muzzleFlash > 0) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.beginPath();
      ctx.arc(playerX, H - 94, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shield aura around squad
    if (shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(playerX, H - 56, 42, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Illustrated Blue Squad soldiers
    const drawCount = Math.min(12, Math.max(0, squad));
    for (let i = 0; i < drawCount; i++) {
      const row = Math.floor(i / 4);
      const col = (i % 4) - 1.5;
      const sx = playerX + col * 16;
      const sy = H - 58 + row * 12 + Math.sin(t * 14 + i) * 1.5;
      if (soldierImg.complete && soldierImg.naturalWidth > 0) {
        const sw = 26;
        const sh = (soldierImg.height / soldierImg.width) * sw;
        ctx.drawImage(soldierImg, sx - sw / 2, sy - sh * 0.65, sw, sh);
      }
    }

    // Dark glass squad count badge cleanly above soldiers' heads
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(playerX - 24, H - 122, 48, 20, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`👥 ${squad}`, playerX, H - 112);

    // Explosion particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.48);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Freeze icy border overlay
    if (freezeTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.restore();
    }

    // Progress bar at top
    const pct = Math.min(1, distance / totalDistance);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(46, 12, W - 92, 9);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(46, 12, (W - 92) * pct, 9);

    // Floating event messages
    for (const m of floatMsgs) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, m.life / m.maxLife);
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(m.text, m.x, m.y);
      ctx.fillStyle = m.color;
      ctx.fillText(m.text, m.x, m.y);
      ctx.restore();
    }

    ctx.restore();
  }

  buildTrack();
  updateStatusBar();
  rafId = requestAnimationFrame(step);
}
