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

const RAID_TOWERS: Record<TowerKind, { name: string; icon: string; effect: string }> = {
  sling: { name: 'Vrhači', icon: 'spear', effect: 'Rychlá střelba' },
  ice: { name: 'Mrazivý totem', icon: 'sapphire', effect: 'Zpomaluje' },
  cannon: { name: 'Katapult', icon: 'clay-vessel', effect: 'Zásah do skupiny' },
};

function raidIcon(asset: string): string {
  return `<img class="td-raid-icon" src="./minigames/${asset}.webp" alt="">`;
}

export interface TowerDefenseOptions {
  raid?: { loss: number; pressure: number };
  onLoss?: () => string | void;
  onWin: (rewards: { coins: number; challengePoints: number }) => string | void;
  onClose: () => void;
}

export function openTowerDefenseModal(container: HTMLElement, opts: TowerDefenseOptions): () => void {
  const raid = opts.raid;
  let state = createTdState(raid ? 1 + raid.pressure : undefined);
  let started = !raid;
  let selectedPadId: number | null = 0;
  let speedMult = 1;
  let rafId = 0;
  let lastTs = performance.now();
  let awarded = false;
  let destroyed = false;
  const art = raid ? Object.fromEntries(
    Object.entries({
      bandit: './minigames/bandit.webp',
      chest: './minigames/chest.webp',
      coin: './minigames/coin.webp',
      spear: './minigames/spear.webp',
      sapphire: './minigames/sapphire.webp',
      'clay-vessel': './minigames/clay-vessel.webp',
      ground: './sprites/grass_tile.jpg',
      tree: './sprites/africa_baobab.png',
    }).map(([asset, src]) => {
      const image = new Image();
      image.src = src;
      return [asset, image];
    })
  ) : {};

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal td-modal ts-modal-fullscreen ${raid ? 'td-raid' : ''}">
      <div class="modal-head">
        <h3>${raid ? 'Obrana osady' : '🛡️ Obrana pokladnice — Tower Defense'}</h3>
        <button class="modal-close" id="td-close" aria-label="Zavřít obranu">✕</button>
      </div>
      <div class="td-hud">
        <div class="td-stat" id="td-vault">💰 Pokladnice: 6/6</div>
        <div class="td-stat" id="td-gold">🪙 Zlato: 75</div>
        <div class="td-stat" id="td-wave">🌊 Vlna 1/${state.maxWaves}</div>
        <button class="splash-chip-btn td-speed-btn" id="td-speed" aria-label="Změnit rychlost obrany">1×</button>
      </div>
      ${raid ? `<div class="td-raid-stakes">
        <span>${raidIcon('coin')} V ohrožení <strong>${raid.loss} mincí</strong></span>
        <span>Tlak zlodějů ${raid.pressure}/3</span>
      </div>` : ''}
      <div class="td-canvas-wrap">
        <canvas class="td-canvas" id="td-canvas" aria-label="Stezka k pokladnici a obranná stanoviště"${raid ? ' tabindex="-1"' : ''}></canvas>
      </div>
      <div class="td-bar" id="td-bar"></div>
      ${raid ? `<div class="td-raid-controls">
        <p id="td-raid-hint">Vyber <strong>+</strong> u stezky a postav obranu. Pak spusť nájezd.</p>
        <button class="btn-primary" id="td-raid-start">Spustit nájezd</button>
      </div>` : ''}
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
    const padLabel = selectedPadId !== null ? `Stanoviště ${selectedPadId + 1}` : 'Vyber křížek na mapě';
    if (existing) {
      const def = TOWER_DEFS[existing.kind];
      const upgCost = Math.round(def.cost * 0.85 * existing.level);
      const canUpg = existing.level < 3 && state.gold >= upgCost;
      barEl.innerHTML = `
        <div class="td-bar-info">${raid ? raidIcon(RAID_TOWERS[existing.kind].icon) : def.icon}
          <span>${raid ? RAID_TOWERS[existing.kind].name : def.name} · úroveň ${existing.level}<small>${padLabel}</small></span></div>
        <button class="btn-primary td-build-btn" id="td-upg" ${!canUpg ? 'disabled' : ''}>
          ${existing.level >= 3 ? 'Nejvyšší úroveň' : `Vylepšit · ${upgCost} ${raid ? raidIcon('coin') : '🪙'}`}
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
            ${raid ? raidIcon(RAID_TOWERS[kind].icon) : def.icon}
            <span>${raid ? RAID_TOWERS[kind].name : def.name}</span>
            ${raid ? `<small>${RAID_TOWERS[kind].effect}</small>` : ''}
            <em>${def.cost}${raid ? raidIcon('coin') : '🪙'}</em>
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
      const summary = opts.onWin(rew);
      overlayEl.classList.remove('hidden');
      overlayEl.innerHTML = `
        <div class="m3-result win">
          <div class="m3-result-crown">${raid ? raidIcon('chest') : '🏆'}</div>
          <h4>Pokladnice ubráněna!</h4>
          <div class="m3-result-pts" id="td-reward"></div>
          <div class="modal-actions-row">
            ${raid ? '' : '<button class="btn-primary m3-result-cta" id="td-replay">Hrát znovu ▶</button>'}
            <button class="btn-secondary btn-sm" id="td-done">${raid ? 'Zpět k výpravám' : 'Zpět do města'}</button>
          </div>
        </div>
      `;
      overlayEl.querySelector('#td-reward')!.textContent = summary ?? `+${rew.coins} 🪙 • +${rew.challengePoints} 🏅`;
    } else if (state.phase === 'lost') {
      const summary = opts.onLoss?.();
      overlayEl.classList.remove('hidden');
      overlayEl.innerHTML = `
        <div class="m3-result lose">
          <div class="m3-result-crown">${raid ? raidIcon('bandit') : '🐒'}</div>
          <h4>${raid ? 'Obrana padla' : 'Opice ukradly všechno zlato!'}</h4>
          ${summary ? '<p class="m3-result-pts" id="td-loss"></p>' : ''}
          <div class="modal-actions-row">
            ${raid ? '' : '<button class="btn-primary m3-result-cta" id="td-replay">Zkusit znovu ▶</button>'}
            <button class="btn-secondary btn-sm" id="td-done">${raid ? 'Zpět k výpravám' : 'Zpět do města'}</button>
          </div>
        </div>
      `;
      if (summary) overlayEl.querySelector('#td-loss')!.textContent = summary;
    }
    overlayEl.querySelector('#td-replay')?.addEventListener('click', () => {
      state = createTdState();
      awarded = false;
      overlayEl.classList.add('hidden');
      renderBar();
    });
    overlayEl.querySelector('#td-done')?.addEventListener('click', cleanupAndClose);
  };

  const drawIcon = (asset: string, x: number, y: number, size: number, mirrored = false): void => {
    const image = art[asset];
    if (!image?.complete || !image.naturalWidth) return;
    const height = size * image.height / image.width;
    ctx.save();
    ctx.translate(x, y);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(image, -size / 2, -height / 2, size, height);
    ctx.restore();
  };

  const draw = (): void => {
    syncCanvasSize();
    const w = canvas.width;
    const h = canvas.height;
    const sx = (nx: number) => (nx / 100) * w;
    const sy = (ny: number) => (ny / 100) * h;

    // Lush jungle meadow
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, raid ? '#3d5450' : '#4d7c0f');
    bg.addColorStop(1, raid ? '#222f2d' : '#365314');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (art.ground?.complete && art.ground.naturalWidth) {
      ctx.globalAlpha = .16;
      ctx.drawImage(art.ground, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // Winding sandy path
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = raid ? '#45413a' : '#92400e';
    ctx.lineWidth = w * 0.11;
    ctx.beginPath();
    TD_PATH.forEach((p, idx) => (idx === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.stroke();

    ctx.strokeStyle = raid ? '#b29370' : '#e6cfa8';
    ctx.lineWidth = w * 0.085;
    ctx.beginPath();
    TD_PATH.forEach((p, idx) => (idx === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.stroke();

    if (raid) {
      for (const [x, y, size] of [[15, 34, .12], [75, 4, .11], [44, 37, .1], [92, 63, .14], [6, 89, .12], [29, 94, .09]]) {
        drawIcon('tree', sx(x), sy(y), w * size);
      }
    }

    // Jungle entry & Treasury Vault
    ctx.font = `${Math.round(w * 0.065)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (raid) {
      ctx.fillStyle = '#fff0d4';
      ctx.font = `700 ${Math.round(w * 0.029)}px system-ui`;
      ctx.textAlign = 'left';
      ctx.fillText('Vstup lupičů', sx(3), sy(10));
      ctx.textAlign = 'center';
    } else ctx.fillText('🌴', sx(TD_PATH[0].x), sy(TD_PATH[0].y));
    const end = TD_PATH[TD_PATH.length - 1];
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.beginPath();
    ctx.arc(sx(end.x), sy(end.y), w * 0.075, 0, Math.PI * 2);
    ctx.fill();
    if (raid) {
      drawIcon('chest', sx(end.x), sy(end.y), w * .18);
      ctx.fillStyle = '#ffeac5';
      ctx.fillText('Pokladnice', sx(end.x - 1), sy(end.y + 12));
    } else ctx.fillText('🏦', sx(end.x), sy(end.y));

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

      ctx.fillStyle = raid ? '#243233' : tower ? '#78350f' : isSel ? '#fef08a' : '#fef3c7';
      ctx.strokeStyle = raid ? (isSel ? '#ffda84' : '#829b99') : isSel ? '#f59e0b' : '#b45309';
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.beginPath();
      ctx.arc(px, py, w * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `${Math.round(w * 0.055)}px sans-serif`;
      if (tower) {
        if (raid) drawIcon(RAID_TOWERS[tower.kind].icon, px, py, w * .12);
        else ctx.fillText(TOWER_DEFS[tower.kind].icon, px, py);
        ctx.font = `bold ${Math.round(w * 0.024)}px sans-serif`;
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`★${tower.level}`, px, py + w * 0.045);
      } else {
        ctx.fillStyle = raid ? '#f8ead2' : '#92400e';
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
      if (raid) {
        ctx.fillStyle = m.kind === 'runner' ? '#ac623a' : m.kind === 'gorilla' ? '#8b3132' : '#544137';
        ctx.beginPath();
        ctx.ellipse(mx, my + w * .025, w * .033, w * .013, 0, 0, Math.PI * 2);
        ctx.fill();
        drawIcon('bandit', mx, my, w * (m.kind === 'gorilla' ? .105 : .075), m.carryingGold);
      } else ctx.fillText(icon, mx, my);
      if (m.carryingGold) {
        ctx.font = `${Math.round(w * 0.036)}px sans-serif`;
        if (raid) drawIcon('coin', mx + w * .034, my - w * .022, w * .041);
        else ctx.fillText('💰', mx + w * 0.03, my - w * 0.03);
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

    vaultEl.textContent = raid ? `Vaky ${state.vaultBags}/${state.maxVaultBags}` : `💰 Pokladnice: ${state.vaultBags}/${state.maxVaultBags}`;
    goldEl.textContent = raid ? `Na stavbu ${state.gold}` : `🪙 Zlato: ${state.gold}`;
    waveEl.textContent = `${raid ? '' : '🌊 '}Vlna ${state.wave}/${state.maxWaves}`;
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

  container.querySelector<HTMLButtonElement>('#td-raid-start')?.addEventListener('click', event => {
    started = true;
    (event.currentTarget as HTMLButtonElement).hidden = true;
    container.querySelector('#td-raid-hint')!.textContent = 'Zasáhni lupiče s mincí, než ji odnesou. Ukradený vak spadne zpět do pokladnice.';
    canvas.focus();
    audio.playChime();
  });

  const onVis = (): void => {
    lastTs = performance.now();
  };
  document.addEventListener('visibilitychange', onVis);

  const dispose = (): void => {
    destroyed = true;
    cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVis);
  };
  const cleanupAndClose = (): void => {
    if (destroyed) return;
    dispose();
    opts.onClose();
  };

  container.querySelector('#td-close')?.addEventListener('click', cleanupAndClose);

  const loop = (ts: number): void => {
    if (destroyed) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const prevGold = state.gold;
    const prevPhase = state.phase;
    if (started) for (let i = 0; i < speedMult; i++) tickTd(state, dt);
    if (state.gold !== prevGold) renderBar();
    draw();
    if (state.phase !== prevPhase) renderOverlay();
    rafId = requestAnimationFrame(loop);
  };

  renderBar();
  draw();
  rafId = requestAnimationFrame(loop);
  return dispose;
}
