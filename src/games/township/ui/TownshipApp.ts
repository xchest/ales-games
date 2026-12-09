import { audio } from '../../../shared/audio';
import { ICONS } from '../../../shared/icons';
import {
  clearCloudConfig,
  createSecretSaveGist,
  decodeCloudConfig,
  encodeCloudConfig,
  getCloudConfig,
  pullGameSave,
  pushGameSave,
  resolveSyncConflict,
  saveCloudConfig,
} from '../../../shared/cloudSync';
import {
  decodeSaveCode,
  encodeSaveCode,
  loadLocalEnvelope,
  loadLocalSave,
  writeLocalSave,
} from '../../../shared/save';
import {
  ANIMAL_FARMS,
  BUILDINGS,
  CROPS,
  ITEMS,
  RECIPES,
  xpForNextLevel,
} from '../data/catalog';
import { WEEKLY_THEMES } from '../data/events';
import { ERAS, getEra } from '../data/eras';
import { resolveBuildingSpriteKey } from '../data/spriteManifest';
import { openFarmlandModal } from '../minigames/FarmlandModal';
import { openGateRunnerModal } from '../minigames/GateRunnerModal';
import { openMatch3Modal } from '../minigames/Match3Modal';
import { openTowerDefenseModal } from '../minigames/TowerDefenseModal';
import { Town25DRenderer } from '../render/Town25DRenderer';
import {
  advanceEra,
  buildMonumentStage,
  buyBuilding,
  buyMarketOffer,
  canFulfillOrder,
  CHALLENGE_REWARDS,
  claimBonusChest,
  claimDailyTask,
  claimMayorQuest,
  claimWeeklyMilestone,
  collectAnimal,
  collectFactoryItem,
  craftRecipe,
  createInitialTownshipState,
  ensureTownshipDefaults,
  feedAnimal,
  fillShipCrate,
  fillTrainCrate,
  fulfillOrder,
  getBarnUpgradeCost,
  getBarnUsed,
  getCurrentMayorQuest,
  getFactoryUpgradeCost,
  getMilitaryPower,
  getPopulation,
  harvestField,
  isRailTile,
  isTileUnlocked,
  moveBuilding,
  openHouseOfLuckChest,
  plantCrop,
  recordFarmlandHarvest,
  recordMatch3Win,
  recordRunnerWin,
  redeemChallengeReward,
  refreshMarketEarly,
  removeBuilding,
  rerollTrainCrates,
  sellItem,
  sendShip,
  sendTrain,
  speedUpFactory,
  speedUpShip,
  speedUpTrain,
  tickTownship,
  TOWNSHIP_SAVE_KEY,
  TOWNSHIP_SAVE_VERSION,
  trashOrder,
  unlockExpansion,
  unlockFactorySlot,
  upgradeBarn,
  upgradeFactory,
} from '../state/engine';
import type { ActionResult, PlacedBuilding, TownshipState } from '../state/types';

type ActiveModal =
  | { type: 'none' }
  | { type: 'field'; uid: string }
  | { type: 'factory'; uid: string }
  | { type: 'animal'; uid: string }
  | { type: 'helipad' }
  | { type: 'train' }
  | { type: 'ship' }
  | { type: 'barn' }
  | { type: 'events' }
  | { type: 'market' }
  | { type: 'match3' }
  | { type: 'runner' }
  | { type: 'farmland' }
  | { type: 'defense' }
  | { type: 'era' }
  | { type: 'shop'; tab: 'farming' | 'factory' | 'town' | 'military' | 'special' | 'decor' }
  | { type: 'expansion'; zoneId: string }
  | { type: 'play_hub' }
  | { type: 'menu' }
  | { type: 'save' };

export class TownshipApp {
  private root: HTMLElement;
  private state: TownshipState;
  private renderer!: Town25DRenderer;
  private rafId = 0;
  private tickInterval = 0;
  private onBackToHub: () => void;

  private modal: ActiveModal = { type: 'none' };
  private buildDefId: string | null = null;
  private moveUid: string | null = null;
  private hoverTile: { x: number; y: number } | null = null;
  private brushMode: { type: 'plant'; cropId: string } | { type: 'harvest' } | null = null;
  private toastTimeout = 0;
  private cloudPushTimeout = 0;
  private cloudDirty = false;
  private onVisibilityChange = () => {
    if (document.visibilityState === 'hidden' && this.cloudDirty) {
      void this.pushCloudNow(true);
    }
  };

  private hudEl!: HTMLElement;
  private bannerEl!: HTMLElement;
  private modalEl!: HTMLElement;
  private toastEl!: HTMLElement;

  constructor(root: HTMLElement, onBackToHub: () => void, initialModal?: 'match3' | 'runner' | 'farmland' | 'defense') {
    this.root = root;
    this.onBackToHub = onBackToHub;
    const loaded = loadLocalSave<TownshipState>(TOWNSHIP_SAVE_KEY, TOWNSHIP_SAVE_VERSION);
    this.state = ensureTownshipDefaults(loaded ?? createInitialTownshipState());
    tickTownship(this.state, Date.now());
    this.mount();
    if (initialModal) {
      this.modal = { type: initialModal };
      this.renderModal();
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    clearInterval(this.tickInterval);
    clearTimeout(this.toastTimeout);
    clearTimeout(this.cloudPushTimeout);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private saveState(): void {
    writeLocalSave(TOWNSHIP_SAVE_KEY, 'township', TOWNSHIP_SAVE_VERSION, this.state);
    this.scheduleCloudPush();
  }

  private scheduleCloudPush(): void {
    if (!getCloudConfig()) return;
    this.cloudDirty = true;
    clearTimeout(this.cloudPushTimeout);
    this.cloudPushTimeout = window.setTimeout(() => {
      void this.pushCloudNow(true);
    }, 12000);
  }

  private async pushCloudNow(silent = false): Promise<boolean> {
    const cfg = getCloudConfig();
    if (!cfg) return false;
    clearTimeout(this.cloudPushTimeout);
    const localEnv = loadLocalEnvelope<TownshipState>(TOWNSHIP_SAVE_KEY, TOWNSHIP_SAVE_VERSION);
    const updatedAt = localEnv?.updatedAt ?? Date.now();
    const res = await pushGameSave('township', TOWNSHIP_SAVE_VERSION, this.state, updatedAt, cfg);
    if (res.ok) {
      this.cloudDirty = false;
      saveCloudConfig({ ...cfg, lastSyncAt: Date.now() });
      if (!silent) this.showToast('☁️ Uloženo do GitHub Cloudu!');
      return true;
    }
    if (!silent) this.showToast(res.error ?? 'Chyba synchronizace.', true);
    return false;
  }

  private async syncWithCloud(silent = false): Promise<void> {
    const cfg = getCloudConfig();
    if (!cfg) return;
    const pull = await pullGameSave<TownshipState>('township', TOWNSHIP_SAVE_VERSION, cfg);
    if (!pull.ok) {
      if (!silent) this.showToast(pull.error ?? 'Chyba stahování z cloudu.', true);
      return;
    }
    const localEnv = loadLocalEnvelope<TownshipState>(TOWNSHIP_SAVE_KEY, TOWNSHIP_SAVE_VERSION);
    const resolution = resolveSyncConflict(localEnv, pull.envelope);
    if (resolution === 'use_remote' && pull.envelope) {
      this.state = pull.envelope.data;
      tickTownship(this.state, Date.now());
      writeLocalSave(TOWNSHIP_SAVE_KEY, 'township', TOWNSHIP_SAVE_VERSION, this.state);
      saveCloudConfig({ ...cfg, lastSyncAt: Date.now() });
      this.cloudDirty = false;
      this.renderHud();
      this.showToast('☁️ Načten novější save z GitHubu!');
    } else if (resolution === 'use_local') {
      await this.pushCloudNow(silent);
    } else {
      saveCloudConfig({ ...cfg, lastSyncAt: Date.now() });
      if (!silent) this.showToast('☁️ Save je aktuální.');
    }
  }

  private mount(): void {
    this.root.innerHTML = `
      <div class="ts-shell">
        <canvas id="ts-canvas" class="ts-canvas"></canvas>

        <header class="ts-hud" id="ts-hud"></header>
        <div class="ts-quest-pill hidden" id="ts-quest-pill"></div>
        <aside class="ts-side-left" id="ts-side-left">
          <button class="side-badge" data-act="events" title="Denní a týdenní eventy">
            <img class="ui-ico" src="./sprites/ui_events.png" alt="Eventy" />
            <span>Eventy</span>
            <em class="badge hidden" id="badge-events">!</em>
          </button>
          <button class="side-badge" data-act="era" id="side-era-btn" title="Časová linie &amp; Monument">
            <img class="ui-ico" id="side-era-img" src="./sprites/africa_totem.png" alt="Epocha" />
            <span id="side-era-label">Epocha</span>
          </button>
        </aside>
        <div class="ts-mode-banner hidden" id="ts-mode-banner"></div>
        <div class="ts-toast hidden" id="ts-toast"></div>

        <div class="ts-corner-bl" id="ts-corner-bl">
          <button class="dock-btn dock-btn-lg" data-act="shop"><img class="ui-ico" src="./sprites/ui_build.png" alt="" /><span>Stavby</span></button>
          <button class="dock-btn" data-act="market"><img class="ui-ico" src="./sprites/ui_market.png" alt="" /><span>Trh</span></button>
          <button class="dock-btn" data-act="barn"><img class="ui-ico" src="./sprites/ui_barn.png" alt="" /><span>Stodola</span></button>
          <button class="dock-btn" data-act="move">${ICONS.move}<span>Přesun</span></button>
        </div>

        <div class="ts-corner-br" id="ts-corner-br">
          <button class="dock-btn" data-act="helipad"><img class="ui-ico" id="ico-heli" src="./sprites/africa_courier.png" alt="" /><span id="lbl-heli">Posel</span><em class="badge hidden" id="badge-heli">0</em></button>
          <button class="dock-btn" data-act="train"><img class="ui-ico" id="ico-train" src="./sprites/africa_caravan.png" alt="" /><span id="lbl-train">Karavana</span><em class="badge hidden" id="badge-train">!</em></button>
          <button class="dock-btn" data-act="ship"><img class="ui-ico" id="ico-ship" src="./sprites/africa_canoe.png" alt="" /><span id="lbl-ship">Kánoe</span></button>
          <button class="play-fab" data-act="play-hub" title="Minihry">▶ <span id="play-fab-lvl">1</span></button>
        </div>

        <div class="ts-modal-backdrop hidden" id="ts-modal"></div>
      </div>
    `;

    this.hudEl = this.root.querySelector('#ts-hud')!;
    this.bannerEl = this.root.querySelector('#ts-mode-banner')!;
    this.modalEl = this.root.querySelector('#ts-modal')!;
    this.toastEl = this.root.querySelector('#ts-toast')!;

    const canvas = this.root.querySelector<HTMLCanvasElement>('#ts-canvas')!;
    this.renderer = new Town25DRenderer(canvas, {
      onTileTap: (x, y) => this.handleTileTap(x, y),
      onTileDrag: (x, y) => this.handleTileDrag(x, y),
      onHoverTile: (x, y) => {
        this.hoverTile = { x, y };
      },
    });

    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    void this.syncWithCloud(true);

    this.root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        audio.playPop();
        if (act === 'shop') {
          this.clearModes();
          this.openModal({ type: 'shop', tab: 'farming' });
        } else if (act === 'play-hub') {
          this.clearModes();
          this.openModal({ type: 'play_hub' });
        } else if (act === 'era') {
          this.clearModes();
          this.openModal({ type: 'era' });
        } else if (act === 'match3') {
          this.clearModes();
          this.openModal({ type: 'match3' });
        } else if (act === 'runner') {
          this.clearModes();
          this.openModal({ type: 'runner' });
        } else if (act === 'farmland') {
          this.clearModes();
          this.openModal({ type: 'farmland' });
        } else if (act === 'events') {
          this.clearModes();
          this.openModal({ type: 'events' });
        } else if (act === 'market') {
          this.clearModes();
          this.openModal({ type: 'market' });
        } else if (act === 'move') {
          if (this.moveUid || this.bannerEl.dataset.mode === 'move-pick') {
            this.clearModes();
          } else {
            this.clearModes();
            this.bannerEl.dataset.mode = 'move-pick';
            this.updateModeBanner();
          }
        } else if (act === 'helipad') {
          this.clearModes();
          this.openModal({ type: 'helipad' });
        } else if (act === 'train') {
          this.clearModes();
          this.openModal({ type: 'train' });
        } else if (act === 'ship') {
          this.clearModes();
          this.openModal({ type: 'ship' });
        } else if (act === 'barn') {
          this.clearModes();
          this.openModal({ type: 'barn' });
        } else if (act === 'chest') {
          const res = claimBonusChest(this.state);
          this.handleActionResult(res, () => audio.playCoin());
          this.renderHud();
        }
      });
    });

    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) {
        this.closeModal();
      }
    });

    this.renderHud();
    this.updateModeBanner();

    this.tickInterval = window.setInterval(() => {
      tickTownship(this.state, Date.now());
      this.renderHud();
      if (this.modal.type === 'factory' || this.modal.type === 'animal' || this.modal.type === 'train' || this.modal.type === 'helipad') {
        this.renderModal();
      }
    }, 1000);

    const loop = () => {
      this.renderer.render(
        this.state,
        {
          buildDefId: this.buildDefId,
          moveUid: this.moveUid,
          hoverTile: this.hoverTile,
          dragBrushCropId: this.brushMode?.type === 'plant' ? this.brushMode.cropId : null,
          dragHarvestActive: this.brushMode?.type === 'harvest',
        },
        Date.now()
      );
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private clearModes(): void {
    this.buildDefId = null;
    this.moveUid = null;
    this.brushMode = null;
    delete this.bannerEl.dataset.mode;
    this.renderer.setDragActionMode(false);
    this.updateModeBanner();
  }

  private showToast(msg: string, isError = false): void {
    this.toastEl.textContent = msg;
    this.toastEl.className = `ts-toast ${isError ? 'err' : 'ok'}`;
    clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 2400);
  }

  private handleActionResult(res: ActionResult, onSuccess?: () => void): void {
    if (!res.ok) {
      audio.playError();
      this.showToast(res.message ?? 'Akce se nezdařila.', true);
      return;
    }
    if (onSuccess) onSuccess();
    if (res.leveledUp) {
      audio.playLevelUp();
      this.showToast(`🎉 Nová úroveň ${res.leveledUp}! +${25 * res.leveledUp} 🪙 +3 💵`);
      this.spawnRewardFly(`⭐ Level ${res.leveledUp}!`);
    } else if (res.rewardSummary) {
      this.showToast(res.rewardSummary);
      this.spawnRewardFly(res.rewardSummary);
    }
    this.saveState();
    this.renderHud();
  }

  private spawnRewardFly(label: string): void {
    const shell = this.root.querySelector('.ts-shell');
    if (!shell) return;
    const el = document.createElement('div');
    el.className = 'reward-fly';
    el.textContent = label;
    shell.appendChild(el);
    window.setTimeout(() => el.remove(), 950);
  }

  private handleTileDrag(x: number, y: number): void {
    if (!this.brushMode) return;
    const b = this.state.buildings.find((item) => item.x === x && item.y === y);
    if (!b || b.defId !== 'field' || !b.field) return;

    if (this.brushMode.type === 'plant' && b.field.cropId === null) {
      const res = plantCrop(this.state, b.uid, this.brushMode.cropId);
      if (res.ok) {
        audio.playPop();
        const crop = CROPS.find((c) => c.id === this.brushMode?.type && c.id === (this.brushMode as { cropId: string }).cropId);
        this.renderer.addFloatingText(x, y, crop?.icon ?? '🌱', '#bbf7d0');
        this.saveState();
        this.renderHud();
      } else {
        this.showToast(res.message ?? 'Nelze zasít.', true);
        this.clearModes();
      }
    } else if (this.brushMode.type === 'harvest' && b.field.cropId !== null && b.field.readyAt !== null && b.field.readyAt <= Date.now()) {
      const res = harvestField(this.state, b.uid);
      if (res.ok) {
        audio.playHarvest();
        this.renderer.addFloatingText(x, y, res.rewardSummary ?? '+🌾', '#fef08a');
        if (res.leveledUp) {
          audio.playLevelUp();
          this.showToast(`🎉 Úroveň ${res.leveledUp}!`);
        }
        this.saveState();
        this.renderHud();
      } else {
        this.showToast(res.message ?? 'Stodola je plná.', true);
        this.clearModes();
      }
    }
  }

  private handleTileTap(x: number, y: number): void {
    // 1. Build mode
    if (this.buildDefId) {
      const res = buyBuilding(this.state, this.buildDefId, x, y);
      this.handleActionResult(res, () => {
        audio.playBuild();
        this.renderer.addFloatingText(x, y, '🏗️', '#86efac');
        // Keep building mode active for roads/fields/trees if desired, otherwise exit
        if (this.buildDefId !== 'road' && this.buildDefId !== 'tree' && this.buildDefId !== 'field') {
          this.clearModes();
        }
      });
      return;
    }

    // 2. Move mode
    if (this.bannerEl.dataset.mode === 'move-pick') {
      const target = this.state.buildings.find((b) => b.x === x && b.y === y);
      if (target && BUILDINGS[target.defId]?.movable) {
        this.moveUid = target.uid;
        delete this.bannerEl.dataset.mode;
        audio.playPop();
        this.updateModeBanner();
      } else {
        this.showToast('Vyber stavbu, kterou chceš přesunout.', true);
      }
      return;
    }

    if (this.moveUid) {
      const res = moveBuilding(this.state, this.moveUid, x, y);
      this.handleActionResult(res, () => {
        audio.playBuild();
        this.clearModes();
      });
      return;
    }

    // 3. Era Monument tap -> era modal
    if (x === 15 && y === 10) {
      audio.playPop();
      this.openModal({ type: 'era' });
      return;
    }

    // 4. Railway tap -> train modal
    if (isRailTile(x, y)) {
      audio.playPop();
      this.openModal({ type: 'train' });
      return;
    }

    // 4. Locked expansion zone tap
    if (!isTileUnlocked(this.state, x, y)) {
      const zone = this.state.expansions.find(
        (z) => !z.unlocked && x >= z.x1 && x <= z.x2 && y >= z.y1 && y <= z.y2
      );
      if (zone) {
        audio.playPop();
        this.openModal({ type: 'expansion', zoneId: zone.id });
      }
      return;
    }

    // 5. Existing building tap
    const b = this.state.buildings.find((item) => item.x === x && item.y === y);
    if (!b) return;
    this.handleBuildingTap(b);
  }

  private handleBuildingTap(b: PlacedBuilding): void {
    const now = Date.now();
    if (b.defId === 'field' && b.field) {
      if (b.field.cropId && b.field.readyAt !== null && b.field.readyAt <= now) {
        const res = harvestField(this.state, b.uid, now);
        this.handleActionResult(res, () => {
          audio.playHarvest();
          this.renderer.addFloatingText(b.x, b.y, res.rewardSummary ?? '+🌾', '#fef08a');
        });
      } else {
        audio.playPop();
        this.openModal({ type: 'field', uid: b.uid });
      }
      return;
    }

    const def = BUILDINGS[b.defId];
    if (!def) return;
    audio.playPop();

    if (def.kind === 'factory') {
      this.openModal({ type: 'factory', uid: b.uid });
    } else if (def.kind === 'animal_farm') {
      this.openModal({ type: 'animal', uid: b.uid });
    } else if (def.kind === 'helipad') {
      this.openModal({ type: 'helipad' });
    } else if (def.kind === 'station') {
      this.openModal({ type: 'train' });
    } else if (def.kind === 'barn') {
      this.openModal({ type: 'barn' });
    } else if (b.defId === 'city_market') {
      this.openModal({ type: 'market' });
    } else if (b.defId === 'house_of_luck') {
      this.openModal({ type: 'events' });
    } else if (def.kind === 'military') {
      this.showToast(`${def.icon} ${def.name}: +${def.militaryPowerProvided ?? 0} ⚔️ startovních vojáků`);
    } else if (def.removable) {
      // Allow quick info/demolish for houses/decor if tapped
      this.showToast(`${def.icon} ${def.name} (použij ✋ Přesun pro přesunutí)`);
    }
  }

  private updateModeBanner(): void {
    if (this.buildDefId) {
      const def = BUILDINGS[this.buildDefId];
      this.bannerEl.classList.remove('hidden');
      this.bannerEl.innerHTML = `
        <span>Stavíš: <strong>${def.icon} ${def.name}</strong> (${def.costCoins} 🪙) — klikni na zelené pole</span>
        <button class="btn-mini" id="cancel-mode">Zrušit</button>
      `;
    } else if (this.bannerEl.dataset.mode === 'move-pick') {
      this.bannerEl.classList.remove('hidden');
      this.bannerEl.innerHTML = `
        <span>✋ Klikni na budovu, kterou chceš přesunout</span>
        <button class="btn-mini" id="cancel-mode">Zrušit</button>
      `;
    } else if (this.moveUid) {
      const b = this.state.buildings.find((x) => x.uid === this.moveUid);
      const def = b ? BUILDINGS[b.defId] : undefined;
      this.bannerEl.classList.remove('hidden');
      this.bannerEl.innerHTML = `
        <span>Přesouváš: <strong>${def?.icon ?? ''} ${def?.name ?? ''}</strong> — klikni na volné pole</span>
        ${def?.removable ? '<button class="btn-mini danger" id="demolish-mode">🗑️ Zbourat</button>' : ''}
        <button class="btn-mini" id="cancel-mode">Zrušit</button>
      `;
      this.bannerEl.querySelector('#demolish-mode')?.addEventListener('click', () => {
        if (!this.moveUid) return;
        const res = removeBuilding(this.state, this.moveUid);
        this.handleActionResult(res, () => {
          audio.playPop();
          this.clearModes();
        });
      });
    } else if (this.brushMode?.type === 'plant') {
      const crop = CROPS.find((c) => c.id === (this.brushMode as { cropId: string }).cropId);
      this.bannerEl.classList.remove('hidden');
      this.bannerEl.innerHTML = `
        <span>🌾 Štětec setí: <strong>${crop?.icon ?? ''} ${crop?.name ?? ''}</strong> — táhni prstem/myší přes pole</span>
        <button class="btn-mini" id="cancel-mode">Hotovo</button>
      `;
    } else if (this.brushMode?.type === 'harvest') {
      this.bannerEl.classList.remove('hidden');
      this.bannerEl.innerHTML = `
        <span>🧺 Štětec sklizně — táhni přes zralá pole</span>
        <button class="btn-mini" id="cancel-mode">Hotovo</button>
      `;
    } else {
      this.bannerEl.classList.add('hidden');
      this.bannerEl.innerHTML = '';
      return;
    }

    this.bannerEl.querySelector('#cancel-mode')?.addEventListener('click', () => {
      this.clearModes();
    });
  }

  private renderHud(): void {
    const pop = getPopulation(this.state);
    const nextXp = xpForNextLevel(this.state.level);
    const xpPct = Math.min(100, Math.round((this.state.xp / nextXp) * 100));
    const era = getEra(this.state.eraIndex ?? 0);

    this.hudEl.innerHTML = `
      <div class="hud-left">
        <div class="hud-chip hud-lvl">
          <strong>${ICONS.star} ${this.state.level}</strong>
          <div class="xp-bar"><div class="xp-fill" style="width:${xpPct}%"></div></div>
        </div>
        <div class="hud-chip">${ICONS.pop} ${pop.current}/${pop.cap}</div>
      </div>
      <div class="hud-right">
        <div class="hud-chip"><img class="ui-ico-sm" src="./sprites/ui_coin.png" alt="" /> ${this.state.coins.toLocaleString('cs-CZ')}</div>
        <div class="hud-chip">${ICONS.tcash} ${this.state.tcash}</div>
        <button class="hud-chip hud-btn" id="btn-menu" title="Menu &amp; Nastavení">☰</button>
      </div>
    `;

    this.hudEl.querySelector('#btn-menu')?.addEventListener('click', () => {
      audio.playPop();
      this.openModal({ type: 'menu' });
    });

    const playLvlEl = this.root.querySelector('#play-fab-lvl');
    if (playLvlEl) playLvlEl.textContent = String(this.state.match3Level);

    const eraImg = this.root.querySelector<HTMLImageElement>('#side-era-img');
    const eraLbl = this.root.querySelector('#side-era-label');
    if (eraImg) eraImg.src = `./sprites/${era.spriteOverrides?.monument ?? 'house'}.png`;
    if (eraLbl) eraLbl.textContent = `${era.name.split(':')[0]} (${this.state.monumentStage ?? 0}/3)`;

    const icoHeli = this.root.querySelector<HTMLImageElement>('#ico-heli');
    const icoTrain = this.root.querySelector<HTMLImageElement>('#ico-train');
    const icoShip = this.root.querySelector<HTMLImageElement>('#ico-ship');
    if (icoHeli) icoHeli.src = `./sprites/${era.spriteOverrides?.helipad ?? 'helipad'}.png`;
    if (icoTrain) icoTrain.src = `./sprites/${era.spriteOverrides?.train ?? 'train'}.png`;
    if (icoShip) icoShip.src = `./sprites/${era.spriteOverrides?.ship ?? 'ship'}.png`;

    const lblHeli = this.root.querySelector('#lbl-heli');
    const lblTrain = this.root.querySelector('#lbl-train');
    const lblShip = this.root.querySelector('#lbl-ship');
    if (lblHeli) lblHeli.textContent = era.index < 5 ? 'Posel' : 'Vrtulník';
    if (lblTrain) lblTrain.textContent = era.index < 5 ? 'Karavana' : 'Vlak';
    if (lblShip) lblShip.textContent = era.index < 5 ? 'Kánoe' : 'Loď';

    // Update dock badges
    const readyOrders = this.state.orders.filter((o) => canFulfillOrder(this.state, o)).length;
    const heliBadge = this.root.querySelector('#badge-heli')!;
    if (readyOrders > 0) {
      heliBadge.textContent = String(readyOrders);
      heliBadge.classList.remove('hidden');
    } else {
      heliBadge.classList.add('hidden');
    }

    const trainBadge = this.root.querySelector('#badge-train')!;
    if (this.state.train.status === 'arrived') {
      trainBadge.classList.remove('hidden');
    } else {
      trainBadge.classList.add('hidden');
    }

    const dailyReady = (this.state.dailyTasks ?? []).some((t) => !t.claimed && t.progress >= t.target);
    const evTheme = WEEKLY_THEMES.find((t) => t.id === this.state.weeklyEvent?.themeId) ?? WEEKLY_THEMES[0];
    const weeklyReady = evTheme.milestones.some(
      (m, idx) =>
        (this.state.weeklyEvent?.points ?? 0) >= m.points &&
        !(this.state.weeklyEvent?.claimedTiers ?? []).includes(idx)
    );
    const eventsBadge = this.root.querySelector('#badge-events')!;
    if (dailyReady || weeklyReady) {
      eventsBadge.classList.remove('hidden');
    } else {
      eventsBadge.classList.add('hidden');
    }

    // Interactive Quest / Era Goal Tracker
    const questPill = this.root.querySelector<HTMLElement>('#ts-quest-pill');
    const q = getCurrentMayorQuest(this.state);
    if (questPill) {
      if (q) {
        const cur = Math.min(q.target, q.progress(this.state));
        const done = cur >= q.target;
        const pct = Math.min(100, Math.round((cur / Math.max(1, q.target)) * 100));
        questPill.className = `ts-quest-pill ${done ? 'ready' : ''}`;
        questPill.innerHTML = `
          <div class="quest-info">
            <span>🎖️ <strong>${q.title}</strong> (${cur}/${q.target})</span>
            <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
          </div>
          ${
            done
              ? `<button class="btn-mini" id="btn-claim-quest">Vyzvednout +${q.rewardCoins} 🪙</button>`
              : `<button class="btn-mini" id="btn-go-quest">Jít na to →</button>`
          }
        `;
        questPill.querySelector('#btn-claim-quest')?.addEventListener('click', () => {
          this.handleActionResult(claimMayorQuest(this.state, q.id), () => audio.playLevelUp());
        });
        questPill.querySelector('#btn-go-quest')?.addEventListener('click', () => {
          audio.playPop();
          if (q.id === 'q1_harvest') {
            this.clearModes();
            this.brushMode = { type: 'harvest' };
            this.renderer.setDragActionMode(true);
            this.updateModeBanner();
          } else if (q.id === 'q2_heli') {
            this.openModal({ type: 'helipad' });
          } else if (q.id === 'q3_train') {
            this.openModal({ type: 'train' });
          } else if (q.id === 'q4_match3') {
            this.openModal({ type: 'match3' });
          } else if (q.id === 'q5_runner') {
            this.openModal({ type: 'runner' });
          } else {
            this.openModal({ type: 'events' });
          }
        });
      } else {
        const monStage = this.state.monumentStage ?? 0;
        const pct = Math.min(100, Math.round((monStage / 3) * 100));
        questPill.className = `ts-quest-pill ${monStage >= 3 ? 'ready' : ''}`;
        questPill.innerHTML = `
          <div class="quest-info">
            <span>${era.monumentIcon} <strong>Epocha: ${era.monumentName}</strong> (${monStage}/3)</span>
            <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <button class="btn-mini" id="btn-go-era">Otevřít →</button>
        `;
        questPill.querySelector('#btn-go-era')?.addEventListener('click', () => {
          audio.playPop();
          this.openModal({ type: 'era' });
        });
      }
    }
  }

  private openModal(modal: ActiveModal): void {
    this.modal = modal;
    this.renderModal();
  }

  private closeModal(): void {
    this.modal = { type: 'none' };
    this.modalEl.classList.add('hidden');
    this.modalEl.innerHTML = '';
  }

  private renderModal(): void {
    if (this.modal.type === 'none') {
      this.closeModal();
      return;
    }
    this.modalEl.classList.remove('hidden');

    if (this.modal.type === 'field') {
      this.renderFieldModal(this.modal.uid);
    } else if (this.modal.type === 'factory') {
      this.renderFactoryModal(this.modal.uid);
    } else if (this.modal.type === 'animal') {
      this.renderAnimalModal(this.modal.uid);
    } else if (this.modal.type === 'helipad') {
      this.renderHelipadModal();
    } else if (this.modal.type === 'train') {
      this.renderTrainModal();
    } else if (this.modal.type === 'ship') {
      this.renderShipModal();
    } else if (this.modal.type === 'barn') {
      this.renderBarnModal();
    } else if (this.modal.type === 'events') {
      this.renderEventsModal();
    } else if (this.modal.type === 'market') {
      this.renderMarketModal();
    } else if (this.modal.type === 'match3') {
      const era = getEra(this.state.eraIndex ?? 0);
      openMatch3Modal(this.modalEl, {
        level: this.state.match3Level,
        streak: this.state.match3Streak ?? 0,
        eraIcons: era.match3Icons,
        coins: this.state.coins,
        onSpendCoins: (amt) => {
          if (this.state.coins < amt) return false;
          this.state.coins -= amt;
          this.saveState();
          this.renderHud();
          return true;
        },
        tcash: this.state.tcash,
        onSpendTcash: (amt) => {
          if (this.state.tcash < amt) return false;
          this.state.tcash -= amt;
          this.saveState();
          this.renderHud();
          return true;
        },
        onWin: (pointsEarned) => {
          this.handleActionResult(recordMatch3Win(this.state, Date.now(), pointsEarned), () => audio.playLevelUp());
        },
        onClose: () => this.closeModal(),
      });
    } else if (this.modal.type === 'runner') {
      const era = getEra(this.state.eraIndex ?? 0);
      openGateRunnerModal(this.modalEl, {
        stage: this.state.runnerStage,
        eraName: era.name,
        unitName: era.unitName,
        enemyName: era.enemyName,
        soldierSprite: era.spriteOverrides?.soldier,
        enemySprite: era.spriteOverrides?.enemy,
        militaryBonus: getMilitaryPower(this.state),
        onWin: (bonusCoins) => {
          const res = recordRunnerWin(this.state);
          if (res.ok && bonusCoins > 0) {
            this.state.coins += bonusCoins;
            res.rewardSummary = `${res.rewardSummary ?? ''} +${bonusCoins} 🪙 bonus z tratě`.trim();
          }
          this.handleActionResult(res, () => audio.playLevelUp());
        },
        onClose: () => this.closeModal(),
      });
    } else if (this.modal.type === 'farmland') {
      const era = getEra(this.state.eraIndex ?? 0);
      openFarmlandModal(this.modalEl, {
        eraName: era.name,
        onComplete: (collectedCount) => {
          this.handleActionResult(recordFarmlandHarvest(this.state, collectedCount), () => audio.playCoin());
        },
        onClose: () => this.closeModal(),
      });
    } else if (this.modal.type === 'defense') {
      openTowerDefenseModal(this.modalEl, {
        onWin: (rewards) => {
          this.state.coins += rewards.coins;
          this.state.challengePoints = Math.round(((this.state.challengePoints ?? 0) + rewards.challengePoints) * 100) / 100;
          this.saveState();
          this.renderHud();
          this.showToast(`🛡️ Pokladnice ubráněna! +${rewards.coins} 🪙 • +${rewards.challengePoints} 🏅`);
          audio.playLevelUp();
        },
        onClose: () => this.closeModal(),
      });
    } else if (this.modal.type === 'era') {
      this.renderEraModal();
    } else if (this.modal.type === 'shop') {
      this.renderShopModal(this.modal.tab);
    } else if (this.modal.type === 'expansion') {
      this.renderExpansionModal(this.modal.zoneId);
    } else if (this.modal.type === 'play_hub') {
      this.renderPlayHubModal();
    } else if (this.modal.type === 'menu') {
      this.renderMenuModal();
    } else if (this.modal.type === 'save') {
      this.renderSaveModal();
    }
  }

  private renderFieldModal(uid: string): void {
    const b = this.state.buildings.find((x) => x.uid === uid);
    if (!b || !b.field) return this.closeModal();

    const now = Date.now();
    const growing = b.field.cropId && b.field.readyAt && b.field.readyAt > now;
    const growingCrop = growing ? CROPS.find((c) => c.id === b.field!.cropId) : null;
    const secLeft = growing && b.field.readyAt ? Math.ceil((b.field.readyAt - now) / 1000) : 0;

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>🌾 Políčko</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        ${
          growingCrop
            ? `<p class="modal-info">Roste: <strong>${growingCrop.icon} ${growingCrop.name}</strong> (zbývá ${secLeft} s)</p>`
            : `<p class="modal-info">Vyber plodinu k zasetí nebo zapni štětec pro setí/sklizeň tažením:</p>`
        }
        <div class="crop-grid">
          ${CROPS.map((c) => {
            const locked = this.state.level < c.unlockLevel;
            return `
              <button class="crop-card ${locked ? 'locked' : ''}" data-crop="${c.id}" ${locked ? 'disabled' : ''}>
                <div class="crop-ico">${c.icon}</div>
                <div class="crop-name">${c.name}</div>
                <div class="crop-meta">${locked ? `🔒 Lvl ${c.unlockLevel}` : `${c.growTimeSec}s • ${c.plantCost === 0 ? 'Zdarma' : `${c.plantCost} 🪙`}`}</div>
              </button>
            `;
          }).join('')}
        </div>
        <div class="modal-actions-row">
          <button class="btn-secondary" id="btn-brush-harvest">🧺 Štětec sklizně (tažením)</button>
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-brush-harvest')?.addEventListener('click', () => {
      this.brushMode = { type: 'harvest' };
      this.renderer.setDragActionMode(true);
      this.updateModeBanner();
      this.closeModal();
    });

    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-crop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cropId = btn.dataset.crop!;
        if (!b.field?.cropId) {
          const res = plantCrop(this.state, uid, cropId);
          this.handleActionResult(res, () => {
            audio.playPop();
            this.renderer.addFloatingText(b.x, b.y, CROPS.find((c) => c.id === cropId)?.icon ?? '🌱', '#bbf7d0');
          });
        }
        this.brushMode = { type: 'plant', cropId };
        this.renderer.setDragActionMode(true);
        this.updateModeBanner();
        this.closeModal();
      });
    });
  }

  private renderFactoryModal(uid: string): void {
    const b = this.state.buildings.find((x) => x.uid === uid);
    const def = b ? BUILDINGS[b.defId] : null;
    if (!b || !b.factory || !def) return this.closeModal();

    const now = Date.now();
    const recipes = RECIPES.filter((r) => r.factoryId === b.defId);
    const fLevel = this.state.factoryLevels?.[uid] ?? 1;
    const upgCost = getFactoryUpgradeCost(fLevel);

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>${def.icon} ${def.name} <small class="muted">(Lvl ${fLevel}/5)</small></h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <div class="row-between" style="margin-bottom:10px">
          <span class="muted">Rychlost výroby: -${(fLevel - 1) * 10}%</span>
          ${
            fLevel < 5
              ? `<button class="btn-mini" id="btn-f-upg">⬆️ Vylepšit (${upgCost} 🪙)</button>`
              : `<span class="ing-ok">✅ Max úroveň</span>`
          }
        </div>

        <div class="factory-section">
          <h4>Hotové výrobky (${b.factory.finished.length})</h4>
          <div class="shelf-row">
            ${
              b.factory.finished.length === 0
                ? '<span class="muted">Zatím nic hotového</span>'
                : b.factory.finished
                    .map((id, i) => {
                      const it = ITEMS[id];
                      return `<button class="shelf-item" data-collect="${i}">${it?.icon ?? ''}<span>${it?.name ?? id}</span></button>`;
                    })
                    .join('')
            }
          </div>
        </div>

        <div class="factory-section">
          <div class="row-between">
            <h4>Fronta výroby (${b.factory.queue.length}/${b.factory.maxSlots})</h4>
            ${
              b.factory.maxSlots < 6
                ? `<button class="btn-mini" id="btn-slot">+ Slot (3 💵)</button>`
                : ''
            }
          </div>
          <div class="queue-row">
            ${
              b.factory.queue.length === 0
                ? '<span class="muted">Fronta je prázdná</span>'
                : b.factory.queue
                    .map((job, idx) => {
                      const rec = RECIPES.find((r) => r.id === job.recipeId);
                      const it = rec ? ITEMS[rec.outputItem] : null;
                      const left = Math.max(0, Math.ceil((job.finishAt - now) / 1000));
                      return `
                        <div class="queue-chip">
                          <span>${it?.icon ?? ''} ${left}s</span>
                          ${idx === 0 ? `<button class="btn-mini" id="btn-speed">⚡ 1 💵</button>` : ''}
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        </div>

        <div class="factory-section">
          <h4>Recepty</h4>
          <div class="recipe-list">
            ${recipes
              .map((r) => {
                const out = ITEMS[r.outputItem];
                const locked = this.state.level < r.unlockLevel;
                const ingHtml = Object.entries(r.ingredients)
                  .map(([id, qty]) => {
                    const have = this.state.inventory[id] || 0;
                    const cls = have >= qty ? 'ing-ok' : 'ing-miss';
                    return `<span class="${cls}">${ITEMS[id]?.icon ?? id} ${have}/${qty}</span>`;
                  })
                  .join(' ');
                return `
                  <div class="recipe-row ${locked ? 'locked' : ''}">
                    <div>
                      <strong>${out?.icon ?? ''} ${out?.name ?? r.id}</strong> ${r.outputAmount > 1 ? `×${r.outputAmount}` : ''}
                      <div class="recipe-ing">${ingHtml} • ⏱️ ${r.craftTimeSec}s</div>
                    </div>
                    <button class="btn-primary btn-sm" data-craft="${r.id}" ${locked ? 'disabled' : ''}>
                      ${locked ? `Lvl ${r.unlockLevel}` : 'Vyrobit'}
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-f-upg')?.addEventListener('click', () => {
      this.handleActionResult(upgradeFactory(this.state, uid), () => audio.playLevelUp());
      this.renderModal();
    });
    this.modalEl.querySelector('#btn-slot')?.addEventListener('click', () => {
      this.handleActionResult(unlockFactorySlot(this.state, uid), () => audio.playBuild());
      this.renderModal();
    });
    this.modalEl.querySelector('#btn-speed')?.addEventListener('click', () => {
      this.handleActionResult(speedUpFactory(this.state, uid), () => audio.playChime());
      this.renderModal();
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-collect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.collect);
        this.handleActionResult(collectFactoryItem(this.state, uid, idx), () => audio.playHarvest());
        this.renderModal();
      });
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-craft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(craftRecipe(this.state, uid, btn.dataset.craft!), () => audio.playPop());
        this.renderModal();
      });
    });
  }

  private renderAnimalModal(uid: string): void {
    const b = this.state.buildings.find((x) => x.uid === uid);
    const def = b ? ANIMAL_FARMS[b.defId] : null;
    if (!b || !b.animalFarm || !def) return this.closeModal();

    const now = Date.now();
    const feedHave = this.state.inventory[def.feedItem] || 0;
    const feedItem = ITEMS[def.feedItem];
    const outItem = ITEMS[def.outputItem];

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>${def.icon} ${def.name}</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <p class="modal-info">
          Krmivo ve stodole: <strong>${feedItem?.icon ?? ''} ${feedHave} ks</strong> •
          Výnos: ${def.outputAmount}× ${outItem?.icon ?? ''} za ${def.cycleTimeSec}s
        </p>
        <div class="animal-slots">
          ${b.animalFarm.slots
            .map((slot, i) => {
              if (slot.state === 'hungry') {
                return `
                  <div class="animal-card">
                    <div class="animal-ico">${def.icon}</div>
                    <div>Hladové</div>
                    <button class="btn-primary btn-sm" data-feed="${i}">Nakrmit (1 ${feedItem?.icon ?? ''})</button>
                  </div>
                `;
              }
              if (slot.state === 'producing') {
                const left = slot.readyAt ? Math.max(0, Math.ceil((slot.readyAt - now) / 1000)) : 0;
                return `
                  <div class="animal-card">
                    <div class="animal-ico">${def.icon}</div>
                    <div>⏳ ${left}s</div>
                    <button class="btn-secondary btn-sm" disabled>Pracuje...</button>
                  </div>
                `;
              }
              return `
                <div class="animal-card ready">
                  <div class="animal-ico">${outItem?.icon ?? '✨'}</div>
                  <div>Hotovo!</div>
                  <button class="btn-primary btn-sm" data-collect="${i}">Sebrat +${def.outputAmount}</button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-feed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(feedAnimal(this.state, uid, Number(btn.dataset.feed)), () => audio.playPop());
        this.renderModal();
      });
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-collect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(collectAnimal(this.state, uid, Number(btn.dataset.collect)), () => audio.playHarvest());
        this.renderModal();
      });
    });
  }

  private renderHelipadModal(): void {
    const now = Date.now();
    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>🚁 Zakázky občanů</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <div class="orders-grid">
          ${this.state.orders
            .map((ord) => {
              if (ord.cooldownUntil && ord.cooldownUntil > now) {
                const left = Math.ceil((ord.cooldownUntil - now) / 1000);
                return `
                  <div class="order-card cooldown">
                    <div>⏳ Nová zakázka za ${left}s</div>
                  </div>
                `;
              }
              const ready = canFulfillOrder(this.state, ord);
              const reqHtml = Object.entries(ord.items)
                .map(([id, qty]) => {
                  const have = this.state.inventory[id] || 0;
                  const it = ITEMS[id];
                  return `<span class="${have >= qty ? 'ing-ok' : 'ing-miss'}">${it?.icon ?? id} ${have}/${qty}</span>`;
                })
                .join('');
              return `
                <div class="order-card ${ready ? 'order-ready' : ''}">
                  <div class="order-cust">${ord.customerAvatar} <strong>${ord.customerName}</strong></div>
                  <div class="order-reqs">${reqHtml}</div>
                  <div class="order-reward">Odměna: 🪙 ${ord.rewardCoins} • ⭐ ${ord.rewardXp} XP</div>
                  <div class="order-btns">
                    <button class="btn-primary btn-sm" data-send="${ord.id}" ${ready ? '' : 'disabled'}>Odeslat 🚁</button>
                    <button class="btn-mini" data-trash="${ord.id}" title="Zrušit zakázku">🗑️</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-send]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(fulfillOrder(this.state, btn.dataset.send!), () => {
          audio.playHelicopter();
          audio.playCoin();
        });
        this.renderModal();
      });
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-trash]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(trashOrder(this.state, btn.dataset.trash!), () => audio.playPop());
        this.renderModal();
      });
    });
  }

  private renderTrainModal(): void {
    const now = Date.now();
    const tr = this.state.train;
    const allFilled = tr.crates.every((c) => c.filled);

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>🚂 Nákladní vlak</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        ${
          tr.status === 'traveling' && tr.returnAt
            ? `
              <p class="modal-info">Vlak je na cestě a přiveze vzácný materiál a nářadí do stodoly.</p>
              <div class="train-travel">
                <div>⏳ Návrat za <strong>${Math.max(0, Math.ceil((tr.returnAt - now) / 1000))} s</strong></div>
                <button class="btn-primary" id="btn-train-speed">⚡ Přivolat hned (2 💵)</button>
              </div>
            `
            : `
              <p class="modal-info">Nalož všechny vagóny a odešli vlak pro sklo, cihly, desky a nářadí.</p>
              <div class="crates-grid">
                ${tr.crates
                  .map((c, idx) => {
                    const it = ITEMS[c.itemId];
                    const have = this.state.inventory[c.itemId] || 0;
                    return `
                      <div class="crate-card ${c.filled ? 'filled' : ''}">
                        <div class="crate-ico">${it?.icon ?? c.itemId}</div>
                        <div><strong>${it?.name ?? c.itemId}</strong></div>
                        <div class="${have >= c.amount || c.filled ? 'ing-ok' : 'ing-miss'}">
                          ${c.filled ? '✅ Naloženo' : `${have}/${c.amount}`}
                        </div>
                        ${
                          c.filled
                            ? ''
                            : `<button class="btn-primary btn-sm" data-crate="${idx}" ${have >= c.amount ? '' : 'disabled'}>Naložit</button>`
                        }
                      </div>
                    `;
                  })
                  .join('')}
              </div>
              <div class="modal-actions-row">
                <button class="btn-secondary" id="btn-train-reroll">🔄 Nové bedny</button>
                <button class="btn-primary" id="btn-train-send" ${allFilled ? '' : 'disabled'}>Odeslat vlak 🚂</button>
              </div>
            `
        }
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-train-speed')?.addEventListener('click', () => {
      this.handleActionResult(speedUpTrain(this.state), () => audio.playTrain());
      this.renderModal();
    });
    this.modalEl.querySelector('#btn-train-reroll')?.addEventListener('click', () => {
      this.handleActionResult(rerollTrainCrates(this.state), () => audio.playPop());
      this.renderModal();
    });
    this.modalEl.querySelector('#btn-train-send')?.addEventListener('click', () => {
      this.handleActionResult(sendTrain(this.state), () => audio.playTrain());
      this.renderModal();
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-crate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(fillTrainCrate(this.state, Number(btn.dataset.crate)), () => audio.playPop());
        this.renderModal();
      });
    });
  }

  private renderShipModal(): void {
    const now = Date.now();
    const sh = this.state.ship;
    const allFilled = sh.crates.every((c) => c.filled);

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>🚢 Nákladní loď (Přístav)</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        ${
          sh.status === 'sailing' && sh.returnAt
            ? `
              <p class="modal-info">Loď je na moři a brzy připluje s novou objednávkou.</p>
              <div class="train-travel">
                <div>⏳ Návrat za <strong>${Math.max(0, Math.ceil((sh.returnAt - now) / 1000))} s</strong></div>
                <button class="btn-primary" id="btn-ship-speed">⚡ Přivolat hned (2 💵)</button>
              </div>
            `
            : `
              <p class="modal-info">Nalož lodní bedny pro velkou odměnu mincí, T-Cash a 2× vzácný materiál!</p>
              <div class="crates-grid">
                ${sh.crates
                  .map((c, idx) => {
                    const it = ITEMS[c.itemId];
                    const have = this.state.inventory[c.itemId] || 0;
                    return `
                      <div class="crate-card ${c.filled ? 'filled' : ''}">
                        <div class="crate-ico">${it?.icon ?? c.itemId}</div>
                        <div><strong>${it?.name ?? c.itemId}</strong></div>
                        <div class="${have >= c.amount || c.filled ? 'ing-ok' : 'ing-miss'}">
                          ${c.filled ? '✅ Naloženo' : `${have}/${c.amount}`}
                        </div>
                        ${
                          c.filled
                            ? ''
                            : `<button class="btn-primary btn-sm" data-scrate="${idx}" ${have >= c.amount ? '' : 'disabled'}>Naložit</button>`
                        }
                      </div>
                    `;
                  })
                  .join('')}
              </div>
              <div class="modal-actions-row">
                <button class="btn-primary" id="btn-ship-send" ${allFilled ? '' : 'disabled'}>Vypravit loď 🚢</button>
              </div>
            `
        }
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-ship-speed')?.addEventListener('click', () => {
      this.handleActionResult(speedUpShip(this.state), () => audio.playChime());
      this.renderModal();
    });
    this.modalEl.querySelector('#btn-ship-send')?.addEventListener('click', () => {
      this.handleActionResult(sendShip(this.state), () => audio.playLevelUp());
      this.renderModal();
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-scrate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(fillShipCrate(this.state, Number(btn.dataset.scrate)), () => audio.playPop());
        this.renderModal();
      });
    });
  }

  private renderBarnModal(): void {
    const used = getBarnUsed(this.state);
    const upgCost = getBarnUpgradeCost(this.state.barnUpgradeLevel);
    const entries = Object.entries(this.state.inventory).filter(([, qty]) => qty > 0);
    const canUpgrade =
      (this.state.inventory.nail || 0) >= upgCost.nail &&
      (this.state.inventory.hammer || 0) >= upgCost.hammer &&
      (this.state.inventory.paint || 0) >= upgCost.paint;

    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>🏚️ Stodola (${used}/${this.state.barnCapacity})</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>

        <div class="barn-upgrade">
          <div>
            <strong>Vylepšení (+15 míst):</strong>
            🔩 ${this.state.inventory.nail || 0}/${upgCost.nail} •
            🔨 ${this.state.inventory.hammer || 0}/${upgCost.hammer} •
            🪣 ${this.state.inventory.paint || 0}/${upgCost.paint}
          </div>
          <button class="btn-primary btn-sm" id="btn-barn-upg" ${canUpgrade ? '' : 'disabled'}>Vylepšit</button>
        </div>

        <div class="barn-list">
          ${
            entries.length === 0
              ? '<p class="muted">Stodola je prázdná.</p>'
              : entries
                  .map(([id, qty]) => {
                    const it = ITEMS[id];
                    return `
                      <div class="barn-row">
                        <span>${it?.icon ?? ''} <strong>${it?.name ?? id}</strong> ×${qty}</span>
                        <button class="btn-mini" data-sell="${id}">Prodat 1 (+${it?.sellPrice ?? 1} 🪙)</button>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-barn-upg')?.addEventListener('click', () => {
      this.handleActionResult(upgradeBarn(this.state), () => audio.playLevelUp());
      this.renderModal();
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(sellItem(this.state, btn.dataset.sell!, 1), () => audio.playCoin());
        this.renderModal();
      });
    });
  }

  private getShopSpriteKey(defId: string): string | null {
    const era = getEra(this.state.eraIndex ?? 0);
    return resolveBuildingSpriteKey(defId, era);
  }

  private renderPlayHubModal(): void {
    const era = getEra(this.state.eraIndex ?? 0);
    const pts = Math.round((this.state.challengePoints ?? 0) * 100) / 100;
    const bonusSoldiers = this.state.purchasedRunnerSoldiers ?? 0;
    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>🎮 Minihry &amp; Výpravy</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <div class="play-hub-grid">
          <div class="play-hub-card">
            <img class="ui-ico-hub" src="./sprites/ui_match3.png" alt="Kostičky" />
            <strong>Kostičky</strong>
            <div class="muted">Level ${this.state.match3Level} • Série ${this.state.match3Streak ?? 0}</div>
            <p>Tvarované desky, koule vedle barev, boostery a body za efektivitu (4 / 3 / 2 / 1 / 0,25).</p>
            <button class="btn-primary" id="hub-go-m3">HRÁT</button>
          </div>
          <div class="play-hub-card">
            <img class="ui-ico-hub" src="./sprites/ui_battle.png" alt="${era.unitName}" />
            <strong>${era.unitName}</strong>
            <div class="muted">Vlna ${this.state.runnerStage} • vs ${era.enemyName}</div>
            <p>Taktický postup po cestě: rozbíjej bedny se zbraněmi, vyhýbej se pastím a poraz bosse.</p>
            <button class="btn-primary" id="hub-go-run">HRÁT</button>
          </div>
          <div class="play-hub-card">
            <img class="ui-ico-hub" src="./sprites/ui_farmland.png" alt="Farmland Sběr" />
            <strong>Farmland Sběr</strong>
            <div class="muted">Ostrov ${era.name.split(':')[0]}</div>
            <p>Sbírej úrodu do batohu, nos ji do stodoly a vydělávej mince pro rozvoj města.</p>
            <button class="btn-primary" id="hub-go-farm">HRÁT</button>
          </div>
          <div class="play-hub-card">
            <div class="ui-ico-hub td-hub-ico">🛡️</div>
            <strong>Obrana pokladnice</strong>
            <div class="muted">Tower Defense • 4 vlny</div>
            <p>Stavěj věže podél cesty a braň pokladnici před opicemi, které chtějí ukrást peníze!</p>
            <button class="btn-primary" id="hub-go-td">HRÁT</button>
          </div>
        </div>
        <div class="hub-rewards-bar">
          <div class="hub-rewards-head">
            <strong>🏅 Pasivní body výzev: ${pts} 🏅</strong>
            <span class="muted">Zakoupení vojáci na start: +${bonusSoldiers} ⚔️</span>
          </div>
          <div class="hub-rewards-grid">
            ${CHALLENGE_REWARDS.map((r) => `
              <button class="hub-reward-btn" data-reward="${r.id}" ${pts < r.costPoints ? 'disabled' : ''} title="${r.description}">
                <span>${r.icon} ${r.name}</span>
                <em>${r.costPoints} 🏅</em>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#hub-go-m3')?.addEventListener('click', () => {
      audio.playPop();
      this.openModal({ type: 'match3' });
    });
    this.modalEl.querySelector('#hub-go-run')?.addEventListener('click', () => {
      audio.playPop();
      this.openModal({ type: 'runner' });
    });
    this.modalEl.querySelector('#hub-go-farm')?.addEventListener('click', () => {
      audio.playPop();
      this.openModal({ type: 'farmland' });
    });
    this.modalEl.querySelector('#hub-go-td')?.addEventListener('click', () => {
      audio.playPop();
      this.openModal({ type: 'defense' });
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-reward]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(redeemChallengeReward(this.state, btn.dataset.reward!), () => audio.playChime());
        this.renderModal();
      });
    });
  }

  private renderMenuModal(): void {
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true);

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>⚙️ Menu &amp; Nastavení</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <div class="barn-list">
          <button class="btn-secondary" id="menu-move">${ICONS.move} Přesunout budovy na mapě</button>
          <button class="btn-secondary" id="menu-rot">${ICONS.rotate} Otočit 2.5D kameru o 90°</button>
          <button class="btn-secondary" id="menu-save">${ICONS.save} Cloud Save &amp; Záloha</button>
          <button class="btn-secondary" id="menu-mute">${audio.isMuted() ? ICONS.soundOff : ICONS.soundOn} Zvuk: ${audio.isMuted() ? 'Vypnuto' : 'Zapnuto'}</button>
          <button class="btn-secondary" id="menu-hub">${ICONS.home} Zpět na výběr her</button>
        </div>
        ${
          !isStandalone
            ? `<div class="ios-install-box">
                <strong>📱 Instalace na iPhone (iOS)</strong>
                <p>Otevři tuto stránku v prohlížeči <strong>Safari</strong> → klepni dole na ikonu <strong>Sdílet</strong> (čtverec se šipkou nahoru) → vyber <strong>Přidat na plochu</strong>.</p>
              </div>`
            : ''
        }
      </div>
    `;
    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#menu-move')?.addEventListener('click', () => {
      audio.playPop();
      this.closeModal();
      this.clearModes();
      this.bannerEl.dataset.mode = 'move-pick';
      this.updateModeBanner();
    });
    this.modalEl.querySelector('#menu-rot')?.addEventListener('click', () => {
      audio.playPop();
      this.renderer.rotateCamera();
    });
    this.modalEl.querySelector('#menu-save')?.addEventListener('click', () => {
      audio.playPop();
      this.openModal({ type: 'save' });
    });
    this.modalEl.querySelector('#menu-mute')?.addEventListener('click', () => {
      audio.toggleMute();
      this.renderMenuModal();
    });
    this.modalEl.querySelector('#menu-hub')?.addEventListener('click', () => {
      this.saveState();
      this.closeModal();
      this.onBackToHub();
    });
  }

  private renderShopModal(tab: 'farming' | 'factory' | 'town' | 'military' | 'special' | 'decor'): void {
    const items = Object.values(BUILDINGS).filter((def) => {
      if (def.costCoins === 0 && def.maxCount === 1) return false;
      if (tab === 'farming') return def.kind === 'field' || def.kind === 'animal_farm';
      if (tab === 'factory') return def.kind === 'factory';
      if (tab === 'town') return def.kind === 'house' || def.kind === 'community';
      if (tab === 'military') return def.kind === 'military';
      if (tab === 'special') return def.kind === 'special';
      return def.kind === 'decor';
    });

    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>🏗️ Stavby a obchod</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <div class="shop-tabs">
          <button class="tab-btn ${tab === 'farming' ? 'active' : ''}" data-tab="farming">🌾 Farma</button>
          <button class="tab-btn ${tab === 'factory' ? 'active' : ''}" data-tab="factory">🏭 Továrny</button>
          <button class="tab-btn ${tab === 'town' ? 'active' : ''}" data-tab="town">🏘️ Město</button>
          <button class="tab-btn ${tab === 'military' ? 'active' : ''}" data-tab="military">⚔️ Armáda</button>
          <button class="tab-btn ${tab === 'special' ? 'active' : ''}" data-tab="special">🏛️ Speciální</button>
          <button class="tab-btn ${tab === 'decor' ? 'active' : ''}" data-tab="decor">🌳 Prvky</button>
        </div>
        <div class="shop-grid">
          ${items
            .map((def) => {
              const count = this.state.buildings.filter((b) => b.defId === def.id).length;
              const locked = this.state.level < def.unlockLevel;
              const maxed = count >= def.maxCount;
              const matStr = def.costMaterials
                ? Object.entries(def.costMaterials)
                    .map(([id, q]) => `${ITEMS[id]?.icon ?? id} ${q}`)
                    .join(' ')
                : '';
              const spriteKey = this.getShopSpriteKey(def.id);
              const bonusPill = def.popProvided
                ? `+${def.popProvided} 👥`
                : def.popCapProvided
                ? `+${def.popCapProvided} 🏠`
                : def.militaryPowerProvided
                ? `+${def.militaryPowerProvided} ⚔️`
                : '';
              return `
                <div class="shop-card ${locked || maxed ? 'locked' : ''}">
                  <div class="shop-top">
                    ${
                      spriteKey
                        ? `<img class="shop-sprite" src="./sprites/${spriteKey}.png?v=3" alt="${def.name}" />`
                        : `<span class="shop-ico">${def.icon}</span>`
                    }
                    <span class="shop-count">${count}/${def.maxCount}</span>
                  </div>
                  <strong>${def.name}</strong>
                  ${bonusPill ? `<div class="shop-bonus">${bonusPill}</div>` : ''}
                  <div class="shop-cost">🪙 ${def.costCoins} ${matStr} ${def.popRequired ? `• 👥 ${def.popRequired}` : ''}</div>
                  <button class="btn-primary btn-sm" data-buy="${def.id}" ${locked || maxed ? 'disabled' : ''}>
                    ${locked ? `🔒 Lvl ${def.unlockLevel}` : maxed ? 'Maximum' : 'Postavit'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="shop-footer-bar">
          <span>${ICONS.coin} ${this.state.coins.toLocaleString('cs-CZ')}</span>
          <span>${ICONS.tcash} ${this.state.tcash}</span>
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playPop();
        this.openModal({ type: 'shop', tab: btn.dataset.tab as 'farming' | 'factory' | 'town' | 'military' | 'special' | 'decor' });
      });
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playPop();
        this.buildDefId = btn.dataset.buy!;
        this.closeModal();
        this.updateModeBanner();
      });
    });
  }

  private renderExpansionModal(zoneId: string): void {
    const zone = this.state.expansions.find((z) => z.id === zoneId);
    if (!zone) return this.closeModal();

    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>🗺️ Rozšíření území</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <p class="modal-info">Chceš odemknout novou oblast <strong>${zone.label}</strong>?</p>
        <div class="modal-actions-row">
          <button class="btn-primary" id="btn-unlock-zone">Odemknout za ${zone.costCoins} 🪙</button>
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-unlock-zone')?.addEventListener('click', () => {
      this.handleActionResult(unlockExpansion(this.state, zoneId), () => audio.playLevelUp());
      this.closeModal();
    });
  }

  private renderEventsModal(): void {
    const theme = WEEKLY_THEMES.find((t) => t.id === this.state.weeklyEvent.themeId) ?? WEEKLY_THEMES[0];
    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>🏆 Denní mise &amp; Týdenní event</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>

        <div class="cloud-box" style="margin-bottom:12px">
          <h4>${theme.icon} ${theme.name} • ⭐ ${this.state.weeklyEvent.points} bodů</h4>
          <p class="modal-info">${theme.description}</p>
          <div class="event-tiers">
            ${theme.milestones
              .map((m, idx) => {
                const claimed = this.state.weeklyEvent.claimedTiers.includes(idx);
                const ready = this.state.weeklyEvent.points >= m.points && !claimed;
                const matIcon = m.material ? ` +1 ${ITEMS[m.material]?.icon ?? ''}` : '';
                return `
                  <div class="tier-card ${claimed ? 'claimed' : ready ? 'ready' : ''}">
                    <strong>⭐ ${m.points}</strong>
                    <span>🪙 ${m.coins} • 💵 ${m.tcash}${matIcon}</span>
                    ${
                      claimed
                        ? `<span class="ing-ok">✅</span>`
                        : `<button class="btn-primary btn-sm" data-tier="${idx}" ${ready ? '' : 'disabled'}>Vyzvednout</button>`
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="cloud-box" style="margin-bottom:12px">
          <h4>🍀 Dům štěstí • Čtyřlístky: ${this.state.clovers ?? 0}/5</h4>
          <p class="modal-info">Sbírej čtyřlístky z vlaků, vrtulníků a miniher a otevírej truhly s T-Cash a materiálem!</p>
          <button class="btn-primary btn-sm" id="btn-luck-chest" ${(this.state.clovers ?? 0) >= 5 ? '' : 'disabled'}>
            Otevřít truhlu štěstí (5 🍀)
          </button>
        </div>

        <h4 style="margin:0 0 8px;font-size:14px">📅 Denní úkoly</h4>
        <div class="recipe-list">
          ${this.state.dailyTasks
            .map((t) => {
              const ready = t.progress >= t.target && !t.claimed;
              return `
                <div class="recipe-row">
                  <div>
                    <strong>${t.label}</strong> (${t.progress}/${t.target})
                    <div class="recipe-ing">🪙 ${t.rewardCoins} • 💵 ${t.rewardTcash} • ⭐ ${t.rewardStars}</div>
                  </div>
                  ${
                    t.claimed
                      ? `<span class="ing-ok">✅ Hotovo</span>`
                      : `<button class="btn-primary btn-sm" data-daily="${t.id}" ${ready ? '' : 'disabled'}>Odměna</button>`
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-luck-chest')?.addEventListener('click', () => {
      this.handleActionResult(openHouseOfLuckChest(this.state), () => audio.playLevelUp());
      this.renderModal();
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-daily]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(claimDailyTask(this.state, btn.dataset.daily!), () => audio.playCoin());
        this.renderModal();
      });
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(claimWeeklyMilestone(this.state, Number(btn.dataset.tier)), () => audio.playLevelUp());
        this.renderModal();
      });
    });
  }

  private renderEraModal(): void {
    const era = getEra(this.state.eraIndex ?? 0);
    const nextEra = ERAS[era.index + 1] ?? null;
    const stageCost = Math.round(era.monumentCostCoins * (0.6 + (this.state.monumentStage ?? 0) * 0.4));
    const canAdvance =
      nextEra !== null &&
      (this.state.monumentStage ?? 0) >= 3 &&
      this.state.level >= nextEra.minLevel;

    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>🏛️ Cesta civilizací — ${era.name} (${era.yearsLabel})</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>

        <div class="cloud-box" style="margin-bottom:12px">
          <h4>${era.monumentIcon} Monument éry: ${era.monumentName} (${this.state.monumentStage ?? 0}/3)</h4>
          <p class="modal-info">
            Doprava: <strong>${era.landTransportLabel}</strong> &amp; <strong>${era.waterTransportLabel}</strong> •
            Armáda: <strong>${era.unitName}</strong>
          </p>
          <div class="modal-actions-row">
            ${
              (this.state.monumentStage ?? 0) < 3
                ? `<button class="btn-primary btn-sm" id="btn-mon-build">Postavit fázi ${(this.state.monumentStage ?? 0) + 1}/3 (${stageCost} 🪙)</button>`
                : nextEra
                ? `<button class="btn-primary btn-sm" id="btn-era-next" ${canAdvance ? '' : 'disabled'}>
                    ${
                      this.state.level < nextEra.minLevel
                        ? `🔒 Postup do: ${nextEra.name} (vyžaduje Lvl ${nextEra.minLevel})`
                        : `🚀 Postoupit do éry: ${nextEra.name} (+10 💵)`
                    }
                   </button>`
                : `<span class="ing-ok">🏆 Nejvyšší postmoderní éra dobyta!</span>`
            }
          </div>
        </div>

        <h4 style="margin:0 0 8px;font-size:14px">⏳ Časová linie (10 ér)</h4>
        <div class="recipe-list">
          ${ERAS.map((e) => {
            const isCur = e.index === era.index;
            const isDone = e.index < era.index;
            return `
              <div class="recipe-row ${isCur ? 'order-ready' : ''}" style="${!isCur && !isDone ? 'opacity:0.65' : ''}">
                <div>
                  <strong>${e.monumentIcon} ${e.index + 1}. ${e.name}</strong> <small class="muted">(${e.yearsLabel})</small>
                  <div class="recipe-ing">${e.landTransportLabel} • ${e.waterTransportLabel} • ${e.unitName}</div>
                </div>
                <span class="${isDone ? 'ing-ok' : 'muted'}">${isDone ? '✅' : isCur ? '▶ Aktivní' : `Lvl ${e.minLevel}`}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-mon-build')?.addEventListener('click', () => {
      this.handleActionResult(buildMonumentStage(this.state), () => audio.playBuild());
      this.renderModal();
    });
    this.modalEl.querySelector('#btn-era-next')?.addEventListener('click', () => {
      this.handleActionResult(advanceEra(this.state), () => audio.playLevelUp());
      this.renderModal();
    });
  }

  private renderMarketModal(): void {
    const leftSec = Math.max(0, Math.ceil((this.state.marketRefreshAt - Date.now()) / 1000));
    this.modalEl.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>🛒 Městský trh</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>
        <div class="row-between" style="margin-bottom:10px">
          <span class="muted">Nové zboží za ${leftSec}s</span>
          <button class="btn-mini" id="btn-mkt-refresh">🔄 Obnovit (1 💵)</button>
        </div>
        <div class="shop-grid">
          ${this.state.marketOffers
            .map((o) => {
              const it = ITEMS[o.itemId];
              return `
                <div class="shop-card ${o.bought ? 'locked' : ''}">
                  <div class="shop-ico">${it?.icon ?? '📦'}</div>
                  <strong>${it?.name ?? o.itemId} ×${o.amount}</strong>
                  <div class="shop-cost">🪙 ${o.priceCoins}</div>
                  <button class="btn-primary btn-sm" data-mkt="${o.id}" ${o.bought ? 'disabled' : ''}>
                    ${o.bought ? 'Koupeno' : 'Koupit'}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());
    this.modalEl.querySelector('#btn-mkt-refresh')?.addEventListener('click', () => {
      this.handleActionResult(refreshMarketEarly(this.state), () => audio.playPop());
      this.renderModal();
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-mkt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleActionResult(buyMarketOffer(this.state, btn.dataset.mkt!), () => audio.playCoin());
        this.renderModal();
      });
    });
  }

  private renderSaveModal(): void {
    const code = encodeSaveCode('township', TOWNSHIP_SAVE_VERSION, this.state);
    const cfg = getCloudConfig();
    const pairCode = cfg ? encodeCloudConfig(cfg) : '';
    const lastSyncStr = cfg?.lastSyncAt
      ? new Date(cfg.lastSyncAt).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })
      : 'zatím ne';

    this.modalEl.innerHTML = `
      <div class="ts-modal ts-modal-wide">
        <div class="modal-head">
          <h3>💾 Cloud Save &amp; Záloha</h3>
          <button class="modal-close" id="m-close">✕</button>
        </div>

        <div class="cloud-box">
          <h4>☁️ Automatický GitHub Gist Cloud Save</h4>
          ${
            cfg
              ? `
                <p class="modal-info">
                  Stav: <strong>✅ Připojeno</strong> • Gist: <code>${cfg.gistId.slice(0, 8)}…</code> • Poslední sync: <strong>${lastSyncStr}</strong>
                </p>
                <div class="modal-actions-row">
                  <button class="btn-primary btn-sm" id="btn-cloud-sync">☁️ Synchronizovat teď</button>
                  <button class="btn-mini danger" id="btn-cloud-disconnect">Odpojit</button>
                </div>
                <p class="modal-info" style="margin-top:10px">
                  <strong>Párovací kód pro iPhone / další PC</strong> (vlož na druhém zařízení):
                </p>
                <input class="cloud-input" id="cloud-pair-out" readonly value="${pairCode}" />
                <div class="modal-actions-row">
                  <button class="btn-secondary btn-sm" id="btn-copy-pair">Kopírovat párovací kód</button>
                </div>
              `
              : `
                <p class="modal-info">
                  Ukládej postup automaticky do soukromého GitHub Gistu, aby se PC i iPhone samy synchronizovaly.
                </p>
                <div class="cloud-setup-grid">
                  <div>
                    <label class="cloud-label">1. První zařízení (GitHub Token se scope <code>gist</code>)</label>
                    <input class="cloud-input" id="cloud-token" type="password" placeholder="ghp_... nebo github_pat_..." />
                    <input class="cloud-input" id="cloud-gist-id" placeholder="Volitelné: existující Gist ID (jinak se vytvoří nový)" />
                    <button class="btn-primary btn-sm" id="btn-cloud-connect">Vytvořit tajný Gist &amp; připojit</button>
                  </div>
                  <div>
                    <label class="cloud-label">2. Druhé zařízení (iPhone / PC) — vlož párovací kód</label>
                    <input class="cloud-input" id="cloud-pair-in" placeholder="AG_SYNC_1:..." />
                    <button class="btn-secondary btn-sm" id="btn-cloud-pair">Spárovat zařízení</button>
                  </div>
                </div>
              `
          }
        </div>

        <hr class="modal-sep" />
        <details>
          <summary class="cloud-summary">📋 Ruční záloha (Export / Import kódu bez internetu)</summary>
          <p class="modal-info" style="margin-top:8px">Kód aktuálního města:</p>
          <textarea class="save-box" id="save-export" readonly>${code}</textarea>
          <div class="modal-actions-row">
            <button class="btn-secondary btn-sm" id="btn-copy-save">Kopírovat kód</button>
          </div>
          <p class="modal-info" style="margin-top:8px">Vložit kód z druhého zařízení:</p>
          <textarea class="save-box" id="save-import" placeholder="Sem vlož exportovaný kód..."></textarea>
          <div class="modal-actions-row">
            <button class="btn-secondary btn-sm" id="btn-load-save">Načíst uloženou hru</button>
            <button class="btn-mini danger" id="btn-reset-save">Resetovat město</button>
          </div>
        </details>
      </div>
    `;

    this.modalEl.querySelector('#m-close')?.addEventListener('click', () => this.closeModal());

    // Cloud handlers
    this.modalEl.querySelector('#btn-cloud-sync')?.addEventListener('click', async () => {
      await this.syncWithCloud(false);
      this.renderModal();
    });

    this.modalEl.querySelector('#btn-cloud-disconnect')?.addEventListener('click', () => {
      clearCloudConfig();
      this.showToast('Cloud Save odpojen.');
      this.renderModal();
    });

    this.modalEl.querySelector('#btn-copy-pair')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pairCode);
        this.showToast('Párovací kód zkopírován!');
      } catch {
        this.modalEl.querySelector<HTMLInputElement>('#cloud-pair-out')?.select();
        this.showToast('Označ kód a zkopíruj ho.');
      }
    });

    this.modalEl.querySelector('#btn-cloud-connect')?.addEventListener('click', async () => {
      const token = this.modalEl.querySelector<HTMLInputElement>('#cloud-token')?.value.trim() ?? '';
      const existingGist = this.modalEl.querySelector<HTMLInputElement>('#cloud-gist-id')?.value.trim() ?? '';
      if (!token) {
        audio.playError();
        this.showToast('Zadej GitHub token.', true);
        return;
      }

      let gistId = existingGist;
      if (!gistId) {
        const envelopeJson = JSON.stringify({
          v: TOWNSHIP_SAVE_VERSION,
          gameId: 'township',
          updatedAt: Date.now(),
          data: this.state,
        });
        const created = await createSecretSaveGist(token, { 'township.json': envelopeJson });
        if (!created.ok || !created.gistId) {
          audio.playError();
          this.showToast(created.error ?? 'Nepodařilo se vytvořit Gist.', true);
          return;
        }
        gistId = created.gistId;
      }

      saveCloudConfig({ token, gistId, lastSyncAt: Date.now() });
      await this.syncWithCloud(false);
      audio.playLevelUp();
      this.renderModal();
    });

    this.modalEl.querySelector('#btn-cloud-pair')?.addEventListener('click', async () => {
      const raw = this.modalEl.querySelector<HTMLInputElement>('#cloud-pair-in')?.value ?? '';
      const parsed = decodeCloudConfig(raw);
      if (!parsed) {
        audio.playError();
        this.showToast('Neplatný párovací kód.', true);
        return;
      }
      saveCloudConfig({ ...parsed, lastSyncAt: null });
      await this.syncWithCloud(false);
      audio.playLevelUp();
      this.renderModal();
    });

    // Manual handlers
    this.modalEl.querySelector('#btn-copy-save')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code);
        this.showToast('Kód zkopírován do schránky!');
      } catch {
        const ta = this.modalEl.querySelector<HTMLTextAreaElement>('#save-export');
        ta?.select();
        this.showToast('Označ kód a zkopíruj ho.');
      }
    });
    this.modalEl.querySelector('#btn-load-save')?.addEventListener('click', () => {
      const raw = this.modalEl.querySelector<HTMLTextAreaElement>('#save-import')?.value ?? '';
      const imported = decodeSaveCode<TownshipState>(raw, 'township', TOWNSHIP_SAVE_VERSION);
      if (!imported) {
        audio.playError();
        this.showToast('Neplatný kód uložení.', true);
        return;
      }
      this.state = imported;
      tickTownship(this.state, Date.now());
      this.saveState();
      this.renderHud();
      audio.playLevelUp();
      this.showToast('Město úspěšně načteno!');
      this.closeModal();
    });
    this.modalEl.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      const ok = window.confirm(
        'Opravdu chceš resetovat celé město? Záloha předchozího stavu bude uložena lokálně pod klíčem ales_games_township_backup.'
      );
      if (!ok) return;
      try {
        localStorage.setItem('ales_games_township_backup', JSON.stringify(this.state));
      } catch {
        // Ignore storage quota errors
      }
      this.state = createInitialTownshipState();
      this.saveState();
      this.renderHud();
      this.showToast('Založeno nové město (záloha uložena).');
      this.closeModal();
    });
  }
}
