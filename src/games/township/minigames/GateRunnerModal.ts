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
}

interface Bullet {
  x: number;
  y: number;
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
  const LANE_LEFT = 32;
  const LANE_RIGHT = W - 32;

  let mode: 'attack' | 'defense' = 'attack';
  let squad = 3 + Math.floor(opts.stage / 2);
  let playerX = W / 2;
  let targetX = W / 2;
  let fireTimer = 0;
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
  const keys = new Set<string>();

  function buildTrack(): void {
    gates.length = 0;
    enemies.length = 0;
    bullets.length = 0;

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

      // Enemy squad between gate rows
      enemies.push({
        y: gy - 135,
        x: i % 2 === 0 ? W * 0.34 : W * 0.66,
        hp: 6 + opts.stage * 5 + i * 2,
        maxHp: 6 + opts.stage * 5 + i * 2,
        isBoss: false,
      });
    }

    // Final Stage Boss
    const bossHp = 28 + opts.stage * 22;
    enemies.push({
      y: -(gateRows + 1) * 270 - 120,
      x: W / 2,
      hp: bossHp,
      maxHp: bossHp,
      isBoss: true,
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

    if (gameState === 'playing') {
      const speed = mode === 'defense' ? 115 : 135;
      distance += speed * dt;

      if (keys.has('a') || keys.has('arrowleft')) targetX -= 240 * dt;
      if (keys.has('d') || keys.has('arrowright')) targetX += 240 * dt;
      targetX = Math.max(LANE_LEFT + 18, Math.min(LANE_RIGHT - 18, targetX));
      playerX += (targetX - playerX) * Math.min(1, dt * 14);

      // Auto-fire bullets
      fireTimer += dt;
      const fireRate = Math.max(0.08, 0.24 - Math.min(0.14, squad * 0.004));
      if (fireTimer >= fireRate) {
        fireTimer = 0;
        const shots = Math.min(3, 1 + Math.floor(squad / 12));
        for (let s = 0; s < shots; s++) {
          const offset = (s - (shots - 1) / 2) * 10;
          bullets.push({ x: playerX + offset, y: H - 78 });
        }
      }

      // Move bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y -= 440 * dt;
        if (bullets[i].y < -20) {
          bullets.splice(i, 1);
          continue;
        }

        // Check gate hits (shooting a gate upgrades it!)
        let consumed = false;
        for (const g of gates) {
          if (g.hit) continue;
          const gx = g.side === 'left' ? LANE_LEFT + (W / 2 - LANE_LEFT) / 2 : W / 2 + (LANE_RIGHT - W / 2) / 2;
          if (Math.abs(bullets[i].y - g.y) < 16 && Math.abs(bullets[i].x - gx) < 62) {
            if (g.op === 'add') g.val += 1;
            else if (g.op === 'sub') {
              g.val -= 1;
              if (g.val <= 0) {
                g.op = 'add';
                g.val = 1;
              }
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          bullets.splice(i, 1);
          continue;
        }

        // Check enemy hits
        for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
          const en = enemies[eIdx];
          const rad = en.isBoss ? 34 : 22;
          if (Math.hypot(bullets[i].x - en.x, bullets[i].y - en.y) < rad) {
            en.hp -= 1;
            bullets.splice(i, 1);
            if (en.hp <= 0) {
              const wasBoss = en.isBoss;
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

      // Move gates & check squad pass
      for (const g of gates) {
        g.y += speed * dt;
        if (!g.hit && g.y >= H - 72 && g.y <= H - 40) {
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

      // Move enemies & check collision with player squad
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        en.y += speed * dt;
        if (en.y >= H - 78 && Math.abs(en.x - playerX) < (en.isBoss ? 48 : 34)) {
          squad -= Math.max(1, Math.ceil(en.hp / 2));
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
        } else if (en.y > H + 30) {
          enemies.splice(i, 1);
        }
      }

      if (popupTimer > 0) popupTimer -= dt;
    }

    draw();
    rafId = requestAnimationFrame(step);
  }

  function draw(): void {
    // Sky horizon + 3D perspective receding road
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 70);
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, 70);

    // Grass sides
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 50, W, H - 50);

    // Perspective road trapezoid
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 76, 50);
    ctx.lineTo(W / 2 + 76, 50);
    ctx.lineTo(LANE_RIGHT + 14, H);
    ctx.lineTo(LANE_LEFT - 14, H);
    ctx.closePath();
    ctx.fill();

    // Road curb lines
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 76, 50);
    ctx.lineTo(LANE_LEFT - 14, H);
    ctx.moveTo(W / 2 + 76, 50);
    ctx.lineTo(LANE_RIGHT + 14, H);
    ctx.stroke();

    // Scrolling lane dashes
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 18]);
    ctx.lineDashOffset = -distance;
    ctx.beginPath();
    ctx.moveTo(W / 2, 50);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gates (glowing glass panels)
    for (const g of gates) {
      if (g.hit || g.y < 36 || g.y > H + 40) continue;
      const gx = g.side === 'left' ? LANE_LEFT + 6 : W / 2 + 4;
      const gw = W / 2 - LANE_LEFT - 10;
      const isGood = g.op === 'add' || g.op === 'mul';
      const grad = ctx.createLinearGradient(gx, g.y - 20, gx, g.y + 20);
      grad.addColorStop(0, isGood ? 'rgba(59, 130, 246, 0.85)' : 'rgba(239, 68, 68, 0.85)');
      grad.addColorStop(1, isGood ? 'rgba(29, 78, 216, 0.65)' : 'rgba(153, 27, 27, 0.65)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(gx, g.y - 20, gw, 40, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatGate(g), gx + gw / 2, g.y);
    }

    // Enemies with HP bar & soldier helmets
    for (const en of enemies) {
      if (en.y < 30 || en.y > H + 50) continue;
      const r = en.isBoss ? 30 : 18;
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(en.x, en.y + r * 0.75, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = en.isBoss ? '#7f1d1d' : '#dc2626';
      ctx.beginPath();
      ctx.arc(en.x, en.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Boss HP bar
      if (en.isBoss) {
        const bw = 72;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(en.x - bw / 2, en.y - r - 14, bw, 7);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x - bw / 2, en.y - r - 14, bw * Math.max(0, en.hp / en.maxHp), 7);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${en.isBoss ? 14 : 12}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${en.isBoss ? '👹 ' : ''}${en.hp}`, en.x, en.y);
    }

    // Bullets with glow trail
    for (const b of bullets) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.fillRect(b.x - 2, b.y, 4, 12);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blue Squad soldiers (helmet + torso + rifle)
    const drawCount = Math.min(18, Math.max(0, squad));
    for (let i = 0; i < drawCount; i++) {
      const row = Math.floor(i / 5);
      const col = (i % 5) - 2;
      const sx = playerX + col * 12;
      const sy = H - 62 + row * 12;
      // Torso
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Helmet
      ctx.fillStyle = '#93c5fd';
      ctx.beginPath();
      ctx.arc(sx, sy - 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Rifle
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy);
      ctx.lineTo(sx + 3, sy - 8);
      ctx.stroke();
    }

    // Squad count badge
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.roundRect(playerX - 24, H - 94, 48, 22, 11);
    ctx.fill();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`👥 ${squad}`, playerX, H - 83);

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
  }

  buildTrack();
  rafId = requestAnimationFrame(step);
}
