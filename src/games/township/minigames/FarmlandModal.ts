import { audio } from '../../../shared/audio';

interface ResourceNode {
  x: number;
  y: number;
  kind: 'wheat' | 'wood' | 'berry';
  respawnAt: number;
}

interface PopParticle {
  x: number;
  y: number;
  text: string;
  createdAt: number;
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
  let py = STALL_Y + 66;
  let facingLeft = false;
  let targetX: number | null = null;
  let targetY: number | null = null;
  let carrying: string[] = [];
  let deliveredTotal = 0;
  let timeLeft = 30;
  let finished = false;
  let rafId = 0;
  let lastTime = performance.now();
  const keys = new Set<string>();
  const popups: PopParticle[] = [];

  // Preload illustrated sprites
  const loadImg = (src: string) => {
    const im = new Image();
    im.src = src;
    return im;
  };
  const heroImg = loadImg('./sprites/farmer_hero.png');
  const barnImg = loadImg('./sprites/barn.png');
  const wheatImg = loadImg('./sprites/field_wheat.png');
  const treeImg = loadImg('./sprites/tree.png');
  const grassImg = loadImg('./sprites/grass_tile.jpg');
  const waterImg = loadImg('./sprites/water_tile.jpg');

  let grassPat: CanvasPattern | null = null;
  let waterPat: CanvasPattern | null = null;
  grassImg.onload = () => {
    grassPat = ctx.createPattern(grassImg, 'repeat');
  };
  waterImg.onload = () => {
    waterPat = ctx.createPattern(waterImg, 'repeat');
  };

  const nodes: ResourceNode[] = [];
  const kinds: ResourceNode['kind'][] = ['wheat', 'wood', 'berry'];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 92 + (i % 2) * 44;
    nodes.push({
      x: Math.max(44, Math.min(W - 44, STALL_X + Math.cos(angle) * dist)),
      y: Math.max(52, Math.min(H - 44, STALL_Y + Math.sin(angle) * dist)),
      kind: kinds[i % kinds.length],
      respawnAt: 0,
    });
  }

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal runner-modal ts-modal-fullscreen">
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
        <span class="muted">Běhej prstem/myší nebo WASD, sbírej úrodu a nos ji ke stodole uprostřed!</span>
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
        const dx = (vx / len) * 165 * dt;
        px += dx;
        py += (vy / len) * 165 * dt;
        if (Math.abs(dx) > 0.2) facingLeft = dx < 0;
      } else if (targetX !== null && targetY !== null) {
        const dx = targetX - px;
        const dy = targetY - py;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const stepX = (dx / dist) * 175 * dt;
          px += stepX;
          py += (dy / dist) * 175 * dt;
          if (Math.abs(stepX) > 0.2) facingLeft = stepX < 0;
        }
      }

      px = Math.max(30, Math.min(W - 30, px));
      py = Math.max(34, Math.min(H - 30, py));

      if (carrying.length < 12) {
        for (const n of nodes) {
          if (n.respawnAt > now) continue;
          if (Math.hypot(px - n.x, py - n.y) < 28) {
            const ico = n.kind === 'wheat' ? '🌾' : n.kind === 'wood' ? '🪵' : '🍓';
            carrying.push(ico);
            n.respawnAt = now + 3200;
            audio.playHarvest();
            popups.push({ x: n.x, y: n.y - 12, text: `+1 ${ico}`, createdAt: now });
            bagEl.textContent = String(carrying.length);
            if (carrying.length >= 12) break;
          }
        }
      }

      if (carrying.length > 0 && Math.hypot(px - STALL_X, py - STALL_Y) < 38) {
        const amt = carrying.length;
        deliveredTotal += amt;
        carrying = [];
        audio.playCoin();
        popups.push({ x: STALL_X, y: STALL_Y - 26, text: `+${amt * 4} 🪙`, createdAt: now });
        scoreEl.textContent = String(deliveredTotal);
        bagEl.textContent = '0';
      }

      if (timeLeft <= 0) {
        finished = true;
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
    const t = now / 1000;

    // Animated ocean water border
    if (waterPat) {
      ctx.save();
      const shift = (t * 14) % 512;
      ctx.translate(shift, shift);
      ctx.fillStyle = waterPat;
      ctx.fillRect(-shift, -shift, W + 512, H + 512);
      ctx.restore();
    } else {
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, 0, W, H);
    }

    // Sandy beach island border
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.roundRect(14, 14, W - 28, H - 28, 30);
    ctx.fill();

    // Lush painted grass island
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(22, 22, W - 44, H - 44, 24);
    ctx.clip();
    ctx.fillStyle = grassPat ?? '#65b96b';
    ctx.fillRect(22, 22, W - 44, H - 44);
    ctx.restore();

    // Central illustrated Barn drop-off zone
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
    ctx.beginPath();
    ctx.ellipse(STALL_X, STALL_Y + 8, 36, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    if (barnImg.complete && barnImg.naturalWidth > 0) {
      const bw = 64;
      const bh = (barnImg.height / barnImg.width) * bw;
      ctx.drawImage(barnImg, STALL_X - bw / 2, STALL_Y + 14 - bh, bw, bh);
    }

    // Resource patches (illustrated wheat plots, trees, berry bushes)
    for (const n of nodes) {
      if (n.respawnAt > now) {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath();
        ctx.ellipse(n.x, n.y + 4, 14, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (n.kind === 'wheat' && wheatImg.complete && wheatImg.naturalWidth > 0) {
        const w = 42;
        const h = (wheatImg.height / wheatImg.width) * w;
        ctx.drawImage(wheatImg, n.x - w / 2, n.y - h * 0.6, w, h);
      } else if (n.kind === 'wood' && treeImg.complete && treeImg.naturalWidth > 0) {
        const w = 40;
        const h = (treeImg.height / treeImg.width) * w;
        ctx.drawImage(treeImg, n.x - w / 2, n.y - h * 0.72, w, h);
      } else {
        // Berry bush
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(n.x, n.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        for (const [ox, oy] of [[-4, -3], [5, -2], [0, 5]]) {
          ctx.beginPath();
          ctx.arc(n.x + ox, n.y + oy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Illustrated Farmer Hero with walking bob & directional flip
    const bob = Math.abs(Math.sin(t * 10)) * 2.5;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(px, py + 8, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (heroImg.complete && heroImg.naturalWidth > 0) {
      const hw = 44;
      const hh = (heroImg.height / heroImg.width) * hw;
      ctx.save();
      ctx.translate(px, py + 10 - bob);
      if (facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(heroImg, -hw / 2, -hh, hw, hh);
      ctx.restore();
    }

    // Visible stack on hero's back
    carrying.forEach((ico, idx) => {
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ico, px, py - 32 - idx * 6);
    });

    // Floating popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const age = (now - popups[i].createdAt) / 800;
      if (age >= 1) {
        popups.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(popups[i].text, popups[i].x, popups[i].y - age * 24);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(popups[i].text, popups[i].x, popups[i].y - age * 24);
      ctx.restore();
    }
  }

  rafId = requestAnimationFrame(step);
}
