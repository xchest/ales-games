import { audio } from '../../../shared/audio';
import { coinsInBags } from '../state/expeditions';
import {
  computeTdRewards,
  createRescueLesson,
  createTdState,
  markCarrier,
  placeTower,
  TD_PATH,
  tickTd,
  TOWER_DEFS,
  TOWER_PADS,
  tdWave,
  type TdMonkey,
  type TowerKind,
  upgradeTower,
} from './TowerDefenseEngine';

const TOWERS: Record<TowerKind, { name: string; icon: string; effect: string }> = {
  sling: { name: 'Vrhači', icon: 'spear', effect: 'Rychlá střelba' },
  ice: { name: 'Mrazivý totem', icon: 'sapphire', effect: 'Zpomaluje' },
  cannon: { name: 'Vrhač kamenů', icon: 'clay-vessel', effect: 'Zásah do skupiny' },
};

function defenseIcon(asset: string): string {
  return `<img class="td-raid-icon" src="./minigames/${asset}.webp" alt="">`;
}

export interface TowerDefenseOptions {
  raid?: { loss: number; pressure: number };
  showLesson: boolean;
  practiceRewardClaimed: boolean;
  onLessonComplete: () => void;
  onLoss?: () => string | void;
  onWin: (rewards: { coins: number; challengePoints: number }, bags: number, total: number) => string | void;
  onClose: () => void;
}

export function openTowerDefenseModal(container: HTMLElement, opts: TowerDefenseOptions): () => void {
  const raid = opts.raid;
  const newDefense = () => createTdState(raid ? 1 + raid.pressure : undefined);
  let state = opts.showLesson ? createRescueLesson() : newDefense();
  let started = state.rescueLesson;
  let practiceRewardClaimed = opts.practiceRewardClaimed;
  let selectedPadId: number | null = 0;
  let speedMult = 1;
  let rafId = 0;
  let lastTs = performance.now();
  let accumulated = 0;
  let awarded = false;
  let destroyed = false;
  const art = Object.fromEntries(
    Object.entries({
      bandit: './minigames/bandit.webp',
      raider: './minigames/hunter.webp',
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
  );

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal td-modal ts-modal-fullscreen td-raid">
      <div class="modal-head">
        <h3>${raid ? 'Obrana osady' : 'Nácvik obrany'}</h3>
        <button class="modal-close" id="td-close" aria-label="Zavřít obranu">✕</button>
      </div>
      <div class="td-hud">
        <div class="td-stat" id="td-vault"></div>
        <div class="td-stat" id="td-gold"></div>
        <div class="td-stat" id="td-wave"></div>
        <button class="splash-chip-btn td-speed-btn" id="td-speed" aria-label="Změnit rychlost obrany">1×</button>
      </div>
      ${raid ? `<div class="td-raid-stakes">
        <span>${defenseIcon('coin')} V ohrožení <strong>${raid.loss} mincí</strong></span>
        <span id="td-covered"></span>
      </div>` : ''}
      <div class="td-canvas-wrap">
        <canvas class="td-canvas" id="td-canvas" aria-label="Stezka k pokladnici. Klepni na lupiče s vakem nebo ho označ klávesou Enter." tabindex="0"></canvas>
      </div>
      <div class="td-bar" id="td-bar"></div>
      <div class="td-raid-controls">
        <p id="td-raid-hint" role="status"></p>
        <button class="btn-primary" id="td-raid-start">${raid ? 'Spustit nájezd' : 'Spustit nácvik'}</button>
      </div>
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
  const hintEl = container.querySelector<HTMLElement>('#td-raid-hint')!;
  const startBtn = container.querySelector<HTMLButtonElement>('#td-raid-start')!;
  const coveredEl = container.querySelector<HTMLElement>('#td-covered');
  const startLabel = raid ? 'Spustit nájezd' : 'Spustit nácvik';
  startBtn.hidden = started;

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
    if (state.rescueLesson) {
      barEl.innerHTML = '';
      return;
    }
    const existing = selectedPadId !== null ? state.towers.find((t) => t.padId === selectedPadId) : undefined;
    const padLabel = selectedPadId !== null ? `Stanoviště ${selectedPadId + 1}` : 'Vyber očíslované stanoviště';
    if (existing) {
      const def = TOWER_DEFS[existing.kind];
      const upgCost = Math.round(def.cost * 0.85 * existing.level);
      const canUpg = existing.level < 3 && state.gold >= upgCost;
      barEl.innerHTML = `
        <div class="td-bar-info">${defenseIcon(TOWERS[existing.kind].icon)}
          <span>${TOWERS[existing.kind].name} · úroveň ${existing.level}<small>${padLabel}</small></span></div>
        <button class="btn-primary td-build-btn" id="td-upg" ${!canUpg ? 'disabled' : ''}>
          ${existing.level >= 3 ? 'Nejvyšší úroveň' : `Vylepšit · ${upgCost} ${defenseIcon('coin')}`}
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
            ${defenseIcon(TOWERS[kind].icon)}
            <span>${TOWERS[kind].name}</span>
            <small>${TOWERS[kind].effect}</small>
            <em>${def.cost}${defenseIcon('coin')}</em>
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
    if (state.rescueLesson) {
      opts.onLessonComplete();
      startBtn.hidden = false;
      startBtn.textContent = 'Připravit obranu';
      return;
    }
    if (state.phase === 'won' && !awarded) {
      awarded = true;
      const rew = computeTdRewards(state);
      const summary = opts.onWin(rew, state.vaultBags, state.maxVaultBags);
      if (!raid) practiceRewardClaimed = true;
      overlayEl.classList.remove('hidden');
      overlayEl.innerHTML = `
        <div class="m3-result win">
          <div class="m3-result-crown">${defenseIcon('chest')}</div>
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
          <div class="m3-result-crown">${defenseIcon('bandit')}</div>
          <h4>Obrana padla</h4>
          <p class="m3-result-pts" id="td-loss"></p>
          <div class="modal-actions-row">
            ${raid ? '' : '<button class="btn-primary m3-result-cta" id="td-replay">Zkusit znovu ▶</button>'}
            <button class="btn-secondary btn-sm" id="td-done">${raid ? 'Zpět k výpravám' : 'Zpět do města'}</button>
          </div>
        </div>
      `;
      overlayEl.querySelector('#td-loss')!.textContent = summary || 'Lupiči odnesli všech šest vaků. Zkus postavit věž mezi dvěma úseky stezky.';
    }
    overlayEl.querySelector('#td-replay')?.addEventListener('click', () => {
      state = newDefense();
      started = false;
      selectedPadId = 0;
      startBtn.hidden = false;
      startBtn.textContent = startLabel;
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

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3d5450');
    bg.addColorStop(1, '#222f2d');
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
    ctx.strokeStyle = '#45413a';
    ctx.lineWidth = w * 0.11;
    ctx.beginPath();
    TD_PATH.forEach((p, idx) => (idx === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.stroke();

    ctx.strokeStyle = '#b29370';
    ctx.lineWidth = w * 0.085;
    ctx.beginPath();
    TD_PATH.forEach((p, idx) => (idx === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.stroke();

    for (const [x, y, size] of [[15, 34, .12], [75, 4, .11], [44, 37, .1], [92, 63, .14], [6, 89, .12], [29, 94, .09]]) {
      drawIcon('tree', sx(x), sy(y), w * size);
    }

    ctx.fillStyle = '#fff0d4';
    ctx.font = `700 ${Math.round(w * 0.034)}px system-ui`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Vstup lupičů', sx(3), sy(10));
    ctx.textAlign = 'center';
    const end = TD_PATH[TD_PATH.length - 1];
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.beginPath();
    ctx.arc(sx(end.x), sy(end.y), w * 0.075, 0, Math.PI * 2);
    ctx.fill();
    drawIcon('chest', sx(end.x), sy(end.y), w * .18);
    ctx.fillStyle = '#ffeac5';
    ctx.fillText('Pokladnice', sx(end.x - 1), sy(end.y + 12));

    // Tower pads & built towers
    for (const pad of TOWER_PADS) {
      if (state.rescueLesson && pad.id !== 2) continue;
      const px = sx(pad.x);
      const py = sy(pad.y);
      const tower = state.towers.find((t) => t.padId === pad.id);
      const isSel = selectedPadId === pad.id;

      if (isSel && tower) {
        const range = TOWER_DEFS[tower.kind].range + (tower.level - 1) * 3;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
        ctx.fillStyle = 'rgba(254, 240, 138, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, sx(range), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#243233';
      ctx.strokeStyle = isSel ? '#ffda84' : '#829b99';
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.beginPath();
      ctx.arc(px, py, w * 0.048, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `${Math.round(w * 0.055)}px sans-serif`;
      if (tower) {
        drawIcon(TOWERS[tower.kind].icon, px, py, w * .12);
        ctx.font = `bold ${Math.round(w * 0.024)}px sans-serif`;
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`★${tower.level}`, px, py + w * 0.045);
      } else {
        ctx.fillStyle = '#f8ead2';
        ctx.font = `bold ${Math.round(w * 0.045)}px sans-serif`;
        ctx.fillText(String(pad.id + 1), px, py);
      }
    }

    // Raiders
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
      ctx.fillStyle = m.kind === 'runner' ? '#ac623a' : m.kind === 'gorilla' ? '#8b3132' : '#544137';
      ctx.beginPath();
      ctx.ellipse(mx, my + w * .025, w * .033, w * .013, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIcon(m.kind === 'runner' ? 'raider' : 'bandit', mx, my, w * (m.kind === 'gorilla' ? .12 : .085), m.carryingGold);
      if (m.carryingGold) {
        ctx.strokeStyle = state.markedId === m.id ? '#ff704c' : '#ffe271';
        ctx.lineWidth = Math.max(2, w * .007);
        ctx.beginPath();
        ctx.arc(mx, my, w * .06, 0, Math.PI * 2);
        ctx.stroke();
        drawIcon('coin', mx + w * .042, my - w * .022, w * .045);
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

    vaultEl.textContent = `Vaky ${state.vaultBags}/${state.maxVaultBags}`;
    goldEl.hidden = state.rescueLesson;
    goldEl.textContent = `Na stavbu ${state.gold}`;
    waveEl.textContent = state.rescueLesson ? 'Výuková vlna' : `Vlna ${state.wave}/${state.maxWaves}`;
    if (raid && coveredEl) coveredEl.textContent = state.rescueLesson ? 'Výuka před nájezdem' :
      `Ve vacích ${coinsInBags(raid.loss, state.vaultBags, state.maxVaultBags)} z ${raid.loss} mincí`;
  };

  const updateHint = (): void => {
    let hint: string;
    if (state.rescueLesson) {
      if (state.bagsSaved) hint = 'Vak je zpět! Jednou za vlnu můžeš označit nosiče. Přímý zásah mu způsobí o polovinu větší škodu.';
      else if (state.markUsed) hint = 'Cíl označen. Vrhači míří na nosiče a zasáhnou ho silněji.';
      else if (state.monkeys[0]?.carryingGold) hint = 'Klepni na zlatý kruh kolem zloděje s vakem. Vrhači na něj zamíří.';
      else hint = 'Zloděj běží k pokladnici. Sleduj vak, až se otočí.';
    } else if (!started) {
      const rewardHint = raid ? '' : practiceRewardClaimed ? ' Nácvik už máš splněný.' : ' První výhra přinese odměnu.';
      hint = `Vyber číslo u stezky a postav obranu.${rewardHint}`;
    } else if (state.wavePause > 0) {
      hint = `Další vlna: ${tdWave(state.wave + 1).hint}`;
    } else if (state.monkeys.some(m => m.carryingGold) && !state.markUsed) {
      hint = 'Klepni na nosiče s vakem. Věže v dosahu na něj zamíří.';
    } else {
      hint = tdWave(state.wave).hint + (state.markUsed ? ' Označení využito.' : '');
    }
    if (hintEl.textContent !== hint) hintEl.textContent = hint;
  };

  const designate = (carrier?: TdMonkey): boolean => {
    if (!carrier || !markCarrier(state, carrier.id)) return false;
    audio.playChime();
    updateHint();
    return true;
  };

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 100;
    const ny = ((e.clientY - rect.top) / rect.height) * 100;
    if (started && !state.markUsed) {
      let nearest: TdMonkey | undefined;
      let radius = Math.max(6, 2200 / rect.width);
      for (const m of state.monkeys) {
        const distance = Math.hypot(m.x - nx, m.y - ny);
        if (m.carryingGold && distance <= radius) {
          nearest = m;
          radius = distance;
        }
      }
      if (designate(nearest)) return;
    }
    if (state.rescueLesson) return;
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

  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      designate(state.monkeys.find(m => m.carryingGold));
    }
  });

  speedBtn.addEventListener('click', () => {
    audio.playPop();
    speedMult = speedMult === 1 ? 2 : 1;
    speedBtn.textContent = `${speedMult}×`;
  });

  startBtn.addEventListener('click', () => {
    if (state.rescueLesson) {
      if (!state.bagsSaved) return;
      state = newDefense();
      started = false;
      accumulated = 0;
      startBtn.textContent = startLabel;
      renderBar();
      updateHint();
      return;
    }
    started = true;
    accumulated = 0;
    startBtn.hidden = true;
    updateHint();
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
    if (started && state.phase === 'playing') {
      const step = 1 / 60;
      accumulated += dt * speedMult;
      while (accumulated >= step) {
        tickTd(state, step);
        accumulated -= step;
      }
    }
    if (state.gold !== prevGold) renderBar();
    draw();
    if (state.phase !== prevPhase) renderOverlay();
    updateHint();
    rafId = requestAnimationFrame(loop);
  };

  renderBar();
  draw();
  updateHint();
  rafId = requestAnimationFrame(loop);
  return dispose;
}
