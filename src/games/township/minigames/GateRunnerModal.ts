import { audio } from '../../../shared/audio';
import { drawTrainingGate, drawTrainingSquad, drawWarStandard, paintTrainingTrail, type TrainingFormationChange } from './trainingArt';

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
  trailBeast?: boolean;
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
  expedition?: boolean;
  missionName?: string;
  missionArt?: string;
  onStart?: () => void;
  onLoss?: () => void;
  onContinue?: () => void;
  stage: number;
  eraId?: string;
  eraName: string;
  unitName: string;
  enemyName: string;
  soldierSprite?: string;
  enemySprite?: string;
  militaryBonus?: number;
  onWin: (bonusCoins: number, survivors: number) => string | void;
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

export function expeditionTraining(power: number) {
  const reinforcements = Math.min(18, Math.max(0, power));
  return {
    reinforcements,
    startingSquad: 6 + reinforcements,
    spearDamage: 1 + Math.min(2, Math.floor(reinforcements / 3)),
  };
}

export function openGateRunnerModal(container: HTMLElement, opts: RunnerOptions): () => void {
  const expedition = opts.expedition;
  const W = 460;
  const narrowPortrait = !expedition && matchMedia('(max-width: 600px) and (orientation: portrait)').matches;
  const H = narrowPortrait
    ? Math.max(560, Math.min(720, Math.round(W * (innerHeight - 218) / Math.max(1, innerWidth - 18))))
    : 560;
  const horizonOffset = H - 560;
  const bossEntryY = 135 + horizonOffset;
  const LANE_LEFT = 48;
  const LANE_RIGHT = W - 48;

  const training = expeditionTraining(opts.militaryBonus ?? 0);
  const milBonus = training.reinforcements;
  let mode: 'attack' | 'defense' = 'attack';
  const startingSquad = expedition ? training.startingSquad : 4 + Math.floor(opts.stage / 2) + milBonus;
  const expeditionDepth = Math.max(0, opts.stage - 1);
  const trailBeastHp = 11 + 3 * expeditionDepth;
  const guardianHp = 18 + 6 * expeditionDepth;
  const spearDamage = training.spearDamage;
  let squad = startingSquad;
  let playerX = W / 2;
  let targetX = W / 2;
  let fireTimer = 0;
  let muzzleFlash = 0;
  let shakeTimer = 0;
  let distance = 0;
  const compareGates = !expedition && opts.stage >= 3;
  const gateCrossingY = H - 82;
  const gateLockY = gateCrossingY - 64;
  const gateRows = 6 + Math.min(2, Math.floor(opts.stage / 2));
  const firstGateY = 238 + horizonOffset;
  const rowSpacing = 290;
  const bossStartY = firstGateY - gateRows * rowSpacing - 110;
  const totalDistance = expedition ? 400 : bossEntryY - bossStartY;
  let gameState: 'ready' | 'playing' | 'won' | 'lost' = 'ready';
  let expeditionRoute: GateObj['side'] | undefined;
  let rafId = 0;
  let lastTime = performance.now();

  let weapon: WeaponType = 'basic';
  let weaponTimer = 0;
  let shield = 0;
  let freezeTimer = 0;
  let bonusCoins = 0;
  const showStandards = !expedition && opts.stage >= 2;
  const reinforcementInterval = 5.2;
  const warningLead = 1.4;
  const reinforcementY = 168;
  const commanderX = (seconds: number) => W / 2 + Math.sin(seconds * 1.25) * 118;
  let bossSpawnTimer = 0;
  let reinforcementX: number | null = null;
  let chargeClock = 0;
  let chargeX: number | null = null;
  let chargeTrail = 0;
  let chargeTrailX = 0;
  let counterWindow = 0;
  let guardianInArena = false;
  let trainingBossInArena = false;
  let trainingBossHasStruck = false;
  let trainingBossInCover = false;
  let trainingContactFlash = 0;
  let trainingContactOutcome: 'hit' | 'blocked' | 'dodge' | null = null;
  const guardianName = opts.missionName ? opts.enemyName : 'Strážce stezky';
  let victoryPause = 0;
  let victorySummary = '';
  const chargeWarning = Math.max(0.9, 1.4 - 0.1 * expeditionDepth);
  const chargeWidth = 45;
  const chargeTravelTime = 0.32;

  const bullets: Bullet[] = [];
  let formationChange: TrainingFormationChange | null = null;
  let shieldFlash = 0;
  let gatesPassed = 0;
  let finalGateSquad: number | null = null;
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
  const art = './minigames/';
  const soldierImg = loadImg(expedition || !opts.soldierSprite || opts.soldierSprite === 'africa_hunter' ? `${art}hunter.webp` : `./sprites/${opts.soldierSprite}.png`);
  const enemyImg = loadImg(expedition || !opts.enemySprite ? `${art}bandit.webp` : `./sprites/${opts.enemySprite}.png`);
  const beastImg = loadImg(`${art}sabertooth.webp`);
  const bossImg = expedition
    ? (opts.missionName ? enemyImg : beastImg)
    : loadImg(opts.eraId === 'africa' ? './defense/tusk-chief.webp' : './sprites/boss_red.png');
  let litTrainingBoss: HTMLCanvasElement | null = null;
  const trailImg = expedition ? loadImg(`${art}forest-trail.webp`) : null;
  const missionImg = opts.missionArt ? loadImg(opts.missionArt) : null;
  const routeHint = opts.missionName && opts.stage >= 2
    ? 'Vlevo projdeš k posilám přes hlídku. Vpravo je bedna a šelma.'
    : 'Vlevo jsou posily, vpravo bedna a šelma.';
  const coinImg = loadImg(`${art}coin.webp`);
  const coinIcon = `<img src="${art}coin.webp" class="minigame-coin" alt="mincí">`;
  const trainingTrail = expedition ? null : loadImg(`${art}training-trail.webp`);
  let paintedTrail: HTMLCanvasElement | null = null;
  const crateImg = loadImg(`${art}chest.webp`);
  function addFloatingMsg(x: number, y: number, text: string, color = '#fef08a'): void {
    const duration = expedition ? 1.55 : 1.15;
    floatMsgs.push({ x, y, text, color, life: duration, maxLife: duration });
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
    if (gameState !== 'playing') return;
    if (kind === 'spread' || kind === 'rapid' || kind === 'rocket') {
      weapon = kind;
      weaponTimer = 14;
      addFloatingMsg(x, y, `${WEAPON_LABELS[kind]}!`, '#93c5fd');
      audio.playChime();
    } else if (kind === 'shield') {
      shield = Math.min(3, shield + 1);
      shieldFlash = 0;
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
      const before = squad;
      squad += addSquad;
      if (!expedition) formationChange = { before, after: squad, remaining: 1.5 };
      addFloatingMsg(x, y, `+${addSquad} vojáků!`, '#4ade80');
      audio.playChime();
    }
    updateStatusBar();
  }

  function buildTrack(): void {
    formationChange = null;
    shieldFlash = 0;
    gatesPassed = 0;
    finalGateSquad = null;
    showGateRecord();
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
    shield = expedition || mode === 'defense' ? 1 : 0;
    freezeTimer = 0;
    bonusCoins = 0;
    bossSpawnTimer = 0;
    reinforcementX = null;
    chargeClock = 0;
    chargeX = null;
    chargeTrail = 0;
    chargeTrailX = 0;
    counterWindow = 0;
    guardianInArena = false;
    trainingBossInArena = false;
    trainingBossHasStruck = false;
    trainingBossInCover = false;
    trainingContactFlash = 0;
    trainingContactOutcome = null;
    victoryPause = 0;

    expeditionRoute = undefined;
    victorySummary = '';
    if (expedition) {
      gates.push(
        { y: 272, side: 'left', op: 'add', val: 2, hit: false, moving: false, phase: 0 },
        { y: 272, side: 'right', op: 'add', val: 0, hit: false, moving: false, phase: 0 },
      );
      crates.push({ x: 326, y: 134, hp: 3, maxHp: 3, reward: 'rapid', flashUntil: 0 });
      enemies.push(
        { x: 328, y: 87, hp: trailBeastHp, maxHp: trailBeastHp, isBoss: false, trailBeast: true, flashUntil: 0 },
        { x: W / 2, y: -265, hp: guardianHp, maxHp: guardianHp, isBoss: true, flashUntil: 0 },
      );
      if (opts.missionName && opts.stage >= 2) {
        const patrolHp = 8 + 4 * expeditionDepth;
        enemies.push({ x: 90, y: 58, hp: patrolHp, maxHp: patrolHp, isBoss: false, flashUntil: 0 });
      }
      if (opts.missionName && opts.stage >= 3) {
        const patrolHp = 10 + 3 * expeditionDepth;
        enemies.push({ x: W / 2, y: -82, hp: patrolHp, maxHp: patrolHp, isBoss: false, flashUntil: 0 });
      }
      return;
    }

    const crateRewards: RewardKind[] = ['spread', 'rapid', 'rocket', 'shield', 'freeze', 'gold', 'reinforce'];
    const pickupPool: PickupKind[] = ['gold', 'shield', 'freeze', 'reinforce'];

    for (let i = 1; i <= gateRows; i++) {
      const gy = firstGateY - (i - 1) * rowSpacing;
      const goodLeft = i % 2 === 1;
      const leftOp: GateObj['op'] = i === 2 ? 'mul' : goodLeft ? (i % 3 === 0 ? 'mul' : 'add') : 'sub';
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
        phase: i * 0.9,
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
      y: bossStartY,
      x: W / 2,
      hp: bossHp,
      maxHp: bossHp,
      isBoss: true,
      flashUntil: 0,
    });
  }

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="ts-modal runner-modal minigame-modal ts-modal-fullscreen ${expedition ? 'expedition-runner' : 'training-runner choosing-stance'}">
      <div class="modal-head">
        <h3>Vojáci <small>${expedition ? opts.missionName ?? 'Stezka pro dřevo' : `${opts.unitName} · Vlna ${opts.stage}`}</small></h3>
        <div class="m3-head-actions">
          ${expedition ? '<button class="m3-rules-button m3-help-trigger" id="run-help-open" type="button" aria-label="Nápověda k Vojákům" aria-haspopup="dialog">?</button>' : ''}
          <button class="modal-close" id="run-close" aria-label="Zavřít ${expedition ? 'výpravu' : 'trénink'}">×</button>
        </div>
      </div>
      <div class="runner-hud">
        <div class="runner-status-bar" id="run-status-bar"></div>
        ${expedition ? '' : '<div class="training-record" aria-live="polite" aria-atomic="true" data-gate-row="0"></div>'}
        ${expedition ? '<div id="run-cue" class="runner-cue" role="status"></div>' : ''}
      </div>
      <div class="runner-stage">
        <canvas id="run-canvas" width="${W}" height="${H}" class="runner-canvas" aria-label="${expedition ? routeHint : 'Bojiště'}"></canvas>
        ${expedition ? '<button class="btn-primary expedition-start" id="run-start">Vyrazit na stezku <span aria-hidden="true">→</span></button>' : `
          <section class="training-brief" aria-labelledby="training-title">
            <img class="training-art" src="${art}training-hunters.webp" alt="">
            <div class="training-order">
              <h4 id="training-title">Zvol taktiku</h4>
              <div class="training-choices" role="group" aria-labelledby="training-title">
                <button type="button" class="stance-choice" id="mode-atk" aria-pressed="true">
                  <strong>Útok</strong><small>Rychlý postup</small>
                </button>
                <button type="button" class="stance-choice" id="mode-def" aria-pressed="false">
                  <strong>Obrana</strong><small>Pomalejší postup</small>
                </button>
              </div>
              <p class="training-loadout" id="run-loadout" aria-live="polite">V oddílu: ${startingSquad} · Bez štítu</p>
              <button type="button" class="training-start" id="run-start">Spustit vlnu ${opts.stage} <span aria-hidden="true">→</span></button>
            </div>
          </section>`}
      </div>
      <div class="runner-controls" role="group" aria-label="Ovládání oddílu">
        <button class="runner-steer" id="run-left" aria-label="Pohyb doleva"><span aria-hidden="true">←</span></button>
        ${expedition ? `<button class="tab-btn runner-mode active" id="mode-atk" aria-pressed="true"><img class="runner-action-icon" src="${art}arrow.webp" alt="">Útok <kbd>1</kbd></button>
        <button class="tab-btn runner-mode" id="mode-def" aria-pressed="false"><span class="runner-action-icon runner-action-shield" aria-hidden="true"></span>Obrana <kbd>2</kbd></button>` : '<span class="training-stance" id="run-stance-label">Útok</span>'}
        <button class="runner-steer" id="run-right" aria-label="Pohyb doprava"><span aria-hidden="true">→</span></button>
      </div>
      <div id="run-footer" class="runner-footer">
        ${expedition ? `<span>Táhni po stezce nebo podrž šipku. ${routeHint}</span>` : compareGates ? '<span>Klepni do pruhu. Oštěpy mění bránu, zámek označí konečnou nabídku.</span>' : '<span>Táhni po stezce, podrž šipku nebo použij A / D.</span>'}
      </div>
    </div>
    ${expedition ? `
      <dialog class="m3-rules" id="run-help" aria-labelledby="run-help-title">
        <header><span>Výprava pozastavena</span><h3 id="run-help-title">Jak vést oddíl</h3></header>
        <div class="m3-rules-content" tabindex="0">
          <p>Táhni po stezce nebo podrž šipku. ${routeHint}</p>
          <dl>
            <div><dt>Červený pruh · výpad</dt><dd>Uhni mimo pruh. Když to nestihneš, přepni na Obranu tlačítkem nebo klávesou 2. Štít zachytí jeden zásah.</dd></div>
            <div><dt>Zlatá záře · odkrytý bok</dt><dd>Po výpadu se vrať proti strážci a přepni na Útok tlačítkem nebo klávesou 1. Oddíl hází oštěpy automaticky.</dd></div>
            <div><dt>Výcvik</dt><dd>Kasárna posílí oddíl a oštěpy. U placených výprav záleží množství kořisti i na tom, kolik lovců se vrátí.</dd></div>
          </dl>
        </div>
        <form method="dialog"><button class="m3-rules-resume" autofocus>Zpět k výpravě</button></form>
      </dialog>
    ` : ''}
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('#run-canvas')!;
  if (!expedition) {
    canvas.style.setProperty('--trail-width', (100 * W / H) + 'cqb');
    canvas.style.aspectRatio = W + ' / ' + H;
  }
  const ctx = canvas.getContext('2d')!;
  const missionEdge = ctx.createLinearGradient(0, 0, 0, 250);
  missionEdge.addColorStop(0, '#000');
  missionEdge.addColorStop(0.38, '#000');
  missionEdge.addColorStop(1, '#0000');
  const footer = container.querySelector<HTMLElement>('#run-footer')!;
  const statusBar = container.querySelector<HTMLElement>('#run-status-bar')!;
  if (!expedition) statusBar.innerHTML = `
    <span class="runner-pill runner-squad"><strong></strong> v oddílu</span>
    <span class="runner-pill" data-weapon></span>
    <span class="runner-pill">Štít <span data-block></span><strong data-shield></strong><small data-freeze></small></span>
    <span class="runner-pill runner-loot"><strong></strong> ${coinIcon}</span>
    <span class="runner-pill runner-boss-cue" role="status"></span>`;
  const stat = (selector: string) => statusBar.querySelector<HTMLElement>(selector);
  const stats = !expedition ? {
    squad: stat('.runner-squad strong')!, weapon: stat('[data-weapon]')!, shield: stat('[data-shield]')!,
    block: stat('[data-block]')!, freeze: stat('[data-freeze]')!, loot: stat('.runner-loot strong')!, cue: stat('.runner-boss-cue')!,
  } : null;
  function showStat(node: HTMLElement, value: string) {
    if (node.textContent !== value) node.textContent = value;
  }
  const record = container.querySelector<HTMLElement>('.training-record');
  function showGateRecord(operation?: string, before = squad): void {
    if (!record) return;
    record.dataset.gateRow = String(gatesPassed);
    const heading = '<span>Brána ' + gatesPassed + ' / ' + gateRows + '</span>';
    if (!operation) {
      delete record.dataset.tone;
      record.innerHTML = heading + '<span class="gate-next">Před první branou</span>';
      return;
    }
    const after = squad;
    record.dataset.tone = after >= before ? 'gain' : 'loss';
    record.innerHTML = heading + `<span class="gate-equation"><span>${before}</span><b class="gate-op">${operation}</b><span aria-hidden="true">→</span><strong class="gate-total">${after}</strong></span>`;
  }
  const stageEl = canvas.parentElement!;
  const cue = container.querySelector<HTMLElement>('#run-cue');
  const helpDialog = container.querySelector<HTMLDialogElement>('#run-help');
  container.querySelector('#run-help-open')?.addEventListener('click', () => {
    clearInput();
    helpDialog?.showModal();
  });
  const heldPointers = new Map<number, number>();
  const expeditionHelp = footer.innerHTML;
  const trainingModal = container.querySelector<HTMLElement>('.training-runner');
  if (trainingTrail) trainingModal?.style.setProperty('--training-landscape', `url("${trainingTrail.src}")`);
  container.querySelector('#run-start')?.addEventListener('click', (e) => {
    if (gameState !== 'ready') return;
    if (trainingModal) {
      trainingModal.classList.remove('choosing-stance');
      container.querySelector<HTMLButtonElement>('#run-left')?.focus({ preventScroll: true });
    } else {
      (e.currentTarget as HTMLButtonElement).remove();
    }
    clearInput();
    opts.onStart?.();
    gameState = 'playing';
  });

  function updateStatusBar(): void {
    if (expedition) {
      statusBar.innerHTML = `
        <span class="runner-pill runner-squad"><strong>${squad}</strong> lovců</span>
        <span class="runner-pill">${shield ? (mode === 'defense' ? 'Krytí zapnuto' : 'Štít připraven') : 'Štít spotřebován'}</span>
        ${milBonus ? `<span class="runner-pill runner-upgrade">Výcvik +${milBonus} · zásah ${spearDamage}×</span>` : ''}
        ${weapon === 'rapid' ? '<span class="runner-pill runner-upgrade">Rychlopalba z bedny</span>' : ''}
      `;
      const message = gameState === 'won' ? `${guardianName} poražen`
        : chargeX !== null || chargeTrail > 0 ? 'Výpad · uhni nebo se kryj'
        : counterWindow > 0 ? 'Odkrytý bok · zaútoč'
        : guardianInArena && gameState === 'playing' ? 'Strážce se kryje'
        : '';
      if (cue && message !== cue.textContent) {
        cue.textContent = message;
        cue.classList.toggle('expedition-danger', gameState === 'playing' && (chargeX !== null || chargeTrail > 0));
        cue.classList.toggle('expedition-counter', counterWindow > 0 && gameState === 'playing');
        cue.classList.toggle('is-victory', gameState === 'won');
      }
      return;
    }
    if (!stats) return;
    const wLabel = weapon === 'basic' ? 'Kopí' : `${WEAPON_LABELS[weapon]} · ${Math.ceil(weaponTimer)} s`;
    const bossCue = chargeX !== null ? 'Velitel se napřahuje — UHNI!'
      : chargeTrail > 0 ? 'Velitel vyráží!'
      : counterWindow > 0 ? 'Velitel je odkrytý'
      : trainingBossInCover ? 'Velitel je v krytu · chystá výpad'
      : trainingBossInArena ? 'Velitel se blíží k oddílu'
      : '';
    showStat(stats.squad, String(squad));
    showStat(stats.weapon, wLabel);
    showStat(stats.shield, String(shield));
    showStat(stats.block, shieldFlash > 0 ? `${shield + 1} →` : '');
    showStat(stats.freeze, freezeTimer > 0 ? `❄ ${Math.ceil(freezeTimer)} s` : '');
    showStat(stats.loot, '+' + bonusCoins);
    showStat(stats.cue, bossCue);
  }

  function cleanup(): void {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', clearInput);
  }

  function closeModal(): void {
    cleanup();
    opts.onClose();
  }

  container.querySelector('#run-close')?.addEventListener('click', closeModal);
  const btnAtk = container.querySelector<HTMLButtonElement>('#mode-atk');
  const btnDef = container.querySelector<HTMLButtonElement>('#mode-def');
  function chooseMode(next: typeof mode): void {
    if (!expedition && gameState !== 'ready') return;
    mode = next;
    const defending = mode === 'defense';
    btnAtk?.classList.toggle('active', !defending);
    btnAtk?.setAttribute('aria-pressed', String(!defending));
    btnDef?.classList.toggle('active', defending);
    btnDef?.setAttribute('aria-pressed', String(defending));
    if (!expedition) {
      squad = defending ? startingSquad + 1 : startingSquad;
      shield = defending ? 1 : 0;
      container.querySelector<HTMLElement>('#run-loadout')!.textContent = `V oddílu: ${squad} · ${defending ? '1 štít' : 'Bez štítu'}`;
      container.querySelector<HTMLElement>('#run-stance-label')!.textContent = defending ? 'Obrana' : 'Útok';
    }
    updateStatusBar();
  }
  btnAtk?.addEventListener('click', () => chooseMode('attack'));
  btnDef?.addEventListener('click', () => chooseMode('defense'));

  const onKeyDown = (e: KeyboardEvent) => {
    if (helpDialog?.open) return;
    if (expedition && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (!e.repeat && e.key === '1') btnAtk?.click();
      if (!e.repeat && e.key === '2') btnDef?.click();
      if (gameState === 'playing' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.preventDefault();
    }
    keys.add(e.key.toLowerCase());
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let steeringPointer: number | null = null;
  let touchBounds: DOMRect | null = null;
  function clearInput(): void {
    keys.clear();
    heldPointers.clear();
    steeringPointer = null;
    touchBounds = null;
  }
  window.addEventListener('blur', clearInput);

  for (const [id, direction] of [['run-left', -1], ['run-right', 1]] as const) {
    const button = container.querySelector<HTMLButtonElement>(`#${id}`)!;
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || gameState !== 'playing') return;
      button.setPointerCapture(event.pointerId);
      heldPointers.set(event.pointerId, direction);
      targetX += direction * 24;
    });
    button.addEventListener('lostpointercapture', (event) => heldPointers.delete(event.pointerId));
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && gameState === 'playing') targetX += direction * 42;
    });
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (gameState !== 'playing' || steeringPointer !== null || e.button !== 0) return;
    steeringPointer = e.pointerId;
    touchBounds = canvas.getBoundingClientRect();
    canvas.setPointerCapture(e.pointerId);
    targetX = ((e.clientX - touchBounds.left) / touchBounds.width) * W;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== steeringPointer || !touchBounds) return;
    targetX = ((e.clientX - touchBounds.left) / touchBounds.width) * W;
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === steeringPointer) { steeringPointer = null; touchBounds = null; }
  });

  function gateDivider(g: GateObj, time: number): number {
    return W / 2 + (g.moving ? Math.sin(time * 1.4 + g.phase) * 14 : 0);
  }

  function gateSpan(g: GateObj, time: number) {
    const road = getRoadBounds(g.y);
    const divider = gateDivider(g, time);
    const x = g.side === 'left' ? road.left + 6 : divider + 4;
    const end = g.side === 'left' ? divider - 4 : road.right - 6;
    return { x, width: Math.max(40, end - x), divider, depth: road.prog };
  }

  function gateResult(g: GateObj, count: number): number {
    switch (g.op) {
      case 'add': return count + g.val;
      case 'mul': return count * g.val;
      case 'sub': return Math.max(0, count - g.val);
      case 'div': return Math.floor(count / g.val);
    }
  }

  function formatGate(g: GateObj): string {
    if (g.op === 'add') return `+${g.val}`;
    if (g.op === 'mul') return `×${g.val}`;
    if (g.op === 'sub') return `-${g.val}`;
    return `÷${g.val}`;
  }

  function damageSquad(loss: number, hitX: number, hitY: number, bossImpact = false): void {
    if (gameState !== 'playing') return;
    if (shield > 0 && (!expedition || mode === 'defense')) {
      shield -= 1;
      spawnParticles(playerX, H - 72, '#38bdf8', 14, 4);
      if (expedition) addFloatingMsg(hitX, hitY - 12, 'Štít zachytil výpad', '#38bdf8');
      else shieldFlash = 1.25;
      shakeTimer = 0.12;
      audio.playPop();
      updateStatusBar();
      return;
    }
    const before = squad;
    squad = Math.max(0, squad - loss);
    if (!expedition) formationChange = { before, after: squad, remaining: 1.5, impact: bossImpact };
    spawnParticles(playerX, H - 62, '#ef4444', 14, 4);
    if (expedition) addFloatingMsg(hitX, hitY - 12, `−${loss} lovci`, '#fca5a5');
    shakeTimer = expedition ? 0.08 : 0.22;
    updateStatusBar();
    audio.playError();
    if (squad <= 0) {
      gameState = 'lost';
      chargeX = null;
      counterWindow = 0;
      updateStatusBar();
      showResultButtons(false);
    }
  }

  function damageEnemy(en: EnemyWave, damage: number): void {
    const nextHp = en.hp - damage;
    // The training commander must physically reach the formation and complete
    // one telegraphed strike. A strong squad still earns the advantage by
    // reducing him to this reserve and finishing him quickly after contact.
    if (!expedition && en.isBoss && !trainingBossHasStruck) {
      const reserveHp = Math.ceil(en.maxHp * 0.35);
      if (!trainingBossInCover && nextHp <= reserveHp) {
        trainingBossInCover = true;
        addFloatingMsg(en.x, en.y + 42, 'V KRYTU · CHYSTÁ VÝPAD', '#f7d897');
        updateStatusBar();
      }
      en.hp = Math.max(reserveHp, nextHp);
      return;
    }
    en.hp = nextHp;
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
        damageEnemy(en, dmg);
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
        damageEnemy(en, 2);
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
    if (gameState !== 'playing') return;
    gameState = 'won';
    chargeX = null;
    counterWindow = 0;
    if (expedition) {
      victoryPause = 0.8;
      addFloatingMsg(W / 2, 135, 'Stezka je volná', '#ffe4a8');
      updateStatusBar();
    }
    audio.playLevelUp();
    victorySummary = opts.onWin(bonusCoins, squad) ?? '';
    if (!expedition) showResultButtons(true);
  }

  function showResultButtons(won: boolean): void {
    if (!won) opts.onLoss?.();
    if (expedition) {
      const result = document.createElement('div');
      result.className = 'expedition-runner-result';
      if (opts.missionName) {
        const heading = document.createElement('h4');
        heading.textContent = won ? `${opts.enemyName} poražen` : 'Oddíl se nevrátil';
        const summary = document.createElement('p');
        summary.textContent = won ? victorySummary : 'Zaplacená mzda zůstává utracená.';
        const done = document.createElement('button');
        done.className = 'btn-primary';
        done.id = 'run-done';
        done.textContent = 'Zpět k výpravám';
        done.addEventListener('click', () => opts.onContinue?.());
        result.append(heading, summary, done);
        stageEl.append(result);
        done.focus({ preventScroll: true });
        return;
      }
      result.innerHTML = won
        ? `<h4>Strážce stezky poražen</h4><p>Do osady se vrací ${squad} lovců se dřevem pro palisádu.</p><button class="btn-primary" id="run-done">Postavit palisádu</button>`
        : '<h4>Lovci se ze stezky nevrátili</h4><button class="btn-primary" id="run-retry">Zkusit výpravu znovu</button>';
      stageEl.append(result);
      result.querySelector('#run-done')?.addEventListener('click', () => opts.onContinue?.());
      result.querySelector('#run-retry')?.addEventListener('click', () => {
        result.remove();
        restart();
      });
      result.querySelector('button')?.focus({ preventScroll: true });
      return;
    }
    const sinceGate = finalGateSquad === null ? 0 : squad - finalGateSquad;
    const gateNote = sinceGate ? `<small class="training-finish-change">${sinceGate > 0 ? '+' : '−'}${Math.abs(sinceGate)} od poslední brány</small>` : '';
    footer.innerHTML = won
      ? `<div class="training-finish"><strong>V cíli · ${squad}</strong>${gateNote}<p class="training-rewards"></p><button class="btn-primary btn-sm" id="run-done">Zpět do města</button></div>`
      : `<div class="m3-result lose"><strong>Jednotka padla!</strong><button class="btn-secondary btn-sm" id="run-retry">Zkusit znovu</button></div>`;

    const rewards = footer.querySelector('.training-rewards');
    if (rewards) rewards.textContent = victorySummary || `Vlna ${opts.stage} dobyta!`;
    footer.querySelector('#run-done')?.addEventListener('click', closeModal);
    footer.querySelector('#run-retry')?.addEventListener('click', restart);
  }

  function restart(): void {
    squad = startingSquad;
    weapon = 'basic';
    weaponTimer = 0;
    shield = mode === 'defense' ? 1 : 0;
    freezeTimer = 0;
    bonusCoins = 0;
    playerX = W / 2;
    targetX = W / 2;
    distance = 0;
    gameState = expedition ? 'playing' : 'ready';
    footer.innerHTML = expeditionHelp;
    buildTrack();
    clearInput();
    fireTimer = 0;
    if (trainingModal) {
      trainingModal.classList.add('choosing-stance');
      chooseMode(mode);
      (mode === 'defense' ? btnDef : btnAtk)?.focus({ preventScroll: true });
    } else {
      updateStatusBar();
    }
  }

  function step(now: number): void {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    const t = now / 1000;
    lastTime = now;
    if (helpDialog?.open || (!expedition && gameState === 'ready')) {
      rafId = requestAnimationFrame(step);
      return;
    }

    if (formationChange && formationChange.remaining > 0) formationChange.remaining = Math.max(0, formationChange.remaining - dt);
    if (trainingContactFlash > 0) trainingContactFlash = Math.max(0, trainingContactFlash - dt);
    if (shieldFlash > 0) {
      shieldFlash = Math.max(0, shieldFlash - dt);
      if (!shieldFlash) updateStatusBar();
    }
    if (muzzleFlash > 0) muzzleFlash -= dt;
    if (shakeTimer > 0) shakeTimer -= dt;
    if (victoryPause > 0) {
      victoryPause -= dt;
      if (victoryPause <= 0) showResultButtons(true);
    }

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
      const previousWeaponSecond = Math.ceil(weaponTimer);
      const previousFreezeSecond = Math.ceil(freezeTimer);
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
      if (!expedition && (previousWeaponSecond !== Math.ceil(weaponTimer) || previousFreezeSecond !== Math.ceil(freezeTimer))) updateStatusBar();

      const baseSpeed = expedition ? (mode === 'defense' ? 82 : 102) : mode === 'defense' ? 58 : 72;
      const speed = freezeTimer > 0 ? baseSpeed * 0.45 : baseSpeed;
      const bossInArena = enemies.some((e) => e.isBoss && e.y >= bossEntryY);
      if (!bossInArena) {
        distance = Math.min(totalDistance, distance + speed * dt);
      }

      if (keys.has('a') || keys.has('arrowleft')) targetX -= 250 * dt;
      if (keys.has('d') || keys.has('arrowright')) targetX += 250 * dt;
      for (const direction of heldPointers.values()) targetX += direction * 250 * dt;
      targetX = Math.max(LANE_LEFT + 38, Math.min(LANE_RIGHT - 38, targetX));
      playerX += (targetX - playerX) * (expedition ? Math.min(1, dt * 14) : -Math.expm1(-19 * dt));

      fireTimer += dt;
      let fireRate = Math.max(0.1, 0.25 - Math.min(0.12, squad * 0.004));
      if (expedition && mode === 'defense') fireRate *= 1.6;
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
          if (expedition || g.hit || (compareGates && g.y >= gateLockY) || Math.abs(b.y - g.y) >= 18) continue;
          const span = gateSpan(g, t);
          if (b.x >= span.x && b.x <= span.x + span.width) {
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
          if (expedition && expeditionRoute !== 'right') break;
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
            if (expedition && en.isBoss && counterWindow <= 0) {
              spawnParticles(b.x, b.y, '#c9ae8b', 2, 2);
              bullets.splice(i, 1);
              break;
            }
            damageEnemy(en, expedition ? spearDamage : b.isRocket ? 3 : 1);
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
        const previousY = g.y;
        if (!bossInArena) g.y += speed * dt;
        if (gameState === 'playing' && !g.hit && previousY < gateCrossingY && g.y >= gateCrossingY) {
          // Both gates cross together. Retire the row and apply only the occupied lane.
          g.hit = true;
          const isLeft = playerX < gateDivider(g, t);
          if ((g.side === 'left' && isLeft) || (g.side === 'right' && !isLeft)) {
            if (expedition) {
              if (expeditionRoute) continue;
              expeditionRoute = g.side;
              squad += g.val;
              addFloatingMsg(playerX, H - 125, g.val ? '+2 lovci' : 'Cesta k bedně', '#f7d897');
              updateStatusBar();
              audio.playChime();
              continue;
            }
            const before = squad;
            squad = gateResult(g, before);
            if (g.op === 'add' || g.op === 'mul') audio.playChime();
            else audio.playError();
            formationChange = { before, after: squad, remaining: 1.5 };
            gatesPassed++;
            if (gatesPassed === gateRows) finalGateSquad = squad;
            showGateRecord(formatGate(g), before);
            updateStatusBar();
            if (squad === 0) {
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
          if (en.y < bossEntryY) {
            en.y += speed * dt;
          } else {
            if (expedition) {
              en.y = 135;
              en.x = W / 2;
            } else {
              const trainingBattleY = H - 170;
              if (!trainingBossInArena) {
                trainingBossInArena = true;
                addFloatingMsg(en.x, en.y + 48, 'VELITEL JDE DO BOJE', '#ffd394');
                updateStatusBar();
              }
              if (en.y < trainingBattleY) {
                en.y = Math.min(trainingBattleY, en.y + speed * 0.72 * dt);
                en.x += (playerX - en.x) * Math.min(1, dt * 0.7);
              } else {
                en.y = trainingBattleY;
                // After a dodge the commander closes the lateral gap again,
                // so the counterattack can hit and the duel cannot deadlock.
                en.x += (playerX - en.x) * Math.min(1, dt * 1.6);
                if (counterWindow > 0) {
                  counterWindow = Math.max(0, counterWindow - dt);
                  if (counterWindow === 0) updateStatusBar();
                } else if (chargeTrail <= 0) {
                  chargeClock += dt;
                  if (chargeX === null && chargeClock >= 0.9) {
                    chargeX = playerX;
                    chargeClock = 0;
                    addFloatingMsg(W / 2, H * 0.39, 'UHNI Z ČERVENÉHO PRUHU!', '#ffd394');
                    updateStatusBar();
                  } else if (chargeX !== null && chargeClock >= chargeWarning) {
                    chargeTrailX = chargeX;
                    chargeTrail = chargeTravelTime;
                    chargeX = null;
                    chargeClock = 0;
                    updateStatusBar();
                  }
                }
              }
            }
            if (expedition && gameState === 'playing') {
              if (!guardianInArena) {
                guardianInArena = true;
                crates.length = 0;
                updateStatusBar();
              }
              if (counterWindow > 0) {
                counterWindow = Math.max(0, counterWindow - dt);
                if (counterWindow === 0) updateStatusBar();
                continue;
              }
              if (chargeTrail > 0) continue;

              chargeClock += dt;
              if (chargeX === null && chargeClock >= 0.9) {
                chargeX = playerX;
                chargeClock = 0;
                updateStatusBar();
              } else if (chargeX !== null && chargeClock >= chargeWarning) {
                chargeTrailX = chargeX;
                chargeTrail = chargeTravelTime;
                chargeX = null;
                chargeClock = 0;
              }
            }
            if (!expedition) bossSpawnTimer += dt;
            if (showStandards && reinforcementX === null && bossSpawnTimer >= reinforcementInterval - warningLead) {
              reinforcementX = commanderX(t + reinforcementInterval - bossSpawnTimer);
            }
            if (!expedition && bossSpawnTimer >= reinforcementInterval) {
              const entryX = reinforcementX ?? en.x;
              bossSpawnTimer = 0;
              reinforcementX = null;
              enemies.push({
                y: reinforcementY,
                x: entryX,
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

    if (chargeTrail > 0) {
      chargeTrail = Math.max(0, chargeTrail - dt);
      if (chargeTrail === 0 && gameState === 'playing') {
        const hit = Math.abs(playerX - chargeTrailX) <= chargeWidth;
        const blocked = !expedition && hit && shield > 0;
        if (!expedition) {
          trainingContactFlash = 0.72;
          trainingContactOutcome = hit ? (blocked ? 'blocked' : 'hit') : 'dodge';
          trainingBossHasStruck = true;
          trainingBossInCover = false;
        }
        const beforeImpact = squad;
        if (hit) damageSquad(Math.min(5, 3 + expeditionDepth), playerX, H - 115, !expedition);
        if (!expedition && gameState === 'playing') {
          addFloatingMsg(
            W / 2,
            H * 0.39,
            hit ? (blocked ? 'ŠTÍT ZACHYTIL ÚDER!' : `ZTRÁTY · −${beforeImpact - squad}`) : 'ÚHYB!',
            blocked ? '#7dd3fc' : hit ? '#fca5a5' : '#86efac',
          );
        }
        if (gameState === 'playing') {
          counterWindow = 3.2 - (opts.missionName ? 0.35 * expeditionDepth : 0);
          updateStatusBar();
        }
      }
    }
    draw(now);
    rafId = requestAnimationFrame(step);
  }

  function drawTerrain(): void {
    if (trainingTrail?.complete && trainingTrail.naturalWidth) {
      paintedTrail ??= paintTrainingTrail(trainingTrail, W, H);
      ctx.drawImage(paintedTrail, 0, 0);
    } else {
      ctx.fillStyle = '#b49867';
      ctx.fillRect(0, 0, W, H);
    }

    // Small paired trail marks move past the squad and keep the lane boundary legible.
    for (let i = 0; i < 12; i++) {
      const y = 55 + (i * 43 + distance) % (H - 55);
      const { prog } = getRoadBounds(y);
      ctx.fillStyle = 'rgba(86, 57, 34, 0.32)';
      ctx.beginPath();
      ctx.ellipse(W / 2 + (i % 2 ? 3 : -3), y, 0.7 + prog * 1.3, 1 + prog * 3, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now: number): void {
    const t = now / 1000;
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }

    if (expedition) {
      if (trailImg?.complete && trailImg.naturalWidth) {
        ctx.drawImage(trailImg, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#263d40';
        ctx.fillRect(0, 0, W, H);
      }
      if (missionImg?.complete && missionImg.naturalWidth) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = missionEdge;
        ctx.fillRect(0, 0, W, 250);
        ctx.globalCompositeOperation = 'destination-over';
        const cropWidth = Math.min(missionImg.naturalWidth, missionImg.naturalHeight * W / 250);
        const cropHeight = cropWidth * 250 / W;
        ctx.drawImage(missionImg, (missionImg.naturalWidth - cropWidth) / 2, (missionImg.naturalHeight - cropHeight) / 2,
          cropWidth, cropHeight, 0, 0, W, 250);
        ctx.restore();
      }
      const drift = (distance * 0.7) % 46;
      for (let y = 55 + drift; y < H; y += 46) {
        const { prog } = getRoadBounds(y);
        ctx.fillStyle = '#c9e5e125';
        ctx.fillRect(W / 2 - 1, y, 2, 4 + prog * 7);
      }
    } else {
      drawTerrain();
    }

    if (chargeX !== null && gameState === 'playing') {
      const remaining = Math.max(0, 1 - chargeClock / chargeWarning);
      ctx.fillStyle = '#9b292c99';
      ctx.fillRect(chargeX - chargeWidth, 191, chargeWidth * 2, H - 204);
      ctx.strokeStyle = '#ffcb8a';
      ctx.lineWidth = 2;
      ctx.strokeRect(chargeX - chargeWidth, 191, chargeWidth * 2, H - 204);
      ctx.fillStyle = '#ffd394';
      ctx.fillRect(chargeX - chargeWidth, H - 23, chargeWidth * 2 * remaining, 6);
      for (const y of [265, 348, 431]) {
        ctx.beginPath();
        ctx.moveTo(chargeX - 13, y);
        ctx.lineTo(chargeX, y + 9);
        ctx.lineTo(chargeX + 13, y);
        ctx.stroke();
      }
    }
    if (chargeTrail > 0) {
      ctx.save();
      ctx.globalAlpha = chargeTrail / chargeTravelTime;
      ctx.fillStyle = '#ffd394';
      for (const offset of [-15, 0, 15]) {
        ctx.fillRect(chargeTrailX + offset, 203, 5, H - 234);
      }
      ctx.restore();
    }

    // Only the next decision has projected totals, so two rows cannot be confused.
    const foregroundBanners: Array<() => void> = [];
    const nextGateY = compareGates ? gates.find(g => !g.hit)?.y : undefined;
    for (const g of gates) {
      if (g.hit || (expedition && expeditionRoute) || g.y < 46 || g.y > H + 40) continue;
      const { x: gx, width: gw, depth: prog, divider } = gateSpan(g, t);
      if (expedition) {
        const left = g.side === 'left';
        ctx.fillStyle = '#4d3021';
        ctx.fillRect(gx + 2, g.y - 20, 7, 37);
        ctx.fillRect(gx + gw - 9, g.y - 20, 7, 37);
        ctx.fillStyle = left ? '#183b3e' : '#392e43';
        ctx.strokeStyle = left ? '#9cdecf' : '#e5c4db';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(gx, g.y - 22, gw, 36, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff1cb';
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(left ? '+2 lovci' : 'Bedna a šelma', gx + gw / 2, g.y - 4, gw - 10);
        continue;
      }

      const approaching = g.y > H - 235 && (playerX < divider) === (g.side === 'left');
      const projected = g.y === nextGateY ? gateResult(g, squad) : undefined;
      drawTrainingGate(ctx, gx, g.y, gw, prog, formatGate(g), g.op === 'add' || g.op === 'mul', approaching, foregroundBanners, projected, compareGates && g.y >= gateLockY);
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
      if (pk.kind === 'gold' && coinImg.complete && coinImg.naturalWidth) {
        ctx.drawImage(coinImg, pk.x - 16, pk.y + bob - 16, 32, 32);
      } else {
        ctx.fillText(REWARD_ICONS[pk.kind], pk.x, pk.y + bob + 1);
      }
      ctx.restore();
    }

    // At melee range the commander steps in front of the back ranks.
    let meleeCommander: EnemyWave | undefined;
    for (const en of enemies) {
      if (en.y < 36 || en.y > H + 50) continue;
      if (!expedition && en.isBoss && en.y >= H - 245) meleeCommander = en;
      else drawEnemy(en);
    }

    function bossPose(en: EnemyWave) {
      const progress = 1 - chargeTrail / chargeTravelTime;
      let lunge = 0;
      let step = 0;
      if (expedition) {
        if (chargeTrail > 0) lunge = Math.sin(Math.PI * progress);
      } else if (chargeTrail > 0) {
        lunge = 1 - (1 - progress) ** 2;
        step = Math.sin(progress * Math.PI * 6) * 3 * (1 - progress * .45);
      } else {
        // Hold at the point of impact, then step back as the front rank counters.
        lunge = Math.min(1, trainingContactFlash / .42);
      }
      return { x: en.x + (chargeTrailX - en.x) * lunge, y: en.y + (H - 117 - en.y) * lunge + step };
    }

    function drawEnemy(en: EnemyWave): void {
      const sprite = en.isBoss ? bossImg : en.trailBeast ? beastImg : enemyImg;
      const drawW = expedition ? (en.isBoss ? 134 : 80) : en.isBoss ? 86 : 52;
      const { x: spriteX, y: spriteY } = en.isBoss ? bossPose(en) : en;
      if (expedition && !en.isBoss && gameState === 'playing' && en.y > H - 170) {
        ctx.fillStyle = '#bb483b58';
        ctx.strokeStyle = '#8e392a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(en.x, en.y + 21, 38, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(spriteX, spriteY + (en.isBoss ? 32 : 18), drawW * 0.4, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const maxHeight = en.isBoss ? 108 : 68;
      const drawH = sprite.naturalWidth ? Math.min(maxHeight, sprite.naturalHeight / sprite.naturalWidth * drawW) : maxHeight;
      if (sprite.complete && sprite.naturalWidth > 0) {
        const spriteW = drawH * sprite.width / sprite.height;
        if (expedition && en.isBoss && counterWindow > 0) {
          ctx.fillStyle = '#ffc76974';
          ctx.beginPath();
          ctx.ellipse(en.x, en.y + 22, 53, 17, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        const lit = en.flashUntil > now;
        if (lit && en.isBoss && !expedition && !litTrainingBoss) {
          const stamp = document.createElement('canvas');
          stamp.width = Math.ceil(spriteW * 2);
          stamp.height = Math.ceil(drawH * 2);
          const brush = stamp.getContext('2d');
          if (brush) {
            brush.filter = 'brightness(2)';
            brush.drawImage(sprite, 0, 0, stamp.width, stamp.height);
            litTrainingBoss = stamp;
          }
        }
        const litStamp = lit && en.isBoss && !expedition ? litTrainingBoss : null;
        if (lit && !litStamp) ctx.filter = 'brightness(2)';
        ctx.drawImage(litStamp || sprite, spriteX - spriteW / 2, spriteY - drawH + (en.isBoss ? 29 : 14), spriteW, drawH);
        ctx.restore();
      }

      const markedCommander = showStandards && en.isBoss;
      const hpWidth = markedCommander ? 182 : en.isBoss ? 110 : 40;
      const hpX = !expedition && en.isBoss
        ? Math.max(hpWidth / 2 + 8, Math.min(W - hpWidth / 2 - 8, spriteX))
        : en.x;
      const hpY = expedition ? en.y + (en.isBoss ? 30 : 15) : Math.max(26, spriteY - drawH + (en.isBoss ? 29 : 14) - 30);
      const hpText = en.isBoss ? `${Math.max(0, en.hp)} / ${en.maxHp}` : `${Math.max(0, en.hp)}`;
      if (markedCommander) {
        drawWarStandard(ctx, hpX, hpY, hpWidth + 10, 28);
      } else {
        ctx.fillStyle = '#101725ef';
        ctx.beginPath();
        ctx.roundRect(hpX - hpWidth / 2 - 5, hpY, hpWidth + 10, 28, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${en.isBoss ? 18 : 15}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(markedCommander ? `${trainingBossInCover && !trainingBossHasStruck ? 'V krytu' : 'Velitel'} · ${hpText}` : hpText, hpX, hpY + 10);
      ctx.fillStyle = '#39415a';
      ctx.fillRect(hpX - hpWidth / 2, hpY + 21, hpWidth, 4);
      ctx.fillStyle = counterWindow > 0 && en.isBoss ? '#b7eee0' : '#f1a697';
      ctx.fillRect(hpX - hpWidth / 2, hpY + 21, hpWidth * Math.max(0, en.hp / en.maxHp), 4);
    }

    if (gameState === 'playing' && reinforcementX !== null && enemies.some(en => en.isBoss && en.hp > 0)) {
      const remaining = (reinforcementInterval - bossSpawnTimer) / warningLead;
      ctx.save();
      ctx.strokeStyle = '#f9dda7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(reinforcementX, reinforcementY + 17, 18 + 20 * remaining, 6 + 4 * remaining, 0, 0, 2 * Math.PI);
      ctx.stroke();
      drawWarStandard(ctx, reinforcementX, reinforcementY + 22, 94, 24);
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff1cf';
      ctx.fillText('Posily', reinforcementX, reinforcementY + 35);
      ctx.restore();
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
      } else if (expedition || weapon === 'basic') {
        ctx.fillStyle = '#533922';
        ctx.fillRect(b.x - 1, b.y, 2, 15);
        ctx.fillStyle = '#fff0bd';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 5);
        ctx.lineTo(b.x - 3.5, b.y + 3);
        ctx.lineTo(b.x + 3.5, b.y + 3);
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
    if (shield > 0 && (!expedition || mode === 'defense')) {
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
    if (!expedition) {
      const counterElapsed = 3.2 - counterWindow;
      const target = meleeCommander && counterWindow > 0 && counterElapsed <= 1.65 ? bossPose(meleeCommander) : null;
      const counterattack = target && meleeCommander
        ? {
            targetX: target.x,
            targetY: target.y,
            progress: counterElapsed / 1.65,
            hit: meleeCommander.flashUntil > now,
          }
        : null;
      // Put the commander behind the spear tips during the brief rush. On a
      // 390 px screen this keeps both individual attackers readable instead
      // of burying them beneath the boss sprite in the crowded formation.
      if (meleeCommander && counterattack) drawEnemy(meleeCommander);
      drawTrainingSquad(
        ctx, soldierImg, playerX, H, squad, t, mode === 'defense', formationChange,
        shieldFlash, !!meleeCommander, counterattack,
      );
      if (meleeCommander && !counterattack) drawEnemy(meleeCommander);
      if (trainingContactFlash > 0 && trainingContactOutcome) {
        const progress = 1 - trainingContactFlash / 0.72;
        const color = trainingContactOutcome === 'hit' ? '#ffb08d'
          : trainingContactOutcome === 'blocked' ? '#8be8ff' : '#9df2b3';
        const impactX = chargeTrailX;
        const impactY = H - 91;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = color;
        ctx.lineWidth = 7 - progress * 4;
        ctx.beginPath();
        ctx.ellipse(impactX, impactY, 22 + progress * 62, 8 + progress * 21, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(impactX + side * (8 + progress * 8), impactY - 58 + progress * 12);
          ctx.lineTo(impactX + side * (33 + progress * 34), impactY - 15 + progress * 7);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    const drawCount = expedition ? Math.min(9, squad) : 0;
    for (let i = 0; i < drawCount; i++) {
      const columns = 3;
      const row = Math.floor(i / columns);
      const rowSize = Math.min(columns, drawCount - row * columns);
      const col = (i % columns) - (rowSize - 1) / 2;
      const sx = playerX + col * 39;
      const sy = H - 82 + row * 25 + Math.sin(t * 14 + i) * 1.5;
      if (soldierImg.complete && soldierImg.naturalWidth > 0) {
        const sh = col === 0 && row === 0 ? 78 : 65;
        const sw = (soldierImg.width / soldierImg.height) * sh;
        ctx.fillStyle = '#25190e55';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 8, 15, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(soldierImg, sx - sw / 2, sy + 8 - sh, sw, sh);
      }
    }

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
    const pct = expedition && gameState === 'won' ? 1 : Math.min(1, distance / totalDistance);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(46, 12, W - 92, 9);
    ctx.fillStyle = expedition ? '#f0ce84' : '#4ade80';
    ctx.fillRect(46, 12, (W - 92) * pct, 9);

    // Floating event messages
    for (const m of floatMsgs) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, m.life / m.maxLife);
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(m.text, m.x, m.y);
      ctx.fillStyle = m.color;
      ctx.fillText(m.text, m.x, m.y);
      ctx.restore();
    }

    // A chest, a spear or a floating message must not cover the current choice.
    for (const paintBanner of foregroundBanners) paintBanner();
    ctx.restore();
  }

  buildTrack();
  updateStatusBar();
  rafId = requestAnimationFrame(step);
  return cleanup;
}
