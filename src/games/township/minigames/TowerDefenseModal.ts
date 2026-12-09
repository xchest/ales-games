import { audio } from '../../../shared/audio';
import {
  computeTdRewards,
  createTdState,
  placeTower,
  TD_PATH,
  tickTd,
  TOWER_DEFS,
  TOWER_PADS,
  type TowerKind,
  upgradeTower,
} from './TowerDefenseEngine';

export interface TowerDefenseOptions {
  onWin: (rewards: { coins: number; challengePoints: number }) => void;
  onClose: () => void;
}

export function openTowerDefenseModal(container: HTMLElement, opts: TowerDefenseOptions): void {
  let state = createTdState();
  let selectedPadId: number | null = 0;
  let speedMult = 1;
  let rafId = 0;
  let lastTs = performance.now();
  let awarded = false;
  let destroyed = false;

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal td-modal ts-modal-fullscreen">
      <div class="modal-head">
        <h3>🛡️ Obrana pokladnice — Tower Defense</h3>
        <button class="modal-close" id="td-close">✕</button>
      </div>
      <div class="td-hud">
        <div class="td-stat" id="td-vault">💰 Pokladnice: 6/6</div>
        <div class="td-stat" id="td-gold">🪙 Zlato: 75</div>
        <div class="td-stat" id="td-wave">🌊 Vlna 1/4</div>
        <button class="splash-chip-btn td-speed-btn" id="td-speed">1×</button>
      </div>
      <div class="td-canvas-wrap">
        <canvas class="td-canvas" id="td-canvas"></canvas>
      </div>
      <div class="td-bar" id="td-bar"></div>
      <div class="m3-result-overlay hidden" id="td-result-overlay"></div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('#td-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const vaultEl = container.querySelector<HTMLElement>('#td-vault')!;
  const goldEl = container.querySelector<HTMLElement>('#td-gold')!;
  const waveEl = container.querySelector<HTMLElement>('#td-wave')!;
  const speedBtn = container.querySelector<HTMLButtonElement>('#td-speed')!;
  const barEl = container.querySelector<HTMLElement>('#td-bar')!;
  const overlayEl = container.querySelector<HTMLElement>('#td-result-overlay')!;

  const syncCanvasSize = (): void => {
    const wrap = container.querySelector<HTMLElement>('.td-canvas-wrap');
    if (!wrap) return;
    const size = Math.max(240, Math.min(wrap.clientWidth, wrap.clientHeight, 620));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    const px = Math.round(size * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
  };

  const renderBar = (): void => {
    const existing = selectedPadId !== null ? state.towers.find((t) => t.padId === selectedPadId) : undefined;
    const padLabel = selectedPadId !== null ? `Pozice #${selectedPadId + 1}` : 'Vyber křížek na mapě';
    if (existing) {
      const def = TOWER_DEFS[existing.kind];
      const upgCost = Math.round(def.cost * 0.85 * existing.level);
      const canUpg = existing.level < 3 && state.gold >= upgCost;
      barEl.innerHTML = `
        <div class="td-bar-info">${def.icon} ${def.name} (Lvl ${existing.level}) • ${padLabel}</div>
        <button class="btn-primary td-build-btn" id="td-upg" ${!canUpg ? 'disabled' : ''}>
          ${existing.level >= 3 ? 'MAX LEVEL' : `⬆️ Vylepšit (${upgCost} 🪙)`}
        </button>
      `;
      barEl.querySelector('#td-upg')?.addEventListener('click', () => {
        if (selectedPadId !== null && upgradeTower(state, selectedPadId)) {
          audio.playChime();
          renderBar();
        } else {
          audio.playError();
        }
      });
      return;
    }

    barEl.innerHTML = (['sling', 'ice', 'cannon'] as TowerKind[])
      .map((kind) => {
        const def = TOWER_DEFS[kind];
        const disabled = selectedPadId === null || state.gold < def.cost;
        return `
          <button class="m3-booster-btn td-build-btn" data-td-kind="${kind}" ${disabled ? 'disabled' : ''}>
            ${def.icon}<span>${def.name}</span><em>${def.cost}🪙</em>
          </button>
        `;
      })
      .join('');

    barEl.querySelectorAll<HTMLButtonElement>('[data-td-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (selectedPadId === null) return;
        const kind = btn.dataset.tdKind as TowerKind;
        if (placeTower(state, selectedPadId, kind)) {
          audio.playChime();
          renderBar();
        } else {
          audio.playError();
        }
      });
    });
  };

  const renderOverlay = (): void => {
    if (state.phase === 'playing') return;
    if (state.phase === 'won' && !awarded) {
      awarded = true;
      const rew = computeTdRewards(state);
      opts.onWin(rew);
      overlayEl.classList.remove('hidden');
      overlayEl.innerHTML = `
        <div class="m3-result win">
          <div class="m3-result-crown">🏆</div>
          <h4>Pokladnice ubráněna!</h4>
          <div class="m3-result-pts">+${rew.coins} 🪙 • +${rew.challengePoints} 🏅</div>
          <div class="modal-actions-row">
            <button class="btn-primary m3-result-cta" id="td-replay">Hrát znovu ▶</button>
            <button class="btn-secondary btn-sm" id="td-done">Zpět do města</button>
          </div>
        </div>
      `;
    } else if (state.phase === 'lost') {
      overlayEl.classList.remove('hidden');
      overlayEl.innerHTML = `
        <div class="m3-result lose">
          <div class="m3-result-crown">🐒</div>
          <h4>Opice ukradly všechno zlato!</h4>
          <div class="modal-actions-row">
            <button class="btn-primary m3-result-cta" id="td-replay">Zkusit znovu ▶</button>
            <button class="btn-secondary btn-sm" id="td-done">Zpět do města</button>
          </div>
        </div>
      `;
    }
    overlayEl.querySelector('#td-replay')?.addEventListener('click', () => {
      state = createTdState();
      awarded = false;
      overlayEl.classList.add('hidden');
      renderBar();
    });
    overlayEl.querySelector('#td-done')?.addEventListener('click', cleanupAndClose);
  };

  const draw = (): void => {
    syncCanvasSize();
    const w = canvas.width;
    const h = canvas.height;
    const sx = (nx: number) => (nx / 100) * w;
    const sy = (ny: number) => (ny / 100) * h;

    // Lush jungle meadow
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#4d7c0f');
    bg.addColorStop(1, '#365314');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Winding sandy path
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = w * 0.11;
    ctx.beginPath();
    TD_PATH.forEach((p, idx) => (idx === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.stroke();

    ctx.strokeStyle = '#e6cfa8';
    ctx.lineWidth = w * 0.085;
    ctx.beginPath();
    TD_PATH.forEach((p, idx) => (idx === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.stroke();

    // Jungle entry & Treasury Vault
    ctx.font = `${Math.round(w * 0.065)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌴', sx(TD_PATH[0].x), sy(TD_PATH[0].y));
    const end = TD_PATH[TD_PATH.length - 1];
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.beginPath();
    ctx.arc(sx(end.x), sy(end.y), w * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('🏦', sx(end.x), sy(end.y));

    // Tower pads & built towers
    for (const pad of TOWER_PADS) {
      const px = sx(pad.x);
      const py = sy(pad.y);
      const tower = state.towers.find((t) => t.padId === pad.id);
      const isSel = selectedPadId === pad.id;

      if (isSel) {
        const range = tower ? TOWER_DEFS[tower.kind].range + (tower.level - 1) * 3 : 25;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
        ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, sx(range), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = tower ? '#78350f' : isSel ? '#fef08a' : '#fef3c7';
      ctx.strokeStyle = isSel ? '#f59e0b' : '#b45309';
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.beginPath();
      ctx.arc(px, py, w * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `${Math.round(w * 0.055)}px sans-serif`;
      if (tower) {
        ctx.fillText(TOWER_DEFS[tower.kind].icon, px, py);
        ctx.font = `bold ${Math.round(w * 0.024)}px sans-serif`;
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`★${tower.level}`, px, py + w * 0.045);
      } else {
        ctx.fillStyle = '#92400e';
        ctx.font = `bold ${Math.round(w * 0.045)}px sans-serif`;
        ctx.fillText('+', px, py);
      }
    }

    // Monkeys
    for (const m of state.monkeys) {
      const mx = sx(m.x);
      const my = sy(m.y);
      if (m.slowTimer > 0) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(mx, my, w * 0.044, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = `${Math.round(w * (m.kind === 'gorilla' ? 0.068 : 0.054))}px sans-serif`;
      const icon = m.kind === 'gorilla' ? '🦍' : m.kind === 'runner' ? '🐵' : '🐒';
      ctx.fillText(icon, mx, my);
      if (m.carryingGold) {
        ctx.font = `${Math.round(w * 0.036)}px sans-serif`;
        ctx.fillText('💰', mx + w * 0.03, my - w * 0.03);
      }
      // HP bar
      const bw = w * 0.07;
      const bh = Math.max(3, w * 0.01);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(mx - bw / 2, my - w * 0.045, bw, bh);
      ctx.fillStyle = m.carryingGold ? '#f59e0b' : '#22c55e';
      ctx.fillRect(mx - bw / 2, my - w * 0.045, bw * Math.max(0, m.hp / m.maxHp), bh);
    }

    // Projectiles
    for (const p of state.projectiles) {
      ctx.strokeStyle = p.kind === 'ice' ? '#38bdf8' : p.kind === 'cannon' ? '#f97316' : '#fef08a';
      ctx.lineWidth = Math.max(2.5, w * 0.008);
      ctx.beginPath();
      ctx.moveTo(sx(p.fromX), sy(p.fromY));
      ctx.lineTo(sx(p.toX), sy(p.toY));
      ctx.stroke();
    }

    // Popups
    ctx.font = `bold ${Math.round(w * 0.032)}px sans-serif`;
    for (const pop of state.popups) {
      ctx.fillStyle = '#fef08a';
      ctx.fillText(pop.text, sx(pop.x), sy(pop.y));
    }

    vaultEl.textContent = `💰 Pokladnice: ${state.vaultBags}/${state.maxVaultBags}`;
    goldEl.textContent = `🪙 Zlato: ${state.gold}`;
    waveEl.textContent = `🌊 Vlna ${state.wave}/${state.maxWaves}`;
  };

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 100;
    const ny = ((e.clientY - rect.top) / rect.height) * 100;
    let bestId: number | null = null;
    let bestDist = 11;
    for (const pad of TOWER_PADS) {
      const d = Math.hypot(pad.x - nx, pad.y - ny);
      if (d < bestDist) {
        bestDist = d;
        bestId = pad.id;
      }
    }
    if (bestId !== null) {
      audio.playPop();
      selectedPadId = bestId;
      renderBar();
    }
  });

  speedBtn.addEventListener('click', () => {
    audio.playPop();
    speedMult = speedMult === 1 ? 2 : 1;
    speedBtn.textContent = `${speedMult}×`;
  });

  const onVis = (): void => {
    lastTs = performance.now();
  };
  document.addEventListener('visibilitychange', onVis);

  const cleanupAndClose = (): void => {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVis);
    opts.onClose();
  };

  container.querySelector('#td-close')?.addEventListener('click', cleanupAndClose);

  const loop = (ts: number): void => {
    if (destroyed) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const prevGold = state.gold;
    const prevPhase = state.phase;
    for (let i = 0; i < speedMult; i++) tickTd(state, dt);
    if (state.gold !== prevGold) renderBar();
    draw();
    if (state.phase !== prevPhase) renderOverlay();
    rafId = requestAnimationFrame(loop);
  };

  renderBar();
  draw();
  rafId = requestAnimationFrame(loop);
}
