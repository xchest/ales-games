import { audio } from '../../../shared/audio';

interface GateObj {
  y: number;
  side: 'left' | 'right';
  op: 'add' | 'mul' | 'sub' | 'div';
  val: number;
  hit: boolean;
}

interface EnemyWave {
  y: number;
  x: number;
  hp: number;
  maxHp: number;
  isBoss: boolean;
  flashUntil: number;
}

interface Bullet {
  x: number;
  y: number;
}

interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

export interface RunnerOptions {
  stage: number;
  eraName: string;
  unitName: string;
  enemyName: string;
  onWin: () => void;
  onClose: () => void;
}

export function openGateRunnerModal(container: HTMLElement, opts: RunnerOptions): void {
  const W = 340;
  const H = 460;
  const LANE_LEFT = 34;
  const LANE_RIGHT = W - 34;

  let mode: 'attack' | 'defense' = 'attack';
  let squad = 3 + Math.floor(opts.stage / 2);
  let playerX = W / 2;
  let targetX = W / 2;
  let fireTimer = 0;
  let muzzleFlash = 0;
  let shakeTimer = 0;
  let distance = 0;
  const totalDistance = 1750 + opts.stage * 220;
  let gameState: 'playing' | 'won' | 'lost' = 'playing';
  let rafId = 0;
  let lastTime = performance.now();
  let popupText = '';
  let popupTimer = 0;

  const bullets: Bullet[] = [];
  const gates: GateObj[] = [];
  const enemies: EnemyWave[] = [];
  const particles: ExplosionParticle[] = [];
  const keys = new Set<string>();

  const loadImg = (src: string) => {
    const im = new Image();
    im.src = src;
    return im;
  };
  const soldierImg = loadImg('./sprites/soldier_blue.png');
  const enemyImg = loadImg('./sprites/enemy_red.png');
  const bossImg = loadImg('./sprites/boss_red.png');
  const treeImg = loadImg('./sprites/africa_baobab.png');
  const terrainImg = loadImg('./sprites/savanna_tile.jpg');
  let terrainPat: CanvasPattern | null = null;
  terrainImg.onload = () => {
    terrainPat = ctx.createPattern(terrainImg, 'repeat');
  };

  function spawnParticles(x: number, y: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 90;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 0.45,
      });
    }
  }

  function buildTrack(): void {
    gates.length = 0;
    enemies.length = 0;
    bullets.length = 0;
    particles.length = 0;

    const gateRows = 5 + Math.min(4, Math.floor(opts.stage / 2));
    for (let i = 1; i <= gateRows; i++) {
      const gy = -i * 270;
      const goodLeft = i % 2 === 1;
      const leftOp: GateObj['op'] = goodLeft ? (i % 3 === 0 ? 'mul' : 'add') : 'sub';
      const rightOp: GateObj['op'] = !goodLeft ? (i % 3 === 0 ? 'mul' : 'add') : i % 4 === 0 ? 'div' : 'sub';
      gates.push({
        y: gy,
        side: 'left',
        op: leftOp,
        val: leftOp === 'mul' ? 2 : leftOp === 'add' ? 4 + opts.stage * 2 : 3 + opts.stage,
        hit: false,
      });
      gates.push({
        y: gy,
        side: 'right',
        op: rightOp,
        val: rightOp === 'mul' ? 2 : rightOp === 'add' ? 5 + opts.stage * 2 : rightOp === 'div' ? 2 : 4 + opts.stage,
        hit: false,
      });

      enemies.push({
        y: gy - 135,
        x: i % 2 === 0 ? W * 0.34 : W * 0.66,
        hp: 6 + opts.stage * 5 + i * 2,
        maxHp: 6 + opts.stage * 5 + i * 2,
        isBoss: false,
        flashUntil: 0,
      });
    }

    const bossHp = 28 + opts.stage * 22;
    enemies.push({
      y: -(gateRows + 1) * 270 - 120,
      x: W / 2,
      hp: bossHp,
      maxHp: bossHp,
      isBoss: true,
      flashUntil: 0,
    });
  }

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal runner-modal">
      <div class="modal-head">
        <h3>⚔️ ${opts.unitName} — Vlna ${opts.stage}</h3>
        <button class="modal-close" id="run-close">✕</button>
      </div>
      <div class="shop-tabs" style="margin-bottom:8px">
        <button class="tab-btn active" id="mode-atk">⚔️ Útok</button>
        <button class="tab-btn" id="mode-def">🛡️ Obrana</button>
        <span class="muted" style="align-self:center;font-size:11px">vs ${opts.enemyName}</span>
      </div>
      <canvas id="run-canvas" width="${W}" height="${H}" class="runner-canvas"></canvas>
      <div id="run-footer" class="runner-footer">
        <span class="muted">Táhni prstem/myší nebo A/D • Střílej do bran a nič nepřátele!</span>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('#run-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const footer = container.querySelector<HTMLElement>('#run-footer')!;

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
    mode = 'attack';
    btnAtk.classList.add('active');
    btnDef?.classList.remove('active');
  });
  btnDef?.addEventListener('click', () => {
    mode = 'defense';
    btnDef.classList.add('active');
    btnAtk?.classList.remove('active');
    squad = Math.max(squad, 5 + Math.floor(opts.stage / 2));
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

  function showResultButtons(won: boolean): void {
    footer.innerHTML = won
      ? `<div class="m3-result win"><strong>🏆 Vlna ${opts.stage} dobyta!</strong><button class="btn-primary btn-sm" id="run-done">Zpět do města</button></div>`
      : `<div class="m3-result lose"><strong>💀 Jednotka padla!</strong><button class="btn-secondary btn-sm" id="run-retry">Zkusit znovu</button></div>`;

    footer.querySelector('#run-done')?.addEventListener('click', closeModal);
    footer.querySelector('#run-retry')?.addEventListener('click', () => {
      squad = 3 + Math.floor(opts.stage / 2);
      playerX = W / 2;
      targetX = W / 2;
      distance = 0;
      gameState = 'playing';
      footer.innerHTML = `<span class="muted">Táhni prstem/myší nebo A/D • Střílej do bran a nič nepřátele!</span>`;
      buildTrack();
    });
  }

  function step(now: number): void {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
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

    if (gameState === 'playing') {
      const speed = mode === 'defense' ? 115 : 135;
      distance += speed * dt;

      if (keys.has('a') || keys.has('arrowleft')) targetX -= 240 * dt;
      if (keys.has('d') || keys.has('arrowright')) targetX += 240 * dt;
      targetX = Math.max(LANE_LEFT + 34, Math.min(LANE_RIGHT - 34, targetX));
      playerX += (targetX - playerX) * Math.min(1, dt * 14);

      fireTimer += dt;
      const fireRate = Math.max(0.08, 0.24 - Math.min(0.14, squad * 0.004));
      if (fireTimer >= fireRate) {
        fireTimer = 0;
        muzzleFlash = 0.06;
        const shots = Math.min(3, 1 + Math.floor(squad / 12));
        for (let s = 0; s < shots; s++) {
          const offset = (s - (shots - 1) / 2) * 12;
          bullets.push({ x: playerX + offset, y: H - 84 });
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y -= 450 * dt;
        if (bullets[i].y < 42) {
          bullets.splice(i, 1);
          continue;
        }

        let consumed = false;
        for (const g of gates) {
          if (g.hit) continue;
          const gx = g.side === 'left' ? LANE_LEFT + (W / 2 - LANE_LEFT) / 2 : W / 2 + (LANE_RIGHT - W / 2) / 2;
          if (Math.abs(bullets[i].y - g.y) < 18 && Math.abs(bullets[i].x - gx) < 62) {
            if (g.op === 'add') g.val += 1;
            else if (g.op === 'sub') {
              g.val -= 1;
              if (g.val <= 0) {
                g.op = 'add';
                g.val = 1;
              }
            }
            spawnParticles(bullets[i].x, g.y, '#93c5fd', 3);
            consumed = true;
            break;
          }
        }
        if (consumed) {
          bullets.splice(i, 1);
          continue;
        }

        for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
          const en = enemies[eIdx];
          const rad = en.isBoss ? 36 : 24;
          if (Math.hypot(bullets[i].x - en.x, bullets[i].y - en.y) < rad) {
            en.hp -= 1;
            en.flashUntil = now + 70;
            spawnParticles(bullets[i].x, bullets[i].y, '#fde047', 4);
            bullets.splice(i, 1);
            if (en.hp <= 0) {
              const wasBoss = en.isBoss;
              spawnParticles(en.x, en.y, '#ef4444', wasBoss ? 22 : 12);
              if (wasBoss) shakeTimer = 0.25;
              enemies.splice(eIdx, 1);
              audio.playPop();
              if (wasBoss) {
                gameState = 'won';
                audio.playLevelUp();
                opts.onWin();
                showResultButtons(true);
              }
            }
            break;
          }
        }
      }

      for (const g of gates) {
        g.y += speed * dt;
        if (!g.hit && g.y >= H - 76 && g.y <= H - 40) {
          const isLeft = playerX < W / 2;
          if ((g.side === 'left' && isLeft) || (g.side === 'right' && !isLeft)) {
            g.hit = true;
            if (g.op === 'add') squad += g.val;
            else if (g.op === 'mul') squad *= g.val;
            else if (g.op === 'sub') squad -= g.val;
            else if (g.op === 'div') squad = Math.floor(squad / g.val);
            popupText = `${formatGate(g)} vojáků!`;
            popupTimer = 1.0;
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

      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        en.y += speed * dt;
        if (en.y >= H - 82 && Math.abs(en.x - playerX) < (en.isBoss ? 50 : 34)) {
          squad -= Math.max(1, Math.ceil(en.hp / 2));
          spawnParticles(en.x, en.y, '#ef4444', 14);
          shakeTimer = 0.2;
          enemies.splice(i, 1);
          audio.playError();
          if (squad <= 0) {
            squad = 0;
            gameState = 'lost';
            showResultButtons(false);
          } else if (en.isBoss) {
            gameState = 'won';
            audio.playLevelUp();
            opts.onWin();
            showResultButtons(true);
          }
        } else if (en.y > H + 40) {
          enemies.splice(i, 1);
        }
      }

      if (popupTimer > 0) popupTimer -= dt;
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

    const roadTopHalf = 68;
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

    // Symmetrical stone curbs along both edges of the road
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

    // Scrolling roadside trees cleanly outside the curbs
    if (treeImg.complete && treeImg.naturalWidth > 0) {
      for (let i = 0; i < 6; i++) {
        const ty = 70 + ((i * 75 + distance * 0.85) % (H - 40));
        const prog = Math.max(0, Math.min(1, (ty - 50) / (H - 50)));
        const roadLeft = (W / 2 - roadTopHalf) * (1 - prog) + roadBotLeft * prog;
        const roadRight = (W / 2 + roadTopHalf) * (1 - prog) + roadBotRight * prog;
        const tw = 26 + prog * 22;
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

    // Glowing 3D-framed glass multiplier gates fitted inside the perspective road
    for (const g of gates) {
      if (g.hit || g.y < 46 || g.y > H + 40) continue;
      const prog = Math.max(0, Math.min(1, (g.y - 50) / (H - 50)));
      const roadLeft = (W / 2 - roadTopHalf) * (1 - prog) + roadBotLeft * prog;
      const roadRight = (W / 2 + roadTopHalf) * (1 - prog) + roadBotRight * prog;
      const gx = g.side === 'left' ? roadLeft + 6 : W / 2 + 4;
      const gw = Math.max(36, (g.side === 'left' ? W / 2 - 4 - (roadLeft + 6) : roadRight - 6 - (W / 2 + 4)));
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

      // Metallic side pillars
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(gx - 2, g.y - 23, 5, 46);
      ctx.fillRect(gx + gw - 3, g.y - 23, 5, 46);

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(15 + prog * 4)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatGate(g), gx + gw / 2, g.y);
    }

    // Illustrated Enemies & Boss
    for (const en of enemies) {
      if (en.y < 36 || en.y > H + 50) continue;
      const sprite = en.isBoss ? bossImg : enemyImg;
      const drawW = en.isBoss ? 76 : 46;

      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(en.x, en.y + (en.isBoss ? 28 : 16), drawW * 0.4, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sprite.complete && sprite.naturalWidth > 0) {
        const drawH = (sprite.height / sprite.width) * drawW;
        ctx.save();
        if (en.flashUntil > now) ctx.filter = 'brightness(2)';
        ctx.drawImage(sprite, en.x - drawW / 2, en.y - drawH * 0.55, drawW, drawH);
        ctx.restore();
      }

      // HP badge / Boss bar
      if (en.isBoss) {
        const bw = 82;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(en.x - bw / 2, en.y - 46, bw, 9);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x - bw / 2, en.y - 46, bw * Math.max(0, en.hp / en.maxHp), 9);
      }
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.roundRect(en.x - 16, en.y + (en.isBoss ? 22 : 12), 32, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${en.hp}`, en.x, en.y + (en.isBoss ? 30 : 20));
    }

    // Bullets + Muzzle flash
    for (const b of bullets) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.4)';
      ctx.fillRect(b.x - 2, b.y, 4, 12);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (muzzleFlash > 0) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.beginPath();
      ctx.arc(playerX, H - 86, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Illustrated Blue Squad soldiers
    const drawCount = Math.min(12, Math.max(0, squad));
    for (let i = 0; i < drawCount; i++) {
      const row = Math.floor(i / 4);
      const col = (i % 4) - 1.5;
      const sx = playerX + col * 16;
      const sy = H - 56 + row * 12 + Math.sin(t * 14 + i) * 1.5;
      if (soldierImg.complete && soldierImg.naturalWidth > 0) {
        const sw = 26;
        const sh = (soldierImg.height / soldierImg.width) * sw;
        ctx.drawImage(soldierImg, sx - sw / 2, sy - sh * 0.65, sw, sh);
      }
    }

    // Dark glass squad count badge cleanly above soldiers' heads
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(playerX - 24, H - 118, 48, 20, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`👥 ${squad}`, playerX, H - 108);

    // Explosion particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.45);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Progress bar at top
    const pct = Math.min(1, distance / totalDistance);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(40, 12, W - 80, 9);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(40, 12, (W - 80) * pct, 9);

    if (popupTimer > 0 && popupText) {
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeText(popupText, W / 2, H / 2);
      ctx.fillText(popupText, W / 2, H / 2);
    }

    ctx.restore();
  }

  buildTrack();
  rafId = requestAnimationFrame(step);
}
