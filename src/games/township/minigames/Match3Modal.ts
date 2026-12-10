import { audio } from '../../../shared/audio';

const ART = './minigames/';
const MOTION = { match: 430, power: 760, break: 560, gap: 175, drop: 650, mix: 690 };
const coinIcon = `<img src="${ART}coin.webp" class="minigame-coin" alt="mincí">`;
const TILE_VISUALS = [
  { id: 'amber', name: 'Jantar' },
  { id: 'ruby', name: 'Rubín' },
  { id: 'emerald', name: 'Zelený kámen' },
  { id: 'sapphire', name: 'Modrý kámen' },
  { id: 'sun', name: 'Karneol' },
  { id: 'amethyst', name: 'Ametyst' },
].map(tile => ({
  ...tile,
  icon: `<img class="m3-piece" src="${ART}${tile.id}.webp" alt="" draggable="false">`,
}));

type SpecialKind = 'none' | 'rocket_h' | 'rocket_v' | 'bomb' | 'helicopter' | 'rainbow';
type StartBooster = 'rocket_h' | 'bomb' | 'helicopter' | 'rainbow';
type TargetTool = 'hammer' | 'row' | 'col';
type BoardPosition = { r: number; c: number };
const LOCK_ICON = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <path d="M9 15V10a7 7 0 0 1 14 0v5" fill="none" stroke="#382418" stroke-width="5.5"/>
  <path d="M9 15V10a7 7 0 0 1 14 0v5" fill="none" stroke="#f8d99a" stroke-width="3"/>
  <path d="M6 14H26L28 17V26L25 29H7L4 26V17Z" fill="#c58a42" stroke="#382418" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M7 16h18l1 2H6z" fill="#ffe2a6"/>
  <path d="M6 25h20l-2 2H8z" fill="#895027"/>
  <path d="M18 21a2 2 0 1 0-3.1 1.7L14 25h4l-.9-2.3A2 2 0 0 0 18 21Z" fill="#382418"/>
</svg>`;

function isMovable(cell: Cell | null | undefined): cell is Cell {
  return Boolean(cell && !cell.blocked && cell.kind >= 0 && !cell.chained);
}

const TOOL_LABELS = {
  hammer: 'Kladivo',
  row: 'Řádek',
  col: 'Sloupec',
  shuffle: 'Míchat',
};
const TOOL_PROMPTS: Record<TargetTool, string> = {
  hammer: 'Vyber jedno pole.',
  row: 'Vyber pole v řádku, který chceš vyčistit.',
  col: 'Vyber pole ve sloupci, který chceš vyčistit.',
};

function inToolTarget(tool: TargetTool, origin: BoardPosition, cell: BoardPosition): boolean {
  return (tool === 'col' || origin.r === cell.r) && (tool === 'row' || origin.c === cell.c);
}

const ANCIENT_HELPERS = {
  rocket_h: ['Oštěp', 'Vyčistí řádek.'],
  rocket_v: ['Oštěp', 'Vyčistí sloupec.'],
  helicopter: ['Lovec', 'Zasáhne sousední kameny a jeden vzdálený cíl.'],
  bomb: ['Hliněná nádoba', 'Vyčistí okolí 5 × 5.'],
  rainbow: ['Sluneční amulet', 'Vyčistí nejčastější barvu. Při sérii výher může vyčistit dvě.'],
};
const MODERN_HELPERS = {
  ...ANCIENT_HELPERS,
  rocket_h: ['Vodorovná střela', 'Vyčistí řádek.'],
  rocket_v: ['Svislá střela', 'Vyčistí sloupec.'],
  helicopter: ['Dron', ANCIENT_HELPERS.helicopter[1]],
  bomb: ['Dynamit', ANCIENT_HELPERS.bomb[1]],
  rainbow: ['Discokoule', ANCIENT_HELPERS.rainbow[1]],
};
const TOOL_DETAILS = {
  hammer: 'Rozbije obsah jednoho vybraného pole.',
  row: 'Vyčistí celý vybraný řádek.',
  col: 'Vyčistí celý vybraný sloupec.',
  shuffle: 'Přeskupí kameny, aniž utratíš tah.',
};
const TOOL_IMAGES = {
  prehistoric: { hammer: 'club', row: 'spear', col: 'spear', shuffle: 'shaman' },
  historic: { hammer: 'hammer', row: 'spear', col: 'spear', shuffle: 'shaman' },
  modern: { hammer: 'hammer', row: 'arrow', col: 'arrow', shuffle: null },
};

function artImage(asset: string, cssClass: string): string {
  return `<img class="${cssClass}" src="${ART}${asset}.webp" alt="" draggable="false">`;
}

function goalCounter(icon: string, label: string, remaining: number): string {
  return `<div class="m3-goal-row" title="${label}">
    ${icon}<strong aria-label="${label}, zbývá ${remaining}">${remaining === 0 ? '✓' : remaining}</strong>
  </div>`;
}

const BOOSTER_PRICES: Record<StartBooster, number> = {
  helicopter: 40,
  rocket_h: 40,
  bomb: 60,
  rainbow: 100,
};

function rollRandomFreeBooster(): StartBooster {
  const r = Math.random();
  if (r < 0.3) return 'helicopter';
  if (r < 0.6) return 'rocket_h';
  if (r < 0.85) return 'bomb';
  return 'rainbow';
}

interface Cell {
  kind: number; // -1 = crate, -2 = blocked void, -3 = adjacent-color orb
  special: SpecialKind;
  blocked?: boolean;
  crateHp?: number;
  ice?: number;
  chained?: boolean;
  orbColor?: number;
}

export interface Match3Options {
  expedition?: boolean;
  onContinue?: () => void;
  level: number;
  streak: number;
  eraIndex?: number;
  coins?: number;
  onSpendCoins?: (amount: number) => boolean;
  tcash: number;
  onSpendTcash: (amount: number) => boolean;
  onWin: (pointsEarned: number) => void;
  onClose: () => void;
}

export function openMatch3Modal(container: HTMLElement, opts: Match3Options): () => void {
  const expedition = opts.expedition;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const era = (opts.eraIndex ?? 0) === 0 ? 'prehistoric' : (opts.eraIndex ?? 0) < 8 ? 'historic' : 'modern';
  const helpers = era === 'modern' ? MODERN_HELPERS : ANCIENT_HELPERS;
  const toolLabels = era === 'modern' ? TOOL_LABELS : {
    hammer: era === 'prehistoric' ? 'Kyj' : 'Kladivo',
    row: 'Oštěp · řádek',
    col: 'Oštěp · sloupec',
    shuffle: 'Šaman',
  };
  const helperAssets = era === 'modern'
    ? { rocket_h: 'arrow', rocket_v: 'arrow', helicopter: 'drone', bomb: 'clay-vessel', rainbow: 'sun' }
    : { rocket_h: 'spear', rocket_v: 'spear', helicopter: 'hunter', bomb: 'clay-vessel', rainbow: 'sun' };

  function stoneGlyph(kind: Exclude<SpecialKind, 'none'> | 'orb'): string {
    if (era === 'modern' && (kind === 'bomb' || kind === 'rainbow')) {
      return `<span class="m3-piece expedition-glyph ${kind}" aria-hidden="true"></span>`;
    }
    return artImage(kind === 'orb' ? 'orb' : helperAssets[kind], `m3-piece m3-piece-${kind}`);
  }

  function toolIcon(tool: keyof typeof TOOL_LABELS): string {
    const asset = TOOL_IMAGES[era][tool];
    return asset
      ? artImage(asset, `m3-tool-icon m3-tool-${tool} ${tool === 'col' ? 'm3-vertical' : ''}`)
      : '<span class="m3-tool-icon m3-tool-shuffle" aria-hidden="true">⤨</span>';
  }

  function rulesTiles(board: string, icon = ''): string {
    const stones = { r: TILE_VISUALS[1].icon, b: TILE_VISUALS[2].icon };
    return `<div class="m3-rules-diagram" aria-hidden="true">${icon}<div class="m3-mini-board">${[...board].map(mark => {
      const art = mark === 'b' ? stones.b : mark === '·' || mark === '*' ? '' : stones.r;
      return `<span class="${mark === 'i' ? 'm3-mini-ice' : mark === '*' ? 'm3-mini-hit' : ''}">${art}${mark === 'l' ? `<span class="m3-padlock">${LOCK_ICON}</span>` : ''}</span>`;
    }).join('')}</div></div>`;
  }

  const rulesButton = '<button class="m3-rules-button m3-help-trigger" id="m3-rules-open" type="button" aria-label="Nápověda ke Kostičkám" aria-haspopup="dialog">?</button>';
  let rulesDialog: HTMLDialogElement | undefined;
  function bindRules(): void {
    const trigger = container.querySelector<HTMLButtonElement>('#m3-rules-open');
    trigger?.addEventListener('click', () => {
      if (rulesDialog) return;
      const dialog = document.createElement('dialog');
      rulesDialog = dialog;
      dialog.className = 'm3-rules';
      dialog.setAttribute('aria-labelledby', 'm3-rules-title');
      dialog.innerHTML = `
        <header><h4 id="m3-rules-title">Jak hrát Kostičky</h4><span>Hra pozastavena</span></header>
        <div class="m3-rules-content" tabindex="0" role="region" aria-label="Pravidla a obrázky">
        <div class="m3-rules-examples">
          <div class="m3-rules-example">
            ${rulesTiles('rir')}
            <p><strong>Spoj tři stejné.</strong> Led praskne, když kámen spáruješ podle barvy.</p>
          </div>
          <div class="m3-rules-example">
            ${rulesTiles('rlr')}
            <p><strong>Zámek drží kámen na místě.</strong> Přisuň k němu stejnou barvu nebo ho zasáhni nástrojem.</p>
          </div>
        </div>
        <p>Prohoď sousední kameny a spoj nejméně tři stejné v řadě nebo čtyři do čtverce. Počítadla u desky ukazují, co zbývá sesbírat.</p>
        ${crateTarget || orbTarget || carpetTarget ? '<h5>Další cíle na desce</h5>' : ''}
        <dl>
          ${crateTarget > 0 ? `<div><dt>${artImage('chest', 'm3-piece')} Bedna</dt><dd>Rozbij ji nástrojem nebo shodou hned vedle ní. Číslo ukazuje počet zbývajících zásahů.</dd></div>` : ''}
          ${orbTarget > 0 ? `<div><dt>${stoneGlyph('orb')} Koule</dt><dd>Uvolní se shodou stejné barvy hned vedle ní.</dd></div>` : ''}
          ${carpetTarget > 0 ? '<div><dt><span class="m3-legend-mark green">◆</span> Zeleň</dt><dd>Shoda na zeleném poli rozšíří zeleň na ostatní pole téže shody.</dd></div>' : ''}
        </dl>
        <h5>Nástroje podél desky</h5>
        <div class="m3-rules-examples">${(Object.keys(toolLabels) as Array<keyof typeof toolLabels>).map(tool =>
          `<div class="m3-rules-example">
            ${rulesTiles({ hammer: 'rbrb*brbr', row: 'rbr***rbr', col: 'r*rb*br*r', shuffle: 'brrbrbrrb' }[tool], toolIcon(tool))}
            <p><strong>${toolLabels[tool]}.</strong> ${TOOL_DETAILS[tool]}</p>
          </div>`
        ).join('')}</div>
        <p>Nejdřív vyber nástroj a potom cíl na desce. Na dotykové obrazovce první klepnutí ukáže zásah, druhé ho potvrdí. Míchání se provede hned.</p>
        <h5>Pomocníci na kamenech</h5>
        <p>Vznikají při větších shodách. Malý kámen v rohu ukazuje jejich barvu. Pomocníka spustíš druhým výběrem téhož pole nebo prohozením dvou pomocníků. Při obyčejné shodě se počítá jako barevný kámen.</p>
        <dl>${(Object.keys(helpers) as Array<Exclude<SpecialKind, 'none'>>).map(kind =>
          `<div><dt>${stoneGlyph(kind)} ${helpers[kind][0]}</dt><dd>${helpers[kind][1]}</dd></div>`
        ).join('')}</dl>
        </div>
        <form method="dialog"><button class="m3-rules-resume" autofocus>Zpět ke hře</button></form>
      `;
      container.append(dialog);
      const animations = container.querySelector('.m3-modal')?.getAnimations({ subtree: true })
        .filter(animation => animation.playState === 'running') ?? [];
      for (const animation of animations) {
        const time = animation.currentTime;
        animation.pause();
        if (time !== null) animation.currentTime = time;
      }
      activePause?.suspend();
      if (hintTimer !== null) {
        window.clearTimeout(hintTimer);
        hintTimer = null;
      }
      dialog.addEventListener('close', () => {
        dialog.remove();
        rulesDialog = undefined;
        if (disposed) return;
        for (const animation of animations) animation.play();
        activePause?.resume();
        if (!hintKeys.size) resetHintTimer();
        trigger.focus({ preventScroll: true });
      }, { once: true });
      dialog.showModal();
    });
  }

  let activePause: { suspend: () => void; resume: () => void; finish: () => void } | undefined;
  const pause = (ms: number) => new Promise<void>(resolve => {
    let remaining = ms;
    let started: number;
    let timer: number;
    const finish = () => {
      window.clearTimeout(timer);
      activePause = undefined;
      resolve();
    };
    const resume = () => {
      started = performance.now();
      timer = window.setTimeout(finish, remaining);
    };
    activePause = {
      finish,
      resume,
      suspend: () => {
        window.clearTimeout(timer);
        remaining = Math.max(0, remaining - (performance.now() - started));
      },
    };
    resume();
  });
  let disposed = false;
  let refillSeed = 1711;
  let keyboardCell: { r: number; c: number } | null = null;
  let currentLevel = opts.level;
  let SIZE = currentLevel <= 1 ? 7 : 8;
  let numColors = currentLevel <= 3 ? 4 : 5;
  const maxMoves = expedition ? 12 : Math.max(18, 26 - Math.floor(currentLevel / 3));
  let goalTypeA = currentLevel % numColors;
  let goalTypeB = (currentLevel + 2) % numColors;
  const goalNeedA = expedition ? 4 : 12 + opts.level * 4;
  const goalNeedB = expedition ? 3 : 10 + opts.level * 3;
  const crateTarget = opts.level >= 2 ? Math.min(8, 2 + opts.level) : 0;

  let phase: 'launch' | 'playing' | 'won' | 'lost' = 'launch';
  let playerCoins = opts.coins ?? 0;
  const selectedPaidBoosters = new Set<StartBooster>();
  let movesLeft = maxMoves;
  let movesUsed = 0;
  let collectedA = 0;
  let collectedB = 0;
  let cratesBroken = 0;
  let orbTarget = 0;
  let orbsCollected = 0;
  let lastEarnedPoints = 0;
  let iceTarget = 0;
  let iceBroken = 0;
  let chainTarget = 0;
  let chainsBroken = 0;
  let carpetTarget = 0;
  let carpetCovered = 0;
  let comboCount = 0;
  let selected: { r: number; c: number } | null = null;
  let busy = false;
  let dragStart: { r: number; c: number; x: number; y: number; pointerId: number; cellSize: number } | null = null;

  let activeTool: TargetTool | null = null;
  let touchTarget: BoardPosition | null = null;
  let toolImpact: (BoardPosition & { tool: TargetTool }) | null = null;
  let shuffling = false;
  let boosters = { hammer: 2, row: 1, col: 1, shuffle: 1 };

  let clearHits = new Map<string, number>();
  let destroying = false;
  const dropRows = new Map<string, number>();
  let spawnKeys = new Set<string>();
  let hintKeys = new Set<string>();
  let hintTimer: number | null = null;
  let reshuffleBanner = '';
  let infoBanner = '';
  let infoTimer: number | null = null;
  let vfxHtml = '';

  const grid: (Cell | null)[][] = [];
  let carpetGrid: boolean[][] = [];

  function showInfoBanner(text: string, ms = 2200): void {
    infoBanner = text;
    if (infoTimer !== null) window.clearTimeout(infoTimer);
    infoTimer = window.setTimeout(() => {
      infoBanner = '';
      container.querySelector('.m3-info-banner')?.remove();
    }, ms);
  }

  function isBlockedCell(r: number, c: number): boolean {
    if (currentLevel <= 4) return false;
    if (currentLevel % 2 === 1) {
      return (r === 0 || r === SIZE - 1) && (c === 0 || c === SIZE - 1);
    }
    return false;
  }

  function randomTile(): Cell {
    if (expedition) {
      refillSeed = (refillSeed * 16807) % 2147483647;
      return { kind: refillSeed % numColors, special: 'none' };
    }
    return { kind: Math.floor(Math.random() * numColors), special: 'none' };
  }

  function computeEfficiencyPoints(used: number, par: number): number {
    if (used <= Math.ceil(par * 0.25)) return 4;
    if (used <= Math.ceil(par * 0.5)) return 3;
    if (used <= Math.ceil(par * 0.75)) return 2;
    if (used <= par) return 1;
    return 0.25;
  }

  function initBoard(boostersToPlace: StartBooster[] = [rollRandomFreeBooster()]): void {
    SIZE = expedition ? 6 : currentLevel <= 1 ? 7 : 8;
    numColors = currentLevel <= 3 ? 4 : 5;
    goalTypeA = expedition ? 0 : currentLevel % numColors;
    goalTypeB = expedition ? 1 : (currentLevel + 2) % numColors;
    movesLeft = maxMoves;
    movesUsed = 0;
    collectedA = 0;
    collectedB = 0;
    cratesBroken = 0;
    orbsCollected = 0;
    lastEarnedPoints = 0;
    iceBroken = 0;
    chainsBroken = 0;
    carpetCovered = 0;
    comboCount = 0;
    selected = null;
    busy = false;
    activeTool = null;
    touchTarget = null;
    toolImpact = null;
    shuffling = false;
    boosters = { hammer: 2, row: 1, col: 1, shuffle: 1 };

    grid.length = 0;
    carpetGrid = [];
    for (let r = 0; r < SIZE; r++) {
      grid.push(Array.from({ length: SIZE }, () => null));
      carpetGrid.push(Array.from({ length: SIZE }, () => false));
    }

    if (expedition) {
      refillSeed = 1711;
      orbTarget = 1;
      chainTarget = 1;
      const stoneBoard = [
        [2, 1, 2, 3, 0, 1],
        [0, 0, 2, 0, 2, 3],
        [0, 1, 0, 3, 0, 1],
        [2, 3, 0, 1, 2, 3],
        [1, 3, 1, -3, 0, 1],
        [2, 1, 0, 1, 2, 3],
      ];
      for (const [r, row] of stoneBoard.entries()) {
        grid[r] = row.map((kind, c) => kind === -3
          ? { kind, special: 'none', orbColor: 1 }
          : { kind, special: 'none', chained: r === 1 && c === 1 });
      }
      return;
    }

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (isBlockedCell(r, c)) {
          grid[r][c] = { kind: -2, special: 'none', blocked: true };
          continue;
        }
        let cell = randomTile();
        while (
          (c >= 2 &&
            !grid[r][c - 1]?.blocked &&
            !grid[r][c - 2]?.blocked &&
            grid[r][c - 1]?.kind === cell.kind &&
            grid[r][c - 2]?.kind === cell.kind) ||
          (r >= 2 &&
            !grid[r - 1][c]?.blocked &&
            !grid[r - 2][c]?.blocked &&
            grid[r - 1][c]?.kind === cell.kind &&
            grid[r - 2][c]?.kind === cell.kind)
        ) {
          cell = randomTile();
        }
        grid[r][c] = cell;
      }
    }

    // Place crates (and diagonal crates on pattern 3)
    const pattern = currentLevel % 4;
    let placed = 0;
    if (pattern === 3 && crateTarget > 0) {
      for (let i = 1; i < SIZE - 1 && placed < crateTarget; i++) {
        const rr = i;
        const cc = i;
        if (!grid[rr][cc]?.blocked) {
          grid[rr][cc] = { kind: -1, special: 'none' };
          placed++;
        }
      }
    }
    let guard = 0;
    while (placed < crateTarget && guard < 120) {
      guard++;
      const rr = 1 + Math.floor(Math.random() * (SIZE - 2));
      const cc = 1 + Math.floor(Math.random() * (SIZE - 2));
      const cur = grid[rr][cc];
      if (cur && !cur.blocked && cur.kind !== -1) {
        grid[rr][cc] = { kind: -1, special: 'none', crateHp: currentLevel >= 5 ? 2 : 1 };
        placed++;
      }
    }

    // Progressive mechanics: Ice (lvl 3+), Chains (lvl 4+), Golden Meadow Carpet (lvl 5+)
    iceTarget = 0;
    if (currentLevel >= 3) {
      const wantIce = Math.min(6, 2 + currentLevel);
      let g = 0;
      while (iceTarget < wantIce && g < 120) {
        g++;
        const rr = Math.floor(Math.random() * SIZE);
        const cc = Math.floor(Math.random() * SIZE);
        const cur = grid[rr][cc];
        if (cur && !cur.blocked && cur.kind >= 0 && !cur.ice) {
          cur.ice = 1;
          iceTarget++;
        }
      }
    }

    chainTarget = 0;
    if (currentLevel >= 4) {
      const wantChains = Math.min(5, 1 + Math.floor(currentLevel / 2));
      let g = 0;
      while (chainTarget < wantChains && g < 120) {
        g++;
        const rr = 1 + Math.floor(Math.random() * (SIZE - 2));
        const cc = 1 + Math.floor(Math.random() * (SIZE - 2));
        const cur = grid[rr][cc];
        if (cur && !cur.blocked && cur.kind >= 0 && !cur.ice && !cur.chained) {
          cur.chained = true;
          chainTarget++;
        }
      }
    }

    carpetTarget = 0;
    if (currentLevel >= 5) {
      let activeCells = 0;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (!grid[r][c]?.blocked) activeCells++;
        }
      }
      for (let c = 0; c < SIZE && carpetCovered < 2; c++) {
        if (!grid[SIZE - 1][c]?.blocked) {
          carpetGrid[SIZE - 1][c] = true;
          carpetCovered++;
        }
      }
      carpetTarget = Math.max(8, Math.floor(activeCells * 0.45));
    }

    // Colored Orbs: pop by matching adjacent gems of the same color (or special hit)
    orbTarget = Math.min(5, 2 + Math.floor(currentLevel / 2));
    let orbsPlaced = 0;
    let og = 0;
    while (orbsPlaced < orbTarget && og < 120) {
      og++;
      const rr = Math.floor(Math.random() * SIZE);
      const cc = Math.floor(Math.random() * SIZE);
      const cur = grid[rr][cc];
      if (cur && !cur.blocked && cur.kind >= 0 && !cur.ice && !cur.chained) {
        grid[rr][cc] = {
          kind: -3,
          special: 'none',
          orbColor: Math.floor(Math.random() * numColors),
        };
        orbsPlaced++;
      }
    }
    orbTarget = orbsPlaced;

    // Place free random bonus + any coin-purchased boosters on distinct active gems
    const candidates: Array<{ r: number; c: number }> = [];
    for (let r = 1; r < SIZE - 1; r++) {
      for (let c = 1; c < SIZE - 1; c++) {
        const cur = grid[r][c];
        if (cur && !cur.blocked && cur.kind >= 0) {
          candidates.push({ r, c });
        }
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    boostersToPlace.forEach((sp, idx) => {
      const pick = candidates[idx];
      if (pick && grid[pick.r][pick.c]) {
        grid[pick.r][pick.c]!.special = sp;
      }
    });
    const freePick = boostersToPlace[0];
    if (freePick) {
      const label = helpers[freePick][0];
      showInfoBanner(`🎲 Náhodný startovní bonus: ${label}!`);
    }
    ensurePlayableBoard(false);
  }

  function findValidMoves(): Array<{ r1: number; c1: number; r2: number; c2: number }> {
    const valid: Array<{ r1: number; c1: number; r2: number; c2: number }> = [];
    const checkPair = (r1: number, c1: number, r2: number, c2: number): void => {
      const a = grid[r1]?.[c1];
      const b = grid[r2]?.[c2];
      if (!isMovable(a) || !isMovable(b)) return;
      if (a.special !== 'none' && b.special !== 'none') {
        valid.push({ r1, c1, r2, c2 });
        return;
      }
      if (a.kind === b.kind) return;
      grid[r1][c1] = b;
      grid[r2][c2] = a;
      const hasMatch = findMatches().cells.size > 0;
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      if (hasMatch) valid.push({ r1, c1, r2, c2 });
    };

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (c + 1 < SIZE) checkPair(r, c, r, c + 1);
        if (r + 1 < SIZE) checkPair(r, c, r + 1, c);
      }
    }
    return valid;
  }

  function hasStandaloneSpecial(): boolean {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = grid[r]?.[c];
        if (cell && !cell.blocked && !cell.chained && cell.kind >= 0 && cell.special !== 'none') return true;
      }
    }
    return false;
  }

  function autoReshuffleBoard(showNotice = true): boolean {
    const positions: Array<{ r: number; c: number }> = [];
    const gems: Cell[] = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cur = grid[r]?.[c];
        if (cur && !cur.blocked && !cur.chained && cur.kind >= 0 && cur.special === 'none') {
          positions.push({ r, c });
          gems.push(cur);
        }
      }
    }
    if (positions.length < 4) return false;

    let ok = false;
    for (let attempt = 0; attempt < 25; attempt++) {
      for (let i = gems.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [gems[i], gems[j]] = [gems[j], gems[i]];
      }
      positions.forEach((pos, idx) => {
        grid[pos.r][pos.c] = gems[idx];
      });
      if (findMatches().cells.size === 0 && findValidMoves().length > 0) {
        ok = true;
        break;
      }
    }

    // Deterministic fallback: force a 1-swap match if random shuffles had none
    if (!ok) {
      for (let r = 0; r < SIZE - 1 && !ok; r++) {
        for (let c = 0; c < SIZE - 2 && !ok; c++) {
          const p0 = grid[r]?.[c];
          const p1 = grid[r]?.[c + 1];
          const p2 = grid[r + 1]?.[c + 2];
          const pSwap = grid[r]?.[c + 2];
          if (
            p0 &&
            p1 &&
            p2 &&
            pSwap &&
            !p0.blocked &&
            !p1.blocked &&
            !p2.blocked &&
            !pSwap.blocked &&
            !p0.chained &&
            !p1.chained &&
            !p2.chained &&
            !pSwap.chained &&
            p0.kind >= 0 &&
            p1.kind >= 0 &&
            p2.kind >= 0 &&
            pSwap.kind >= 0
          ) {
            const k = p0.kind;
            p1.kind = k;
            p2.kind = k;
            if (pSwap.kind === k) pSwap.kind = (k + 1) % numColors;
            ok = findValidMoves().length > 0;
          }
        }
      }
    }

    if (showNotice) {
      reshuffleBanner = '🔀 Žádný tah — přeskupuji kostičky!';
      audio.playChime();
      window.setTimeout(() => {
        reshuffleBanner = '';
        const banner = container.querySelector('.m3-reshuffle-banner');
        banner?.remove();
      }, 1400);
    }
    return ok;
  }

  function ensurePlayableBoard(showNotice = true): void {
    if (findValidMoves().length === 0 && !hasStandaloneSpecial()) {
      autoReshuffleBoard(showNotice);
    }
  }

  function clearHintTimer(): void {
    if (hintTimer !== null) {
      window.clearTimeout(hintTimer);
      hintTimer = null;
    }
    hintKeys.clear();
  }

  function resetHintTimer(): void {
    clearHintTimer();
    if (phase !== 'playing' || busy) return;
    hintTimer = window.setTimeout(() => {
      if (phase !== 'playing' || busy) return;
      const mv = findValidMoves()[0];
      if (!mv) return;
      hintKeys.add(`${mv.r1},${mv.c1}`);
      hintKeys.add(`${mv.r2},${mv.c2}`);
      const b = container.querySelector('#m3-board');
      b?.querySelector(`.m3-cell[data-r="${mv.r1}"][data-c="${mv.c1}"]`)?.classList.add('m3-hint');
      b?.querySelector(`.m3-cell[data-r="${mv.r2}"][data-c="${mv.c2}"]`)?.classList.add('m3-hint');
    }, 4500);
  }

  function getMostFrequentColors(count: number, excludeKind?: number): number[] {
    const counts = new Map<number, number>();
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = grid[r]?.[c];
        if (!cell || cell.blocked || cell.kind < 0 || cell.kind === excludeKind) continue;
        counts.set(cell.kind, (counts.get(cell.kind) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, count)
      .map(([kind]) => kind);
  }

  function pickDroneTargets(count: number, exclude: Set<string>): Array<{ r: number; c: number }> {
    const candidates: Array<{ r: number; c: number; prio: number }> = [];
    const needA = collectedA < goalNeedA;
    const needB = collectedB < goalNeedB;

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const key = `${r},${c}`;
        if (exclude.has(key)) continue;
        const cell = grid[r]?.[c];
        if (!cell || cell.blocked) continue;
        let prio = 0;
        if (cell.kind === -3) prio = 6;
        else if (cell.kind === -1) prio = 5;
        else if (cell.chained) prio = 4;
        else if ((cell.ice ?? 0) > 0) prio = 3;
        else if ((needA && cell.kind === goalTypeA) || (needB && cell.kind === goalTypeB)) prio = 2;
        else if (cell.kind >= 0) prio = 1;
        if (prio > 0) candidates.push({ r, c, prio });
      }
    }

    candidates.sort((a, b) => b.prio - a.prio || Math.random() - 0.5);
    return candidates.slice(0, count).map(({ r, c }) => ({ r, c }));
  }

  function findMatches(): { cells: Set<string>; specials: { r: number; c: number; kind: number; special: SpecialKind }[] } {
    const hRuns: Array<{ r: number; start: number; len: number; kind: number }> = [];
    const vRuns: Array<{ c: number; start: number; len: number; kind: number }> = [];
    const matched = new Set<string>();
    const hSet = new Set<string>();
    const vSet = new Set<string>();

    for (let r = 0; r < SIZE; r++) {
      let run = 1;
      for (let c = 1; c <= SIZE; c++) {
        const cur = c < SIZE ? grid[r][c] : null;
        const prev = grid[r][c - 1];
        if (cur && prev && !cur.blocked && !prev.blocked && cur.kind >= 0 && cur.kind === prev.kind) {
          run++;
        } else {
          if (run >= 3 && prev && !prev.blocked && prev.kind >= 0) {
            hRuns.push({ r, start: c - run, len: run, kind: prev.kind });
            for (let k = c - run; k < c; k++) {
              matched.add(`${r},${k}`);
              hSet.add(`${r},${k}`);
            }
          }
          run = 1;
        }
      }
    }

    for (let c = 0; c < SIZE; c++) {
      let run = 1;
      for (let r = 1; r <= SIZE; r++) {
        const cur = r < SIZE ? grid[r][c] : null;
        const prev = grid[r - 1][c];
        if (cur && prev && !cur.blocked && !prev.blocked && cur.kind >= 0 && cur.kind === prev.kind) {
          run++;
        } else {
          if (run >= 3 && prev && !prev.blocked && prev.kind >= 0) {
            vRuns.push({ c, start: r - run, len: run, kind: prev.kind });
            for (let k = r - run; k < r; k++) {
              matched.add(`${k},${c}`);
              vSet.add(`${k},${c}`);
            }
          }
          run = 1;
        }
      }
    }

    const specials: { r: number; c: number; kind: number; special: SpecialKind }[] = [];
    const usedPos = new Set<string>();

    // T / L intersections -> Bomb
    for (const key of hSet) {
      if (vSet.has(key)) {
        const [rs, cs] = key.split(',').map(Number);
        const k = grid[rs][cs]?.kind ?? 0;
        specials.push({ r: rs, c: cs, kind: k, special: 'bomb' });
        usedPos.add(key);
      }
    }

    for (const hr of hRuns) {
      const midC = hr.start + Math.floor(hr.len / 2);
      const key = `${hr.r},${midC}`;
      if (usedPos.has(key)) continue;
      if (hr.len >= 5) {
        specials.push({ r: hr.r, c: midC, kind: hr.kind, special: 'rainbow' });
      } else if (hr.len === 4) {
        specials.push({ r: hr.r, c: midC, kind: hr.kind, special: 'rocket_v' });
      }
    }

    for (const vr of vRuns) {
      const midR = vr.start + Math.floor(vr.len / 2);
      const key = `${midR},${vr.c}`;
      if (usedPos.has(key)) continue;
      if (vr.len >= 5) {
        specials.push({ r: midR, c: vr.c, kind: vr.kind, special: 'rainbow' });
      } else if (vr.len === 4) {
        specials.push({ r: midR, c: vr.c, kind: vr.kind, special: 'rocket_h' });
      }
    }

    // 2x2 square -> Helicopter / Drone
    for (let r = 0; r < SIZE - 1; r++) {
      for (let c = 0; c < SIZE - 1; c++) {
        const a = grid[r]?.[c];
        const b = grid[r]?.[c + 1];
        const d = grid[r + 1]?.[c];
        const e = grid[r + 1]?.[c + 1];
        if (
          a &&
          b &&
          d &&
          e &&
          !a.blocked &&
          !b.blocked &&
          !d.blocked &&
          !e.blocked &&
          a.kind >= 0 &&
          a.kind === b.kind &&
          a.kind === d.kind &&
          a.kind === e.kind
        ) {
          const sqKeys = [`${r},${c}`, `${r},${c + 1}`, `${r + 1},${c}`, `${r + 1},${c + 1}`];
          for (const sk of sqKeys) matched.add(sk);
          if (!sqKeys.some((sk) => usedPos.has(sk))) {
            const spawnKey = `${r + 1},${c + 1}`;
            usedPos.add(spawnKey);
            specials.push({ r: r + 1, c: c + 1, kind: a.kind, special: 'helicopter' });
          }
        }
      }
    }

    return { cells: matched, specials };
  }

  function clearCell(r: number, c: number): void {
    const cell = grid[r]?.[c];
    if (!cell || cell.blocked) return;
    if (cell.kind === -1) {
      const hp = (cell.crateHp ?? 1) - 1;
      if (hp > 0) {
        cell.crateHp = hp;
        return;
      }
      cratesBroken++;
      grid[r][c] = null;
      return;
    }
    if (cell.kind === -3) {
      orbsCollected++;
      grid[r][c] = null;
      return;
    }

    if (cell.chained) chainsBroken++;
    if (cell.ice) iceBroken++;
    if (cell.kind === goalTypeA) collectedA++;
    if (cell.kind === goalTypeB) collectedB++;
    grid[r][c] = null;
  }

  function applyGravity(): void {
    dropRows.clear();
    for (let c = 0; c < SIZE; c++) {
      let destination = SIZE - 1;
      for (let r = SIZE - 1; r >= -1; r--) {
        const cur = grid[r]?.[c];
        if (cur?.blocked) continue;
        if (r < 0 || cur?.chained) {
          while (destination > r) {
            if (!grid[destination][c]?.blocked) {
              grid[destination][c] = randomTile();
              dropRows.set(`${destination},${c}`, destination - r);
            }
            destination--;
          }
          destination = r - 1;
        } else if (cur) {
          while (grid[destination][c]?.blocked) destination--;
          grid[destination][c] = cur;
          if (destination > r) dropRows.set(`${destination},${c}`, destination - r);
          destination--;
        }
      }
    }
  }

  function goalsMet(): boolean {
    return collectedA >= goalNeedA &&
      collectedB >= goalNeedB &&
      cratesBroken >= crateTarget &&
      orbsCollected >= orbTarget &&
      iceBroken >= iceTarget &&
      chainsBroken >= chainTarget &&
      carpetCovered >= carpetTarget;
  }

  function checkEndState(): void {
    if (disposed || phase !== 'playing') return;
    if (goalsMet()) {
      phase = 'won';
      lastEarnedPoints = computeEfficiencyPoints(movesUsed, maxMoves);
      audio.playLevelUp();
      opts.onWin(lastEarnedPoints);
      return;
    }
    if (expedition && movesLeft <= 0) phase = 'lost';
  }

  function collectClearsAndBuildVfx(
    initialSet: Set<string>,
    rainbowOrigin?: { r: number; c: number },
    activation = new Set<string>()
  ): { clearedSet: Set<string>; html: string; hasRainbow: boolean; hasSpecial: boolean } {
    const clearedSet = new Set<string>();
    const queue = Array.from(initialSet);
    const rocketsH: number[] = [];
    const rocketsV: number[] = [];
    const bombs: Array<{ r: number; c: number }> = [];
    const drones: Array<{ from: { r: number; c: number }; to: { r: number; c: number } }> = [];
    const rainbows: Array<{ r: number; c: number }> = rainbowOrigin ? [rainbowOrigin] : [];

    while (queue.length > 0) {
      const key = queue.shift()!;
      if (clearedSet.has(key)) continue;
      const [r, c] = key.split(',').map(Number);
      const cell = grid[r]?.[c];
      if (!cell || cell.blocked) continue;
      clearedSet.add(key);

      if (cell.kind < 0 || !activation.has(key)) continue;
      if (cell.special === 'rocket_h') {
        rocketsH.push(r);
        for (let i = 0; i < SIZE; i++) queue.push(`${r},${i}`);
      } else if (cell.special === 'rocket_v') {
        rocketsV.push(c);
        for (let i = 0; i < SIZE; i++) queue.push(`${i},${c}`);
      } else if (cell.special === 'bomb') {
        bombs.push({ r, c });
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) queue.push(`${rr},${cc}`);
          }
        }
      } else if (cell.special === 'helicopter') {
        for (const [nr, nc] of [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ]) {
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !grid[nr]?.[nc]?.blocked) {
            queue.push(`${nr},${nc}`);
          }
        }
        const targets = pickDroneTargets(1, clearedSet);
        for (const t of targets) {
          drones.push({ from: { r, c }, to: t });
          queue.push(`${t.r},${t.c}`);
        }
      } else if (cell.special === 'rainbow') {
        rainbows.push({ r, c });
        const topColors = new Set(getMostFrequentColors(opts.streak >= 2 ? 2 : 1));
        for (let rr = 0; rr < SIZE; rr++) {
          for (let cc = 0; cc < SIZE; cc++) {
            const ck = grid[rr][cc]?.kind;
            if (ck !== undefined && ck >= 0 && topColors.has(ck)) queue.push(`${rr},${cc}`);
          }
        }
      }
    }

    const parts: string[] = [];
    const hasRainbow = rainbows.length > 0;

    if (hasRainbow || drones.length > 0) {
      const svgLines: string[] = [];
      if (hasRainbow) {
        const orig = rainbows[0];
        const ox = orig.c * 100 + 50;
        const oy = orig.r * 100 + 50;
        Array.from(clearedSet).forEach((k, idx) => {
          const [tr, tc] = k.split(',').map(Number);
          const tx = tc * 100 + 50;
          const ty = tr * 100 + 50;
          const hue = (idx * 37) % 360;
          svgLines.push(`<line class="m3-rainbow-beam" x1="${ox}" y1="${oy}" x2="${tx}" y2="${ty}" stroke="hsl(${hue}, 95%, 65%)" />`);
        });
      }
      for (const drn of drones) {
        const fx = drn.from.c * 100 + 50;
        const fy = drn.from.r * 100 + 50;
        const tx = drn.to.c * 100 + 50;
        const ty = drn.to.r * 100 + 50;
        svgLines.push(`<line class="m3-drone-beam" x1="${fx}" y1="${fy}" x2="${tx}" y2="${ty}" />`);
      }
      parts.push(`<svg class="m3-vfx-svg" viewBox="0 0 ${SIZE * 100} ${SIZE * 100}">${svgLines.join('')}</svg>`);
    }

    const cellPct = 100 / SIZE;
    for (const r of rocketsH) {
      parts.push(`<div class="m3-beam-h" style="top:${r * cellPct + cellPct / 2}%"></div>`);
    }
    for (const c of rocketsV) {
      parts.push(`<div class="m3-beam-v" style="left:${c * cellPct + cellPct / 2}%"></div>`);
    }
    for (const b of bombs) {
      parts.push(`<div class="m3-shockwave" style="left:${b.c * cellPct + cellPct / 2}%;top:${b.r * cellPct + cellPct / 2}%"></div>`);
    }
    for (const drn of drones) {
      const txPct = drn.to.c * cellPct + cellPct / 2;
      const tyPct = drn.to.r * cellPct + cellPct / 2;
      parts.push(`<div class="m3-drone-target" style="left:${txPct}%;top:${tyPct}%" aria-hidden="true"></div>`);
      parts.push(`<div class="m3-drone-fly" style="left:${txPct}%;top:${tyPct}%" aria-hidden="true">${stoneGlyph('helicopter')}</div>`);
    }

    // Center floating label
    if (clearedSet.size > 0) {
      let sumR = 0;
      let sumC = 0;
      for (const k of clearedSet) {
        const [r, c] = k.split(',').map(Number);
        sumR += r;
        sumC += c;
      }
      const avgR = sumR / clearedSet.size;
      const avgC = sumC / clearedSet.size;
      const label = hasRainbow
        ? '🪩 DISCO BLESK!'
        : drones.length > 0
        ? '🚁 DRON ÚTOČÍ!'
        : bombs.length > 0
        ? '🧨 DYNAMIT 5×5!'
        : rocketsH.length > 0 || rocketsV.length > 0
        ? '🚀 ZÁSAH!'
        : `+${clearedSet.size}`;
      parts.push(
        `<div class="m3-float-pop" style="left:${avgC * cellPct + cellPct / 2}%;top:${avgR * cellPct + cellPct / 2}%">${label}</div>`
      );
    }

    const hasSpecial = hasRainbow || drones.length > 0 || bombs.length > 0 || rocketsH.length > 0 || rocketsV.length > 0;
    return { clearedSet, html: parts.join(''), hasRainbow, hasSpecial };
  }

  async function resolveAllClears(
    initialSet: Set<string>,
    createdSpecials: { r: number; c: number; kind: number; special: SpecialKind }[] = [],
    rainbowOrigin?: { r: number; c: number },
    activationKeys?: Set<string>
  ): Promise<void> {
    busy = true;
    let toClear = new Set(initialSet);
    let firstPass = true;

    while (toClear.size > 0) {
      comboCount++;
      audio.playPop();

      const activation = firstPass ? activationKeys : undefined;
      const preview = collectClearsAndBuildVfx(toClear, firstPass ? rainbowOrigin : undefined, activation);
      const clearedSet = preview.clearedSet;
      const collateral = new Map<string, number>();

      for (const key of clearedSet) {
        const [r, c] = key.split(',').map(Number);
        const kind = grid[r][c]!.kind;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr;
          const nc = c + dc;
          const adj = grid[nr]?.[nc];
          const adjacentKey = `${nr},${nc}`;
          if (clearedSet.has(adjacentKey)) continue;
          if (adj?.kind === -1 || (adj?.kind === -3 && kind === adj.orbColor)) {
            collateral.set(adjacentKey, (collateral.get(adjacentKey) ?? 0) + 1);
          }
        }
      }

      clearHits = new Map(collateral);
      for (const key of clearedSet) clearHits.set(key, 1);
      dropRows.clear();
      spawnKeys.clear();
      vfxHtml = reducedMotion ? '' : toolImpact ? renderToolImpact(toolImpact) : expedition ? '' : preview.html;
      render();
      await pause(reducedMotion ? 180 : toolImpact || preview.hasSpecial || preview.hasRainbow ? MOTION.power : MOTION.match);
      if (disposed) return;

      if (!reducedMotion) {
        destroying = true;
        vfxHtml = '';
        render();
        await pause(MOTION.break);
        if (disposed) return;
      }

      clearHits.clear();
      destroying = false;
      toolImpact = null;
      const spreadCarpet = carpetTarget > 0 && [...toClear].some(key => {
        const [r, c] = key.split(',').map(Number);
        return carpetGrid[r]?.[c] === true;
      });

      for (const key of clearedSet) {
        const [r, c] = key.split(',').map(Number);
        clearCell(r, c);
      }
      for (const [key, hits] of collateral) {
        const [r, c] = key.split(',').map(Number);
        for (let hit = 0; hit < hits && grid[r][c]; hit++) clearCell(r, c);
      }

      if (spreadCarpet) {
        for (const key of clearedSet) {
          const [r, c] = key.split(',').map(Number);
          if (grid[r]?.[c]?.blocked) continue;
          if (!carpetGrid[r][c]) {
            carpetGrid[r][c] = true;
            carpetCovered++;
          }
        }
      }

      for (const sp of firstPass ? createdSpecials : []) {
        grid[sp.r][sp.c] = { kind: sp.kind, special: sp.special };
        spawnKeys.add(`${sp.r},${sp.c}`);
      }
      const newHelper = firstPass ? createdSpecials[0]?.special : undefined;
      if (newHelper && newHelper !== 'none') {
        showInfoBanner(`Vznikl pomocník: ${helpers[newHelper][0]}. Použij ho dvojím výběrem.`);
      }
      firstPass = false;

      if (!reducedMotion) {
        render();
        await pause(MOTION.gap);
        if (disposed) return;
      }

      applyGravity();
      render();
      await pause(reducedMotion ? 70 : MOTION.drop);
      if (disposed) return;
      if (goalsMet()) break;

      const next = findMatches();
      toClear = next.cells;
      createdSpecials = next.specials;
    }

    dropRows.clear();
    spawnKeys.clear();
    busy = false;
    checkEndState();
    if (phase === 'playing') ensurePlayableBoard(true);
    render();
  }

  async function trySwap(r1: number, c1: number, r2: number, c2: number): Promise<void> {
    if (busy || phase !== 'playing') return;
    const dist = Math.abs(r1 - r2) + Math.abs(c1 - c2);
    if (dist !== 1) return;

    const a = grid[r1][c1];
    const b = grid[r2][c2];
    if (!isMovable(a) || !isMovable(b)) return;

    grid[r1][c1] = b;
    grid[r2][c2] = a;
    const first = findMatches();
    const valid = first.cells.size > 0 || (a.special !== 'none' && b.special !== 'none');
    busy = true;
    container.querySelector('#m3-board')?.setAttribute('aria-busy', 'true');
    const left = container.querySelector<HTMLElement>(`.m3-cell[data-r="${r1}"][data-c="${c1}"] .m3-piece`);
    const right = container.querySelector<HTMLElement>(`.m3-cell[data-r="${r2}"][data-c="${c2}"] .m3-piece`);
    if (!reducedMotion && left && right) {
      const origin = left.getBoundingClientRect();
      const destination = right.getBoundingClientRect();
      const animations = [left, right].map((piece, index) => {
        const direction = index === 0 ? 1 : -1;
        const translate = `${(destination.x - origin.x) * direction}px ${(destination.y - origin.y) * direction}px`;
        const keyframes = [{ translate: 'none' }, { translate }];
        if (!valid) keyframes.push({ translate: 'none' });
        return piece.animate(keyframes, { duration: valid ? 350 : 560, easing: 'ease-in-out', fill: 'forwards' });
      });
      await Promise.allSettled(animations.map(animation => animation.finished));
      if (disposed) return;
    }
    if (!valid) {
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      busy = false;
      selected = null;
      audio.playError();
      render();
      return;
    }
    comboCount = 0;

    // Pairing two helpers is a deliberate activation.
    if ((a.special === 'rainbow' || b.special === 'rainbow') && a.special !== 'none' && b.special !== 'none') {
      movesLeft--;
      movesUsed++;
      selected = null;
      const clearSet = new Set<string>([`${r1},${c1}`, `${r2},${c2}`]);
      const other = a.special === 'rainbow' ? b : a;
      if (a.special === 'rainbow' && b.special === 'rainbow') {
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (!grid[r][c]?.blocked) clearSet.add(`${r},${c}`);
          }
        }
      } else {
        const topColor = getMostFrequentColors(1)[0];
        const colorCells: Array<{ r: number; c: number }> = [];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (grid[r][c]?.kind === topColor) {
              clearSet.add(`${r},${c}`);
              colorCells.push({ r, c });
            }
          }
        }
        if (other.special === 'helicopter') {
          for (const t of pickDroneTargets(4, clearSet)) clearSet.add(`${t.r},${t.c}`);
        } else if (other.special === 'rocket_h' || other.special === 'rocket_v') {
          colorCells.slice(0, 4).forEach((pos, idx) => {
            if (idx % 2 === 0) {
              for (let i = 0; i < SIZE; i++) clearSet.add(`${pos.r},${i}`);
            } else {
              for (let i = 0; i < SIZE; i++) clearSet.add(`${i},${pos.c}`);
            }
          });
        } else if (other.special === 'bomb') {
          for (const pos of colorCells.slice(0, 4)) {
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const rr = pos.r + dr;
                const cc = pos.c + dc;
                if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) clearSet.add(`${rr},${cc}`);
              }
            }
          }
        }
      }
      const rainbowPos = a.special === 'rainbow' ? { r: r2, c: c2 } : { r: r1, c: c1 };
      await resolveAllClears(clearSet, [], rainbowPos);
      return;
    }

    // Two specials swapped together -> full Township super-combo matrix
    if (a.special !== 'none' && b.special !== 'none') {
      movesLeft--;
      movesUsed++;
      selected = null;
      const clearSet = new Set<string>([`${r1},${c1}`, `${r2},${c2}`]);
      const pair = [a.special, b.special];
      const hasDrone = pair.includes('helicopter');
      const isDoubleDrone = a.special === 'helicopter' && b.special === 'helicopter';
      const isDoubleBomb = a.special === 'bomb' && b.special === 'bomb';
      const hasBomb = pair.includes('bomb');
      const hasRocket = pair.includes('rocket_h') || pair.includes('rocket_v');

      if (isDoubleDrone) {
        for (const [nr, nc] of [
          [r2 - 1, c2],
          [r2 + 1, c2],
          [r2, c2 - 1],
          [r2, c2 + 1],
        ]) {
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !grid[nr]?.[nc]?.blocked) {
            clearSet.add(`${nr},${nc}`);
          }
        }
        for (const t of pickDroneTargets(3, clearSet)) clearSet.add(`${t.r},${t.c}`);
      } else if (hasDrone && hasRocket) {
        const target = pickDroneTargets(1, clearSet)[0] ?? { r: r2, c: c2 };
        for (let i = 0; i < SIZE; i++) {
          clearSet.add(`${target.r},${i}`);
          clearSet.add(`${i},${target.c}`);
        }
      } else if (hasDrone && hasBomb) {
        const target = pickDroneTargets(1, clearSet)[0] ?? { r: r2, c: c2 };
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const rr = target.r + dr;
            const cc = target.c + dc;
            if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) clearSet.add(`${rr},${cc}`);
          }
        }
      } else if (isDoubleBomb) {
        for (let dr = -3; dr <= 3; dr++) {
          for (let dc = -3; dc <= 3; dc++) {
            const rr = r2 + dr;
            const cc = c2 + dc;
            if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) clearSet.add(`${rr},${cc}`);
          }
        }
      } else if (hasBomb && hasRocket) {
        for (let d = -1; d <= 1; d++) {
          for (let i = 0; i < SIZE; i++) {
            if (r2 + d >= 0 && r2 + d < SIZE) clearSet.add(`${r2 + d},${i}`);
            if (c2 + d >= 0 && c2 + d < SIZE) clearSet.add(`${i},${c2 + d}`);
          }
        }
      } else {
        for (let i = 0; i < SIZE; i++) {
          clearSet.add(`${r2},${i}`);
          clearSet.add(`${i},${c2}`);
        }
      }
      await resolveAllClears(clearSet, [], undefined, new Set([`${r1},${c1}`, `${r2},${c2}`]));
      return;
    }

    movesLeft--;
    movesUsed++;
    selected = null;
    await resolveAllClears(first.cells, first.specials);
  }

  function renderToolImpact({ tool, r, c }: BoardPosition & { tool: TargetTool }): string {
    const position = (index: number) => (index + 0.5) * 100 / SIZE;
    const x = position(c);
    const y = position(r);
    if (tool === 'hammer') {
      return `<div class="m3-strike" style="--hit-x:${x}%;--hit-y:${y}%">${toolIcon(tool)}</div>`;
    }
    return `<div class="m3-throw m3-throw-${tool}" style="--hit-x:${x}%;--hit-y:${y}%">
      ${era === 'modern' ? '' : artImage('hunter', 'm3-throw-hunter')}
      ${toolIcon(tool)}
    </div>`;
  }

  async function applyActiveTool(r: number, c: number): Promise<void> {
    const cell = grid[r]?.[c];
    if (!cell || cell.blocked || !activeTool || busy || phase !== 'playing') return;

    const tool = activeTool;
    if (boosters[tool] <= 0) return;
    const clearSet = new Set<string>();
    grid.forEach((row, rr) => row.forEach((target, cc) => {
      if (target && !target.blocked && inToolTarget(tool, { r, c }, { r: rr, c: cc })) {
        clearSet.add(`${rr},${cc}`);
      }
    }));
    boosters[tool]--;
    activeTool = null;
    touchTarget = null;
    toolImpact = { tool, r, c };
    comboCount = 0;
    await resolveAllClears(clearSet);
  }

  async function shuffleBoard(): Promise<void> {
    if (busy || phase !== 'playing' || boosters.shuffle <= 0) return;
    activeTool = null;
    touchTarget = null;
    selected = null;
    busy = true;
    shuffling = true;
    boosters.shuffle--;
    audio.playChime();
    if (!reducedMotion) {
      render();
      await pause(MOTION.mix);
      if (disposed) return;
    }
    autoReshuffleBoard(false);
    shuffling = false;
    busy = false;
    showInfoBanner('Kameny jsou zamíchané.', 1600);
    render();
  }

  function render(): void {
    if (disposed) return;
    const visA = TILE_VISUALS[goalTypeA];
    const visB = TILE_VISUALS[goalTypeB];
    const remA = Math.max(0, goalNeedA - collectedA);
    const remB = Math.max(0, goalNeedB - collectedB);
    const remCrates = Math.max(0, crateTarget - cratesBroken);
    const remOrbs = Math.max(0, orbTarget - orbsCollected);
    const remIce = Math.max(0, iceTarget - iceBroken);
    const remChains = Math.max(0, chainTarget - chainsBroken);
    const remCarpet = Math.max(0, carpetTarget - carpetCovered);
    const livePts = computeEfficiencyPoints(movesUsed, maxMoves);

    if (phase === 'launch') {
      container.classList.remove('hidden');
      container.innerHTML = `
        <div class="ts-modal m3-modal minigame-modal ts-modal-fullscreen">
          <div class="modal-head">
            <h3>Kostičky <small>Úroveň ${currentLevel}</small></h3>
            <div class="m3-head-actions">${rulesButton}<button class="modal-close" id="m3-close" aria-label="Zavřít Kostičky">×</button></div>
          </div>
          <div class="m3-launch-card">
            <div class="m3-launch-sub">
              <span>Série výher <strong>${opts.streak}</strong></span>
              <span>Tahy <strong>${maxMoves}</strong></span>
              <span>Pokladnice <strong>${playerCoins} ${coinIcon}</strong></span>
            </div>
            <div class="m3-launch-goals">
              <div class="m3-goal-chip">${visA.icon} <span>${goalNeedA}×</span></div>
              <div class="m3-goal-chip">${visB.icon} <span>${goalNeedB}×</span></div>
              ${crateTarget > 0 ? `<div class="m3-goal-chip"><img src="./minigames/chest.webp" class="m3-crate-mini" alt="Bedna"/> <span>${crateTarget}×</span></div>` : ''}
            </div>
            <div class="m3-launch-label"><strong>Náhodný pomocník zdarma</strong></div>
            <div class="m3-launch-label">Dokup si další pomocníky na start (volitelné):</div>
            <div class="m3-launch-boosters">
              ${(['helicopter', 'rocket_h', 'bomb', 'rainbow'] as StartBooster[])
                .map((sb) => {
                  const active = selectedPaidBoosters.has(sb);
                  const price = BOOSTER_PRICES[sb];
                  const curSpent = Array.from(selectedPaidBoosters).reduce((s, k) => s + BOOSTER_PRICES[k], 0);
                  const canAfford = active || playerCoins - curSpent >= price;
                  const icon = stoneGlyph(sb);
                  const name = helpers[sb][0];
                  return `<button class="m3-booster-btn ${active ? 'active' : ''}" data-sb="${sb}" aria-pressed="${active}" ${!canAfford ? 'disabled' : ''}>${icon}<span>${name}</span><em>${price} ${coinIcon}</em></button>`;
                })
                .join('')}
            </div>
            <div class="m3-powerup-legend">Vyber pomocníka dvakrát, nebo prohoď dva pomocníky vedle sebe.</div>
            <button class="btn-primary m3-play-big" id="m3-start-btn">Hrát úroveň ${currentLevel}</button>
          </div>
        </div>
      `;
      bindRules();
      container.querySelector('#m3-close')?.addEventListener('click', opts.onClose);
      container.querySelectorAll<HTMLButtonElement>('[data-sb]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sb = btn.dataset.sb as StartBooster;
          if (selectedPaidBoosters.has(sb)) {
            selectedPaidBoosters.delete(sb);
            audio.playPop();
          } else {
            const curSpent = Array.from(selectedPaidBoosters).reduce((s, k) => s + BOOSTER_PRICES[k], 0);
            if (playerCoins - curSpent >= BOOSTER_PRICES[sb]) {
              selectedPaidBoosters.add(sb);
              audio.playPop();
            } else {
              audio.playError();
            }
          }
          render();
        });
      });
      container.querySelector('#m3-start-btn')?.addEventListener('click', () => {
        const totalCost = Array.from(selectedPaidBoosters).reduce((s, k) => s + BOOSTER_PRICES[k], 0);
        if (totalCost > 0) {
          if (!opts.onSpendCoins?.(totalCost)) {
            audio.playError();
            return;
          }
          playerCoins -= totalCost;
        }
        const paidList = Array.from(selectedPaidBoosters);
        selectedPaidBoosters.clear();
        audio.playChime();
        initBoard([rollRandomFreeBooster(), ...paidList]);
        phase = 'playing';
        render();
      });
      return;
    }

    const toolPrompt = activeTool ? TOOL_PROMPTS[activeTool] : shuffling ? 'Míchám kameny…' : '';
    const expeditionPrompt = remChains > 0
      ? 'Zamčený jantar uvolníš, když ho spojíš s dalšími jantary.'
      : 'Rubínovou kouli uvolní shoda rubínů vedle ní.';
    const selectedCell = selected ? grid[selected.r]?.[selected.c] : null;
    const activeSpecialTip =
      selectedCell && selectedCell.special !== 'none'
        ? `${helpers[selectedCell.special][0]} · ${helpers[selectedCell.special][1]} Vyber ho znovu.`
        : '';

    container.classList.remove('hidden');
    container.innerHTML = `
      <div class="ts-modal m3-modal minigame-modal ts-modal-fullscreen ${expedition ? 'expedition-match' : ''}">
        <div class="modal-head">
          <h3>Kostičky <small>${expedition ? 'Zásoby pro lovce' : `Úroveň ${currentLevel}`}</small></h3>
          <div class="m3-head-actions">${rulesButton}<button class="modal-close" id="m3-close" aria-label="Zavřít Kostičky">×</button></div>
        </div>
        <div class="m3-arena">
          <div class="m3-side-left">
            <div class="m3-moves-box ${movesLeft <= 0 ? 'overtime' : movesLeft <= 5 ? 'low' : ''}">
              <span class="m3-moves-lbl">${movesLeft > 0 ? 'Tahy' : 'Přesčas'}</span>
              <strong>${movesLeft > 0 ? movesLeft : `+${Math.abs(movesLeft)}`}</strong>
              ${expedition ? '' : `<span class="m3-pts-pill">+${livePts} bodů</span>`}
            </div>
            <div class="m3-goals-col">
              ${goalCounter(visA.icon, visA.name, remA)}
              ${goalCounter(visB.icon, visB.name, remB)}
              ${orbTarget > 0 ? goalCounter(stoneGlyph('orb'), expedition ? 'Rubínová koule' : 'Koule', remOrbs) : ''}
              ${crateTarget > 0 ? goalCounter(`<img src="${ART}chest.webp" class="m3-crate-mini" alt="">`, 'Bedna', remCrates) : ''}
              ${iceTarget > 0 ? goalCounter('<span class="m3-legend-mark ice" aria-hidden="true">❄</span>', 'Led', remIce) : ''}
              ${chainTarget > 0 ? goalCounter(`<span class="m3-lock-goal">${LOCK_ICON}</span>`, 'Zámek', remChains) : ''}
              ${carpetTarget > 0 ? goalCounter('<span aria-hidden="true">◆</span>', 'Zeleň', remCarpet) : ''}
            </div>
          </div>

          ${expedition ? `<p class="expedition-match-note" role="status">${toolPrompt || expeditionPrompt}<span class="expedition-key-hint"> <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> pohyb · <kbd>Enter</kbd> výběr</span></p>` : ''}
          <div class="m3-board-wrap">
            ${comboCount > 1 ? `<div class="m3-combo-banner">COMBO ×${comboCount}!</div>` : ''}
            ${reshuffleBanner ? `<div class="m3-reshuffle-banner">${reshuffleBanner}</div>` : ''}
            ${infoBanner ? `<div class="m3-info-banner">${infoBanner}</div>` : ''}
            ${!expedition && toolPrompt ? `<div class="m3-tip-bar m3-tool-note" role="status">${toolPrompt}</div>` : ''}
            ${activeSpecialTip ? `<div class="m3-tip-bar">${activeSpecialTip}</div>` : ''}
            <div class="m3-wood-frame">
              <div class="m3-vfx-layer">${vfxHtml}</div>
              <div class="m3-board ${shuffling ? 'm3-shuffling' : ''}"${activeTool || toolImpact ? ` data-tool="${activeTool ?? toolImpact?.tool}"` : ''} id="m3-board" aria-busy="${busy}" style="--m3-break-ms:${MOTION.break}ms;--m3-drop-ms:${MOTION.drop}ms;--m3-mix-ms:${MOTION.mix}ms;--m3-cols:${SIZE}">
                ${grid
                  .map((row, r) =>
                    row
                      .map((cell, c) => {
                        if (!cell || cell.blocked) return `<div class="m3-void"></div>`;
                        const key = `${r},${c}`;
                        const isSel = selected && selected.r === r && selected.c === c;
                        const hits = clearHits.get(key) ?? 0;
                        const isClr = hits > 0;
                        const fall = dropRows.get(key) ?? 0;
                        const isHint = hintKeys.has(key);
                        const slotParity = (r + c) % 2 === 0 ? 'm3-slot-a' : 'm3-slot-b';
                        const hasCarpet = carpetGrid[r]?.[c] ? 'm3-carpet' : '';
                        if (cell.kind === -1) {
                          const hp = cell.crateHp ?? 1;
                          const hpClass = hp > 1 ? 'crate-2' : '';
                          const damageClass = destroying ? (hits >= hp ? 'm3-destroying' : 'm3-damaging') : '';
                          return `<button class="m3-cell ${slotParity} crate ${hpClass} ${hasCarpet} ${isSel ? 'sel' : ''} ${isClr ? 'm3-clearing ' + damageClass : ''} ${fall ? 'm3-drop' : ''}" data-r="${r}" data-c="${c}" aria-label="Bedna · zbývá ${hp === 1 ? '1 zásah' : '2 zásahy'}" ${fall ? `style="--m3-fall:${fall}"` : ''}><img src="./minigames/chest.webp" class="m3-crate-img" alt="" draggable="false" />${hp > 1 ? '<em class="m3-sp">2</em>' : ''}</button>`;
                        }
                        if (cell.kind === -3) {
                          const orbVis = TILE_VISUALS[cell.orbColor ?? 0];
                          return `<button class="m3-cell ${slotParity} m3-orb ${hasCarpet} ${isClr ? (destroying ? 'm3-clearing m3-destroying' : 'm3-clearing') : ''} ${fall ? 'm3-drop' : ''}" data-r="${r}" data-c="${c}" ${fall ? `style="--m3-fall:${fall}"` : ''} aria-label="Koule · ${orbVis.name}" ${expedition ? 'tabindex="-1"' : ''} title="Spáruj stejnou barvu vedle koule">${orbVis.id === 'ruby' ? stoneGlyph('orb') : orbVis.icon}</button>`;
                        }
                        const vis = TILE_VISUALS[cell.kind];
                        const isSpecial = cell.special !== 'none';
                        const isRainbow = cell.special === 'rainbow';
                        const isSpawn = spawnKeys.has(key);
                        const iceClass = cell.ice ? `m3-ice-${cell.ice}` : '';
                        const chainClass = cell.chained ? 'm3-chained' : '';
                        return `
                          <button class="m3-cell ${slotParity} ${hasCarpet} ${iceClass} ${chainClass} ${isSel ? 'sel' : ''} ${isHint ? 'm3-hint' : ''} ${isSpecial ? `special m3-special-tile m3-sp-${cell.special}` : ''} ${isRainbow ? 'rainbow' : ''} ${isClr ? (destroying ? 'm3-clearing m3-destroying' : 'm3-clearing') : ''} ${fall ? 'm3-drop' : ''} ${isSpawn ? 'm3-spawn-pop' : ''}" data-r="${r}" data-c="${c}" data-stone="${vis.id}" ${fall ? `style="--m3-fall:${fall}"` : ''} aria-label="${cell.special !== 'none' ? `${helpers[cell.special][0]}, ` : ''}${vis.name}${cell.ice ? ' s ledem' : cell.chained ? ', zamčený kámen' : ''}" aria-pressed="${!!isSel}" ${expedition ? `tabindex="${r === 0 && c === 0 ? 0 : -1}"` : ''}>
                            ${cell.special === 'none' ? vis.icon : stoneGlyph(cell.special)}
                            ${isSpecial ? `<span class="m3-base-stone" aria-hidden="true">${vis.icon}</span>` : ''}
                            ${cell.chained ? `<span class="m3-padlock">${LOCK_ICON}</span>` : ''}
                          </button>
                        `;
                      })
                      .join('')
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="m3-side-right">
            ${(Object.keys(TOOL_LABELS) as Array<keyof typeof TOOL_LABELS>).map(tool => {
              return `<button class="m3-booster-btn ${activeTool === tool ? 'active' : ''}" id="bst-${tool}" data-tool="${tool}"
                ${tool === 'shuffle' ? '' : `aria-pressed="${activeTool === tool}"`}
                ${boosters[tool] <= 0 ? 'disabled' : ''} ${busy || phase !== 'playing' ? 'aria-disabled="true"' : ''}>
                ${toolIcon(tool)}<span>${toolLabels[tool]}</span><em>${boosters[tool]}</em>
              </button>`;
            }).join('')}
          </div>
        </div>

        ${
          phase === 'won'
            ? `<div class="m3-result-overlay">
                <div class="m3-result win">
                  ${expedition ? `<img class="m3-result-medal" src="${ART}chest.webp" alt="">` : ''}
                  <h4>${expedition ? 'Zásoby jsou připravené' : `Level ${currentLevel} dokončen!`}</h4>
                  <div class="m3-result-pts">${expedition ? `<strong>+30 ${coinIcon}</strong><span>+2 lovci</span>` : `+${lastEarnedPoints} bodů výzev`}</div>
                  ${expedition ? `<div class="m3-find"><img src="${ART}amber.webp" alt=""><p><strong>Jantar do stodoly</strong><span>Jantar je zkamenělá pryskyřice. V Dánsku z něj lidé v mladší době kamenné vyráběli korálky.</span></p></div>` : ''}
                  <div class="modal-actions-row">
                    <button class="btn-primary m3-result-cta" id="m3-next">${expedition ? 'Vyrazit s lovci' : 'Další level ▶'}</button>
                    <button class="btn-secondary btn-sm" id="m3-done">Zpět do města</button>
                  </div>
                </div>
              </div>`
            : phase === 'lost'
            ? `<div class="m3-result-overlay">
                <div class="m3-result lose">
                  <h4>Došly tahy!</h4>
                  <div class="modal-actions-row">
                    ${!expedition && opts.tcash >= 5 ? `<button class="btn-primary m3-result-cta" id="m3-buy-moves">+5 tahů (5 💵)</button>` : ''}
                    <button class="btn-secondary btn-sm" id="m3-retry">Zkusit znovu</button>
                  </div>
                </div>
              </div>`
            : ''
        }
      </div>
    `;

    bindRules();
    container.querySelector('#m3-close')?.addEventListener('click', () => {
      clearHintTimer();
      opts.onClose();
    });
    container.querySelector('#m3-done')?.addEventListener('click', () => {
      clearHintTimer();
      opts.onClose();
    });
    resetHintTimer();

    container.querySelector('#m3-next')?.addEventListener('click', () => {
      if (expedition) return opts.onContinue?.();
      currentLevel++;
      phase = 'launch';
      render();
    });

    container.querySelector('#m3-retry')?.addEventListener('click', () => {
      if (expedition) initBoard([]);
      phase = expedition ? 'playing' : 'launch';
      render();
    });

    container.querySelector('#m3-buy-moves')?.addEventListener('click', () => {
      if (opts.onSpendTcash(5)) {
        movesLeft += 5;
        phase = 'playing';
        audio.playChime();
        render();
      }
    });

    for (const tool of ['hammer', 'row', 'col'] as const) {
      const selector = `#bst-${tool}`;
      container.querySelector(selector)?.addEventListener('click', event => {
        if (busy || phase !== 'playing') return;
        audio.playPop();
        activeTool = activeTool === tool ? null : tool;
        touchTarget = null;
        selected = null;
        keyboardCell = null;
        render();
        if ((event as MouseEvent).detail === 0) {
          const focusSelector = activeTool ? '#m3-board .m3-cell' : selector;
          container.querySelector<HTMLButtonElement>(focusSelector)?.focus({ preventScroll: true });
        }
      });
    }
    container.querySelector('#bst-shuffle')?.addEventListener('click', () => void shuffleBoard());

    const board = container.querySelector<HTMLElement>('#m3-board');

    function focusCell(r: number, c: number): void {
      board?.querySelector<HTMLButtonElement>(`.m3-cell[data-r="${r}"][data-c="${c}"]`)?.focus({ preventScroll: true });
    }

    function previewTool(target: BoardPosition | null): void {
      const tool = activeTool;
      board?.querySelectorAll<HTMLButtonElement>('.m3-cell').forEach(cell => {
        const position = { r: Number(cell.dataset.r), c: Number(cell.dataset.c) };
        cell.classList.toggle('m3-tool-target', !!(tool && target && inToolTarget(tool, target, position)));
      });
      const note = container.querySelector<HTMLElement>('.m3-tool-note, .expedition-match-note');
      if (note && tool) note.textContent = touchTarget ? 'Klepni znovu do zvýrazněné oblasti.' : TOOL_PROMPTS[tool];
    }

    board?.addEventListener('pointerover', event => {
      if (!activeTool || touchTarget || event.pointerType !== 'mouse') return;
      const cell = (event.target as HTMLElement).closest<HTMLButtonElement>('.m3-cell');
      previewTool(cell ? { r: Number(cell.dataset.r), c: Number(cell.dataset.c) } : null);
    });
    board?.addEventListener('pointerleave', () => {
      if (activeTool && !touchTarget) previewTool(null);
    });
    board?.addEventListener('focusin', event => {
      if (!activeTool || touchTarget) return;
      const cell = (event.target as HTMLElement).closest<HTMLButtonElement>('.m3-cell');
      if (cell?.matches(':focus-visible')) previewTool({ r: Number(cell.dataset.r), c: Number(cell.dataset.c) });
    });

    if (expedition && keyboardCell) {
      if (phase === 'playing') focusCell(keyboardCell.r, keyboardCell.c);
      else container.querySelector<HTMLButtonElement>(phase === 'won' ? '#m3-next' : '#m3-retry')?.focus();
    }

    board?.addEventListener('keydown', (e) => {
      if ((!expedition && !activeTool) || busy || phase !== 'playing') return;
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.m3-cell');
      if (!btn) return;
      if (e.key === 'Escape' && activeTool) {
        e.preventDefault();
        e.stopPropagation();
        const selector = `#bst-${activeTool}`;
        activeTool = null;
        touchTarget = null;
        keyboardCell = null;
        render();
        container.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
        return;
      }
      const r = Number(btn.dataset.r);
      const c = Number(btn.dataset.c);
      const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (dr || dc) {
        e.preventDefault();
        const nr = Math.min(SIZE - 1, Math.max(0, r + dr));
        const nc = Math.min(SIZE - 1, Math.max(0, c + dc));
        keyboardCell = { r: nr, c: nc };
        focusCell(nr, nc);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        keyboardCell = { r, c };
        if (activeTool) void applyActiveTool(r, c);
        else chooseCell(r, c);
      }
    });

    const clearDragVisuals = (): void => {
      board?.querySelectorAll<HTMLButtonElement>('.m3-cell').forEach((el) => {
        el.classList.remove('m3-dragging', 'm3-drop-target');
        el.style.transform = '';
      });
    };

    const getNeighbor = (sr: number, sc: number, dx: number, dy: number): { tr: number; tc: number; axis: 'h' | 'v' } => {
      if (Math.abs(dx) >= Math.abs(dy)) {
        return { tr: sr, tc: sc + (dx > 0 ? 1 : -1), axis: 'h' };
      }
      return { tr: sr + (dy > 0 ? 1 : -1), tc: sc, axis: 'v' };
    };

    board?.addEventListener('pointerdown', (e) => {
      keyboardCell = null;
      if (busy || phase !== 'playing') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.m3-cell');
      if (!btn) return;
      const r = Number(btn.dataset.r);
      const c = Number(btn.dataset.c);
      if (activeTool) {
        const target = { r, c };
        if (e.pointerType === 'touch' && (!touchTarget || !inToolTarget(activeTool, touchTarget, target))) {
          touchTarget = target;
          previewTool(target);
        } else {
          void applyActiveTool(r, c);
        }
        return;
      }
      const cur = grid[r]?.[c];
      if (!isMovable(cur)) {
        return;
      }
      e.preventDefault();
      try {
        board.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      const cellSize = Math.max(36, btn.getBoundingClientRect().width + 4);
      dragStart = { r, c, x: e.clientX, y: e.clientY, pointerId: e.pointerId, cellSize };
      clearDragVisuals();
      btn.classList.add('m3-dragging');
      btn.style.transform = 'scale(1.08)';
    });

    board?.addEventListener('pointermove', (e) => {
      if (!dragStart || e.pointerId !== dragStart.pointerId || busy || phase !== 'playing' || activeTool) return;
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      const dist = Math.hypot(dx, dy);

      board.querySelectorAll<HTMLButtonElement>('.m3-cell.m3-drop-target').forEach((el) => {
        el.classList.remove('m3-drop-target');
        el.style.transform = '';
      });

      const dragBtn = board.querySelector<HTMLButtonElement>(`.m3-cell[data-r="${dragStart.r}"][data-c="${dragStart.c}"]`);
      if (!dragBtn) return;

      if (dist < 4) {
        dragBtn.style.transform = 'scale(1.08)';
        return;
      }

      const { tr, tc, axis } = getNeighbor(dragStart.r, dragStart.c, dx, dy);
      const inBounds = tr >= 0 && tr < SIZE && tc >= 0 && tc < SIZE;
      const nCell = inBounds ? grid[tr]?.[tc] : null;
      const movable = isMovable(nCell);

      const maxTravel = movable ? dragStart.cellSize : dragStart.cellSize * 0.25;
      const rawDelta = axis === 'h' ? dx : dy;
      const clamped = Math.max(-maxTravel, Math.min(maxTravel, rawDelta));
      const tx = axis === 'h' ? clamped : 0;
      const ty = axis === 'v' ? clamped : 0;

      dragBtn.style.transform = `translate(${tx}px, ${ty}px) scale(1.08)`;

      if (movable) {
        const nBtn = board.querySelector<HTMLButtonElement>(`.m3-cell[data-r="${tr}"][data-c="${tc}"]`);
        if (nBtn) {
          nBtn.classList.add('m3-drop-target');
          nBtn.style.transform = `translate(${-tx}px, ${-ty}px)`;
        }
        if (dist >= dragStart.cellSize * 0.55) {
          const sr = dragStart.r;
          const sc = dragStart.c;
          dragStart = null;
          clearDragVisuals();
          try {
            board.releasePointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
          void trySwap(sr, sc, tr, tc);
        }
      }
    });

    const handlePointerEnd = (e: PointerEvent): void => {
      if (!dragStart || e.pointerId !== dragStart.pointerId) return;
      const start = dragStart;
      dragStart = null;
      clearDragVisuals();
      try {
        board?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (e.type === 'pointercancel' || busy || phase !== 'playing' || activeTool) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const dist = Math.hypot(dx, dy);

      if (dist >= Math.max(14, start.cellSize * 0.28)) {
        const { tr, tc } = getNeighbor(start.r, start.c, dx, dy);
        if (tr >= 0 && tr < SIZE && tc >= 0 && tc < SIZE) {
          const nCell = grid[tr]?.[tc];
          if (isMovable(nCell)) {
            void trySwap(start.r, start.c, tr, tc);
          }
        }
        return;
      }

      chooseCell(start.r, start.c);
    };

    function chooseCell(r: number, c: number): void {
      const cur = grid[r]?.[c];
      if (!isMovable(cur)) {
        return;
      }

      if (!selected) {
        selected = { r, c };
        render();
      } else if (selected.r === r && selected.c === c) {
        if (cur.special !== 'none') {
          movesLeft--;
          movesUsed++;
          selected = null;
          comboCount = 0;
          const target = new Set([`${r},${c}`]);
          void resolveAllClears(target, [], undefined, target);
        } else {
          selected = null;
          render();
        }
      } else if (Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) {
        void trySwap(selected.r, selected.c, r, c);
      } else {
        selected = { r, c };
        render();
      }
    }

    board?.addEventListener('pointerup', handlePointerEnd);
    board?.addEventListener('pointercancel', handlePointerEnd);
  }

  if (expedition) {
    initBoard([]);
    phase = 'playing';
  }
  render();
  return () => {
    disposed = true;
    rulesDialog?.remove();
    activePause?.finish();
    if (infoTimer !== null) window.clearTimeout(infoTimer);
    clearHintTimer();
  };
}
