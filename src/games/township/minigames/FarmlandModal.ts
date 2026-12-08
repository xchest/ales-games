import { audio } from '../../../shared/audio';

interface ResourceNode {
  x: number;
  y: number;
  kind: 'wheat' | 'wood' | 'berry' | 'stone';
  icon: string;
  respawnAt: number;
}

export interface FarmlandOptions {
  eraName: string;
  onComplete: (collectedCount: number) => void;
  onClose: () => void;
}

export function openFarmlandModal(container: HTMLElement, opts: FarmlandOptions): void {
  const W = 340;
  const H = 400;
  const STALL_X = W / 2;
  const STALL_Y = H / 2;

  let px = STALL_X;
  let py = STALL_Y + 60;
  let targetX: number | null = null;
  let targetY: number | null = null;
  let carrying: string[] = [];
  let deliveredTotal = 0;
  let timeLeft = 30;
  let finished = false;
  let rafId = 0;
  let lastTime = performance.now();
  const keys = new Set<string>();

  const nodes: ResourceNode[] = [];
  const kinds: { kind: ResourceNode['kind']; icon: string }[] = [
    { kind: 'wheat', icon: '🌾' },
    { kind: 'wood', icon: '🪵' },
    { kind: 'berry', icon: '🍓' },
    { kind: 'stone', icon: '🪨' },
  ];

  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const dist = 85 + (i % 2) * 52;
    const k = kinds[i % kinds.length];
    nodes.push({
      x: Math.max(28, Math.min(W - 28, STALL_X + Math.cos(angle) * dist)),
      y: Math.max(36, Math.min(H - 28, STALL_Y + Math.sin(angle) * dist)),
      kind: k.kind,
      icon: k.icon,
      respawnAt: 0,
    });
  }

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal runner-modal">
      <div class="modal-head">
        <h3>🌾 Farmland Sběr — ${opts.eraName}</h3>
        <button class="modal-close" id="fl-close">✕</button>
      </div>
      <div class="m3-hud">
        <span>Odevzdáno: <strong id="fl-score">0</strong></span>
        <span>Batoh: <strong id="fl-bag">0</strong>/12</span>
        <span>⏱️ <strong id="fl-time">30</strong>s</span>
      </div>
      <canvas id="fl-canvas" width="${W}" height="${H}" class="runner-canvas"></canvas>
      <div id="fl-footer" class="runner-footer">
        <span class="muted">Běhej prstem/myší nebo WASD, sbírej suroviny a nos je do tábora uprostřed!</span>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('#fl-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const scoreEl = container.querySelector<HTMLElement>('#fl-score')!;
  const bagEl = container.querySelector<HTMLElement>('#fl-bag')!;
  const timeEl = container.querySelector<HTMLElement>('#fl-time')!;
  const footer = container.querySelector<HTMLElement>('#fl-footer')!;

  function cleanup(): void {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  function closeModal(): void {
    cleanup();
    opts.onClose();
  }

  container.querySelector('#fl-close')?.addEventListener('click', closeModal);

  const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let dragging = false;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    const rect = canvas.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width) * W;
    targetY = ((e.clientY - rect.top) / rect.height) * H;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const rect = canvas.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width) * W;
    targetY = ((e.clientY - rect.top) / rect.height) * H;
  });
  canvas.addEventListener('pointerup', () => {
    dragging = false;
    targetX = null;
    targetY = null;
  });

  function step(now: number): void {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!finished) {
      timeLeft = Math.max(0, timeLeft - dt);
      timeEl.textContent = String(Math.ceil(timeLeft));

      let vx = 0;
      let vy = 0;
      if (keys.has('w') || keys.has('arrowup')) vy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) vy += 1;
      if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
      if (keys.has('d') || keys.has('arrowright')) vx += 1;

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        px += (vx / len) * 165 * dt;
        py += (vy / len) * 165 * dt;
      } else if (targetX !== null && targetY !== null) {
        const dx = targetX - px;
        const dy = targetY - py;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          px += (dx / dist) * 175 * dt;
          py += (dy / dist) * 175 * dt;
        }
      }

      px = Math.max(18, Math.min(W - 18, px));
      py = Math.max(22, Math.min(H - 18, py));

      // Auto-harvest resources
      if (carrying.length < 12) {
        for (const n of nodes) {
          if (n.respawnAt > now) continue;
          if (Math.hypot(px - n.x, py - n.y) < 26) {
            carrying.push(n.icon);
            n.respawnAt = now + 3500;
            audio.playHarvest();
            bagEl.textContent = String(carrying.length);
            if (carrying.length >= 12) break;
          }
        }
      }

      // Auto-dropoff at center camp/stall
      if (carrying.length > 0 && Math.hypot(px - STALL_X, py - STALL_Y) < 34) {
        deliveredTotal += carrying.length;
        carrying = [];
        audio.playCoin();
        scoreEl.textContent = String(deliveredTotal);
        bagEl.textContent = '0';
      }

      if (timeLeft <= 0) {
        finished = true;
        // Count remaining items in bag as partial delivery
        const finalCount = deliveredTotal + carrying.length;
        carrying = [];
        scoreEl.textContent = String(finalCount);
        opts.onComplete(finalCount);
        footer.innerHTML = `
          <div class="m3-result win">
            <strong>🎉 Sklizeno ${finalCount} ks surovin!</strong>
            <button class="btn-primary btn-sm" id="fl-done">Zpět do města</button>
          </div>
        `;
        footer.querySelector('#fl-done')?.addEventListener('click', closeModal);
      }
    }

    draw(now);
    rafId = requestAnimationFrame(step);
  }

  function draw(now: number): void {
    // Sunlit meadow island
    ctx.fillStyle = '#65b96b';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#74c67a';
    ctx.beginPath();
    ctx.roundRect(14, 14, W - 28, H - 28, 22);
    ctx.fill();

    // Central Camp / Drop-off Stall
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(STALL_X, STALL_Y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏕️', STALL_X, STALL_Y);

    // Resource nodes
    for (const n of nodes) {
      if (n.respawnAt > now) {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 10, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '20px sans-serif';
        ctx.fillText(n.icon, n.x, n.y + 1);
      }
    }

    // Player shadow & body
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(px, py + 12, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Visible stack on player's back!
    carrying.forEach((ico, idx) => {
      ctx.font = '13px sans-serif';
      ctx.fillText(ico, px, py - 14 - idx * 5);
    });
  }

  rafId = requestAnimationFrame(step);
}
