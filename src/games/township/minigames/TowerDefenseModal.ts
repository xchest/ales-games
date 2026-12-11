import './treasury.css';
import { createTreasuryBattlefield, LAST_BAG_MARKER_OFFSET, raiderFootY } from './TreasuryBattlefield';
import { defenseAssetUrl, RAIDER_ART, raiderSkin } from './treasuryRoster';
import { audio } from '../../../shared/audio';
import { coinsInBags } from '../state/expeditions';
import {
  computeTdRewards,
  createRescueLesson,
  createTdState,
  lastBagCarrier,
  LONG_DEFENSE_WAVES,
  markCarrier,
  placeTower,
  startNextTdWave,
  specializeTower,
  tickTd,
  TOWER_DEFS,
  TOWER_PADS,
  TOWER_SPECIALIZATIONS,
  tdWave,
  towerKindsFor,
  type TdMonkey,
  type TowerKind,
  upgradeTower,
} from './TowerDefenseEngine';

const TOWER_EFFECT: Record<TowerKind, string> = {
  sling: 'Rychlá střelba',
  ice: 'Zpomalení sítí',
  cannon: 'Zásah do houfu',
  spear: 'Daleký průraz štítů',
  ember: 'Oheň působí dál',
  drum: 'Zrychlí blízké věže',
};

function defenseIcon(asset: string): string {
  const url = asset === 'coin' ? './minigames/coin.webp' : defenseAssetUrl(asset);
  return `<img class="td-raid-icon" src="${url}" alt="">`;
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
  let practiceWaves = 4;
  const freshPracticeStates = () => new Map([
    [4, createTdState(4)],
    [LONG_DEFENSE_WAVES, createTdState(LONG_DEFENSE_WAVES)],
  ]);
  let practiceStates = freshPracticeStates();
  const newDefense = () => raid ? createTdState(1 + raid.pressure) : practiceStates.get(practiceWaves)!;
  let state = opts.showLesson ? createRescueLesson() : newDefense();
  let started = state.rescueLesson;
  let practiceRewardClaimed = opts.practiceRewardClaimed;
  let selectedPadId: number | null = 0;
  let speedMult = 1;
  let rafId = 0;
  let lastTs = performance.now();
  let accumulated = 0;
  let awarded = false;
  let resultWaitingForImpact = false;
  let destroyed = false;
  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal td-modal ts-modal-fullscreen td-raid">
      <div class="td-layout">
        <div class="modal-head">
          <div class="td-heading"><span>${raid ? 'Obrana osady' : 'Nácvik obrany'}</span><h3>Obrana pokladnice</h3></div>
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
        <ul class="td-roster" aria-label="Složení nájezdníků v této vlně" hidden></ul>
        <div class="td-bar" id="td-bar"></div>
        <div class="td-raid-controls">
          ${raid ? '' : `<div class="td-length" role="radiogroup" aria-labelledby="td-length-label" hidden>
            <span id="td-length-label">Délka nácviku</span>
            <label><input type="radio" name="td-length" value="4" checked>4 vlny</label>
            <label><input type="radio" name="td-length" value="${LONG_DEFENSE_WAVES}">${LONG_DEFENSE_WAVES} vln</label>
          </div>`}
          <p id="td-raid-hint" role="status"></p>
          <button class="btn-primary" id="td-raid-start">${raid ? 'Spustit nájezd' : 'Spustit nácvik'}</button>
        </div>
      </div>
      <div class="m3-result-overlay hidden" id="td-result-overlay"></div>
    </div>
  `;

  const layoutEl = container.querySelector<HTMLElement>('.td-layout')!;
  const canvas = container.querySelector<HTMLCanvasElement>('#td-canvas')!;
  const drawBattlefield = createTreasuryBattlefield(canvas);
  const vaultEl = container.querySelector<HTMLElement>('#td-vault')!;
  const goldEl = container.querySelector<HTMLElement>('#td-gold')!;
  const waveEl = container.querySelector<HTMLElement>('#td-wave')!;
  const speedBtn = container.querySelector<HTMLButtonElement>('#td-speed')!;
  const barEl = container.querySelector<HTMLElement>('#td-bar')!;
  const rosterEl = container.querySelector<HTMLElement>('.td-roster')!;
  const overlayEl = container.querySelector<HTMLElement>('#td-result-overlay')!;
  const hintEl = container.querySelector<HTMLElement>('#td-raid-hint')!;
  const lengthPicker = container.querySelector<HTMLElement>('.td-length');
  const startBtn = container.querySelector<HTMLButtonElement>('#td-raid-start')!;
  const coveredEl = container.querySelector<HTMLElement>('#td-covered');
  const startLabel = raid ? 'Spustit nájezd' : 'Spustit nácvik';
  startBtn.hidden = started;

  const syncCanvasSize = (): void => {
    const wrap = container.querySelector<HTMLElement>('.td-canvas-wrap');
    if (!wrap) return;
    const size = Math.max(1, Math.min(wrap.clientWidth, wrap.clientHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      const specializations = TOWER_SPECIALIZATIONS[existing.kind];
      const activeSpecialization = specializations.find((choice) => choice.id === existing.specialization);
      const specializationMarkup = state.maxWaves === LONG_DEFENSE_WAVES && existing.level >= 2
        ? activeSpecialization
          ? `<div class="td-specialization-active"><span>${activeSpecialization.name}</span><small>${activeSpecialization.description}</small></div>`
          : `<div class="td-specializations" aria-label="Specializace věže">
              <span>Vyber specializaci</span>
              <div>${specializations.map((choice) => `
                <button class="td-specialization-btn" data-td-specialization="${choice.id}" ${state.gold < choice.cost ? 'disabled' : ''}>
                  <span>${choice.name}</span>
                  <small>${choice.description}</small>
                  <em>${choice.cost}${defenseIcon('coin')}</em>
                </button>`).join('')}</div>
            </div>`
        : '';
      barEl.innerHTML = `
        <div class="td-tower-summary">
          <div class="td-bar-info">${defenseIcon(def.icon)}
            <span>${def.name} · úroveň ${existing.level}<small>${padLabel}</small></span></div>
          <button class="btn-primary td-build-btn" id="td-upg" ${!canUpg ? 'disabled' : ''}>
            ${existing.level >= 3 ? 'Nejvyšší úroveň' : `Vylepšit · ${upgCost} ${defenseIcon('coin')}`}
          </button>
        </div>
        ${specializationMarkup}
      `;
      barEl.querySelector('#td-upg')?.addEventListener('click', () => {
        if (selectedPadId !== null && upgradeTower(state, selectedPadId)) {
          audio.playChime();
          renderBar();
        } else {
          audio.playError();
        }
      });
      barEl.querySelectorAll<HTMLButtonElement>('[data-td-specialization]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (selectedPadId !== null && specializeTower(state, selectedPadId, btn.dataset.tdSpecialization!)) {
            audio.playChime();
            renderBar();
          } else {
            audio.playError();
          }
        });
      });
      return;
    }

    barEl.innerHTML = `<div class="td-build-list" aria-label="Pravěké věže">${towerKindsFor(state)
      .map((kind) => {
        const def = TOWER_DEFS[kind];
        const disabled = selectedPadId === null || state.gold < def.cost;
        return `
          <button class="m3-booster-btn td-build-btn" data-td-kind="${kind}" ${disabled ? 'disabled' : ''}>
            ${defenseIcon(def.icon)}
            <span>${def.name}</span>
            <small>${TOWER_EFFECT[kind]}</small>
            <em>${def.cost}${defenseIcon('coin')}</em>
          </button>
        `;
      })
      .join('')}</div>`;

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
    if (awarded) return;
    awarded = true;
    const won = state.phase === 'won';
    const carrier = won ? null : state.lastEscapedCarrier;
    let summary: string | void;
    if (won) {
      const rewards = computeTdRewards(state);
      summary = opts.onWin(rewards, state.vaultBags, state.maxVaultBags)
        ?? `+${rewards.coins} mincí · +${rewards.challengePoints} b.`;
      if (!raid) practiceRewardClaimed = true;
    } else {
      summary = opts.onLoss?.() || 'Zkus postavit věž mezi dvěma úseky stezky.';
    }
    const sacks = Array.from({ length: state.maxVaultBags }, (_, i) =>
      i < state.vaultBags ? `<span class="kept">${defenseIcon('hide-sack')}</span>` : '<span></span>'
    ).join('');
    overlayEl.innerHTML = `
      <div class="m3-result ${won ? 'win' : 'lose'}" role="dialog" aria-modal="true" aria-labelledby="td-result-title" aria-describedby="td-score">
        <div class="m3-result-crown">
          ${defenseIcon(carrier ? raiderSkin(carrier) : 'clan-cache')}
          ${carrier ? defenseIcon('hide-sack') : ''}
        </div>
        <h4 id="td-result-title">${won ? 'Pokladnice ubráněna!' : 'Obrana padla'}</h4>
        ${state.maxWaves === LONG_DEFENSE_WAVES ? `<p class="td-result-wave">${won ? `Odraženo všech ${state.maxWaves} vln.` : `Obrana vydržela do ${state.wave}. vlny.`}</p>` : ''}
        ${carrier ? `<p class="td-last-carrier">${RAIDER_ART[carrier.kind].single} unikl s posledním vakem.</p>` : ''}
        <div class="td-score">
          <div id="td-score">Ubráněné vaky <strong class="td-score-count">${state.vaultBags} / ${state.maxVaultBags}</strong></div>
          <div class="td-score-sacks" aria-hidden="true">${sacks}</div>
        </div>
        <p class="m3-result-pts" id="${won ? 'td-reward' : 'td-loss'}"></p>
        <div class="modal-actions-row">
          ${raid ? '' : `<button class="btn-primary m3-result-cta" id="td-replay">${won ? 'Hrát znovu' : 'Zkusit znovu'}</button>`}
          <button class="btn-secondary btn-sm" id="td-done">${raid ? 'Zpět k výpravám' : 'Zpět do města'}</button>
        </div>
      </div>
    `;
    overlayEl.querySelector('.m3-result-pts')!.textContent = summary;
    layoutEl.inert = true;
    resultWaitingForImpact = true;
    overlayEl.querySelector('#td-replay')?.addEventListener('click', () => {
      practiceStates = freshPracticeStates();
      state = newDefense();
      started = false;
      selectedPadId = 0;
      startBtn.hidden = false;
      startBtn.textContent = startLabel;
      awarded = false;
      overlayEl.classList.add('hidden');
      layoutEl.inert = false;
      showPracticeLengths();
      renderBar();
      draw();
      updateHint();
      startBtn.focus({ preventScroll: true });
    });
    overlayEl.querySelector('#td-done')?.addEventListener('click', cleanupAndClose);
  };

  const sizeObserver = new ResizeObserver(syncCanvasSize);
  sizeObserver.observe(canvas.parentElement!);
  syncCanvasSize();

  const setReadout = (el: HTMLElement, value: string): void => {
    if (el.textContent !== value) el.textContent = value;
  };

  const draw = (): void => {
    drawBattlefield(state, selectedPadId, lastTs / 1000);
    const rosterWave = state.awaitingNextWave ? state.wave + 1 : state.wave;
    if (!state.rescueLesson && rosterEl.dataset.wave !== String(rosterWave)) {
      const counts = new Map<TdMonkey['kind'], number>();
      for (const kind of tdWave(rosterWave).enemies) counts.set(kind, (counts.get(kind) ?? 0) + 1);
      rosterEl.innerHTML = [...counts].map(([kind, count]) => {
        const role = RAIDER_ART[kind];
        return `<li>${defenseIcon(role.skins[0])}<span>${role.name}</span><b>×${count}</b></li>`;
      }).join('');
      rosterEl.dataset.wave = String(rosterWave);
      rosterEl.setAttribute('aria-label', `Nájezdníci ve vlně ${rosterWave}`);
      rosterEl.hidden = false;
    }
    setReadout(vaultEl, `Vaky ${state.vaultBags}/${state.maxVaultBags}`);
    if (goldEl.hidden !== state.rescueLesson) goldEl.hidden = state.rescueLesson;
    setReadout(goldEl, `Na stavbu ${state.gold}`);
    const waveText = `Vlna ${state.wave}/${state.maxWaves}`;
    setReadout(waveEl, state.rescueLesson ? 'Výuková vlna' : state.awaitingNextWave ? `${waveText} dokončena` : waveText);
    if (raid && coveredEl) setReadout(coveredEl, state.rescueLesson ? 'Výuka před nájezdem' :
      `Ve vacích ${coinsInBags(raid.loss, state.vaultBags, state.maxVaultBags)} z ${raid.loss} mincí`);
  };

  const updateHint = (): void => {
    const carrier = lastBagCarrier(state);
    let hint: string;
    if (state.rescueLesson) {
      if (state.bagsSaved) hint = 'Cíl označen. Prakovníci získali vak zpět! Dalšího nosiče můžeš označit v příští vlně.';
      else if (state.markUsed) hint = 'Cíl označen. Prakovníci míří na nosiče a zasáhnou ho silněji.';
      else if (state.monkeys[0]?.carryingGold) hint = 'Klepni na zlatý kruh kolem zloděje s vakem. Prakovníci na něj zamíří.';
      else hint = 'Zloděj běží k pokladnici. Sleduj vak, až se otočí.';
    } else if (!started) {
      const rewardHint = raid ? '' : practiceRewardClaimed ? ' Nácvik už máš splněný.' : ' První výhra přinese odměnu.';
      hint = state.maxWaves === LONG_DEFENSE_WAVES
        ? 'Postav obranu. Mezi vlnami máš čas vylepšovat věže a vybrat, kdy začne další útok.'
        : `Vyber číslo u stezky a postav obranu.${rewardHint}`;
    } else if (state.awaitingNextWave) {
      hint = `Před ${state.wave + 1}. vlnou můžeš stavět a vylepšovat. ${tdWave(state.wave + 1).hint}`;
    } else if (state.wavePause > 0) {
      hint = `Další vlna: ${tdWave(state.wave + 1).hint}`;
    } else if (carrier) {
      const action = state.markUsed ? 'Obrana ho ještě může získat zpět.' : 'Klepni na nosiče nebo na značku vaku.';
      hint = `${RAIDER_ART[carrier.kind].single} nese poslední vak. ${action}`;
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
      let radius = Math.max(6.5, 2450 / rect.width);
      const lastCarrier = lastBagCarrier(state);
      for (const m of state.monkeys) {
        if (!m.carryingGold) continue;
        const dy = raiderFootY(m, state.rescueLesson) - ny;
        let distance = Math.hypot(m.x - nx, dy);
        if (m === lastCarrier) {
          distance = Math.min(distance, Math.hypot(m.x - nx, dy + LAST_BAG_MARKER_OFFSET));
        }
        if (distance <= radius) {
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

  const showPracticeLengths = (): void => {
    if (lengthPicker) lengthPicker.hidden = started || state.rescueLesson;
  };
  lengthPicker?.addEventListener('change', (event) => {
    if (started || state.rescueLesson || !(event.target instanceof HTMLInputElement)) return;
    practiceWaves = Number(event.target.value) === LONG_DEFENSE_WAVES ? LONG_DEFENSE_WAVES : 4;
    state = practiceStates.get(practiceWaves)!;
    selectedPadId = 0;
    renderBar();
    draw();
    updateHint();
  });

  startBtn.addEventListener('click', () => {
    if (state.rescueLesson) {
      if (!state.bagsSaved) return;
      state = newDefense();
      started = false;
      accumulated = 0;
      startBtn.textContent = startLabel;
      showPracticeLengths();
      renderBar();
      updateHint();
      return;
    }
    if (started && !startNextTdWave(state)) return;
    started = true;
    accumulated = 0;
    startBtn.hidden = true;
    showPracticeLengths();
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
    sizeObserver.disconnect();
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
    if (started && ((state.phase === 'playing' && !state.awaitingNextWave) || state.projectiles.length > 0)) {
      const step = 1 / 60;
      accumulated += dt * speedMult;
      while (accumulated >= step) {
        tickTd(state, step);
        accumulated -= step;
      }
      if (state.awaitingNextWave) {
        startBtn.textContent = `Spustit ${state.wave + 1}. vlnu`;
        startBtn.hidden = false;
      }
    }
    if (state.gold !== prevGold) renderBar();
    draw();
    if (state.phase !== prevPhase) renderOverlay();
    if (resultWaitingForImpact && !state.projectiles.some(shot => shot.phase === 'impact')) {
      resultWaitingForImpact = false;
      overlayEl.classList.remove('hidden');
      overlayEl.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    }
    updateHint();
    rafId = requestAnimationFrame(loop);
  };

  showPracticeLengths();
  renderBar();
  draw();
  updateHint();
  rafId = requestAnimationFrame(loop);
  return dispose;
}
