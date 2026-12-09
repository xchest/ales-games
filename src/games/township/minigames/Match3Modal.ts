import { audio } from '../../../shared/audio';

const TILE_VISUALS = [
  {
    id: 'amber',
    bg: 'linear-gradient(145deg, #fef08a 0%, #f59e0b 100%)',
    svg: `<svg viewBox="0 0 36 36" class="m3-svg"><defs><radialGradient id="g0" cx="35%" cy="30%"><stop offset="0%" stop-color="#fffbeb"/><stop offset="60%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#b45309"/></radialGradient></defs><polygon points="18,4 31,13 26,30 10,30 5,13" fill="url(#g0)" stroke="#78350f" stroke-width="2" stroke-linejoin="round"/><polygon points="18,8 25,14 22,25 14,25 11,14" fill="rgba(255,255,255,0.35)"/></svg>`,
  },
  {
    id: 'ruby',
    bg: 'linear-gradient(145deg, #fecaca 0%, #ef4444 100%)',
    svg: `<svg viewBox="0 0 36 36" class="m3-svg"><defs><radialGradient id="g1" cx="35%" cy="30%"><stop offset="0%" stop-color="#ffe4e6"/><stop offset="60%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#9f1239"/></radialGradient></defs><path d="M18 31C18 31 5 22 5 13a7 7 0 0 1 13-3.5A7 7 0 0 1 31 13c0 9-13 18-13 18z" fill="url(#g1)" stroke="#881337" stroke-width="2"/><ellipse cx="12" cy="12" rx="3" ry="1.8" transform="rotate(-30 12 12)" fill="rgba(255,255,255,0.65)"/></svg>`,
  },
  {
    id: 'emerald',
    bg: 'linear-gradient(145deg, #bbf7d0 0%, #22c55e 100%)',
    svg: `<svg viewBox="0 0 36 36" class="m3-svg"><defs><radialGradient id="g2" cx="35%" cy="30%"><stop offset="0%" stop-color="#ecfdf5"/><stop offset="60%" stop-color="#34d399"/><stop offset="100%" stop-color="#047857"/></radialGradient></defs><rect x="7" y="6" width="22" height="24" rx="6" fill="url(#g2)" stroke="#064e3b" stroke-width="2"/><rect x="11" y="10" width="14" height="16" rx="3" fill="rgba(255,255,255,0.28)"/><circle cx="13" cy="12" r="2.2" fill="rgba(255,255,255,0.7)"/></svg>`,
  },
  {
    id: 'sapphire',
    bg: 'linear-gradient(145deg, #bae6fd 0%, #0284c7 100%)',
    svg: `<svg viewBox="0 0 36 36" class="m3-svg"><defs><radialGradient id="g3" cx="35%" cy="30%"><stop offset="0%" stop-color="#f0f9ff"/><stop offset="60%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></radialGradient></defs><path d="M18 4c6 8 11 13 11 19a11 11 0 1 1-22 0c0-6 5-11 11-19z" fill="url(#g3)" stroke="#0c4a6e" stroke-width="2"/><ellipse cx="14" cy="20" rx="2.5" ry="4.5" transform="rotate(-18 14 20)" fill="rgba(255,255,255,0.55)"/></svg>`,
  },
  {
    id: 'sun',
    bg: 'linear-gradient(145deg, #fed7aa 0%, #ea580c 100%)',
    svg: `<svg viewBox="0 0 36 36" class="m3-svg"><defs><radialGradient id="g4" cx="35%" cy="30%"><stop offset="0%" stop-color="#fff7ed"/><stop offset="60%" stop-color="#fb923c"/><stop offset="100%" stop-color="#9a3412"/></radialGradient></defs><circle cx="18" cy="18" r="12" fill="url(#g4)" stroke="#7c2d12" stroke-width="2"/><polygon points="18,9 21,15 27,15 22,19 24,25 18,21 12,25 14,19 9,15 15,15" fill="rgba(255,255,255,0.5)"/></svg>`,
  },
  {
    id: 'amethyst',
    bg: 'linear-gradient(145deg, #ddd6fe 0%, #7c3aed 100%)',
    svg: `<svg viewBox="0 0 36 36" class="m3-svg"><defs><radialGradient id="g5" cx="35%" cy="30%"><stop offset="0%" stop-color="#f5f3ff"/><stop offset="60%" stop-color="#a78bfa"/><stop offset="100%" stop-color="#5b21b6"/></radialGradient></defs><polygon points="18,3 31,18 18,33 5,18" fill="url(#g5)" stroke="#4c1d95" stroke-width="2" stroke-linejoin="round"/><polygon points="18,8 25,18 18,28 11,18" fill="rgba(255,255,255,0.32)"/></svg>`,
  },
];

type SpecialKind = 'none' | 'rocket_h' | 'rocket_v' | 'bomb' | 'helicopter' | 'rainbow';
type StartBooster = 'rocket_h' | 'bomb' | 'helicopter' | 'rainbow';
type ActiveTool = 'hammer' | 'row' | 'col' | null;

const SPECIAL_VISUALS: Record<Exclude<SpecialKind, 'none'>, { bg: string; svg: string }> = {
  rocket_h: {
    bg: 'linear-gradient(145deg, #1e3a8a 0%, #0f172a 100%)',
    svg: `<svg viewBox="0 0 40 40" class="m3-svg m3-sp-svg"><defs><linearGradient id="rh" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#f87171"/><stop offset="50%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs><polygon points="3,20 11,13 11,17 29,17 29,13 37,20 29,27 29,23 11,23 11,27" fill="url(#rh)" stroke="#fef08a" stroke-width="1.8" stroke-linejoin="round"/><rect x="14" y="15" width="12" height="10" rx="3" fill="#dc2626" stroke="#ffffff" stroke-width="1.4"/><polygon points="5,20 10,16 10,24" fill="#fef08a"/><polygon points="35,20 30,16 30,24" fill="#fef08a"/></svg>`,
  },
  rocket_v: {
    bg: 'linear-gradient(145deg, #1e3a8a 0%, #0f172a 100%)',
    svg: `<svg viewBox="0 0 40 40" class="m3-svg m3-sp-svg"><defs><linearGradient id="rv" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#f87171"/><stop offset="50%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs><polygon points="20,3 27,11 23,11 23,29 27,29 20,37 13,29 17,29 17,11 13,11" fill="url(#rv)" stroke="#fef08a" stroke-width="1.8" stroke-linejoin="round"/><rect x="15" y="14" width="10" height="12" rx="3" fill="#dc2626" stroke="#ffffff" stroke-width="1.4"/><polygon points="20,5 16,10 24,10" fill="#fef08a"/><polygon points="20,35 16,30 24,30" fill="#fef08a"/></svg>`,
  },
  helicopter: {
    bg: 'linear-gradient(145deg, #065f46 0%, #064e3b 100%)',
    svg: `<svg viewBox="0 0 40 40" class="m3-svg m3-sp-svg"><circle cx="20" cy="22" r="10" fill="#fbbf24" stroke="#fef3c7" stroke-width="2"/><circle cx="20" cy="22" r="5" fill="#10b981" stroke="#ffffff" stroke-width="1.5"/><g class="m3-rotor"><rect x="4" y="18" width="32" height="4" rx="2" fill="#fef08a" stroke="#78350f" stroke-width="1.2"/><rect x="18" y="4" width="4" height="32" rx="2" fill="#fef08a" stroke="#78350f" stroke-width="1.2"/></g><circle cx="20" cy="20" r="3.5" fill="#ffffff" stroke="#b45309" stroke-width="1.5"/></svg>`,
  },
  bomb: {
    bg: 'linear-gradient(145deg, #7f1d1d 0%, #450a0a 100%)',
    svg: `<svg viewBox="0 0 40 40" class="m3-svg m3-sp-svg"><rect x="8" y="13" width="7" height="21" rx="2.5" fill="#ef4444" stroke="#fee2e2" stroke-width="1.4"/><rect x="16.5" y="11" width="7" height="23" rx="2.5" fill="#dc2626" stroke="#fef08a" stroke-width="1.5"/><rect x="25" y="13" width="7" height="21" rx="2.5" fill="#ef4444" stroke="#fee2e2" stroke-width="1.4"/><rect x="7" y="21" width="26" height="4.5" rx="1.5" fill="#1e293b" stroke="#fbbf24" stroke-width="1"/><path d="M20 11 C20 6, 25 5, 28 7" fill="none" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/><polygon points="29,3 31,7 35,7 32,9 33,13 29,10 25,13 26,9 23,7 27,7" fill="#fef08a"/></svg>`,
  },
  rainbow: {
    bg: 'linear-gradient(135deg, #f43f5e, #f59e0b, #22c55e, #38bdf8, #a855f7)',
    svg: `<svg viewBox="0 0 40 40" class="m3-svg m3-sp-svg"><defs><radialGradient id="rb" cx="35%" cy="30%"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#fde047"/><stop offset="100%" stop-color="#a855f7"/></radialGradient></defs><circle cx="20" cy="20" r="14" fill="url(#rb)" stroke="#ffffff" stroke-width="2.2"/><polygon points="20,6 23,17 34,20 23,23 20,34 17,23 6,20 17,17" fill="rgba(255,255,255,0.85)"/><circle cx="20" cy="20" r="4" fill="#ffffff"/></svg>`,
  },
};

const SPECIAL_TIPS: Record<Exclude<SpecialKind, 'none'>, string> = {
  helicopter: '🚁 Dron — posuň o 1 pole, 2× klikni pro start, nebo spoj s pomocníkem!',
  rocket_h: '🚀 Raketa (řádek) — posuň o 1 pole, 2× klikni, nebo spoj s pomocníkem!',
  rocket_v: '🚀 Raketa (sloupec) — posuň o 1 pole, 2× klikni, nebo spoj s pomocníkem!',
  bomb: '🧨 Dynamit (výbuch 5×5) — posuň o 1 pole, 2× klikni, nebo spoj s pomocníkem!',
  rainbow: '🪩 Discokoule — prohoď s barvou, 2× klikni, nebo spoj s pomocníkem!',
};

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
  level: number;
  streak: number;
  eraIcons?: string[];
  coins?: number;
  onSpendCoins?: (amount: number) => boolean;
  tcash: number;
  onSpendTcash: (amount: number) => boolean;
  onWin: (pointsEarned: number) => void;
  onClose: () => void;
}

export function openMatch3Modal(container: HTMLElement, opts: Match3Options): void {
  let currentLevel = opts.level;
  let SIZE = currentLevel <= 1 ? 7 : 8;
  let numColors = currentLevel <= 3 ? 4 : 5;
  const maxMoves = Math.max(18, 26 - Math.floor(currentLevel / 3));
  let goalTypeA = currentLevel % numColors;
  let goalTypeB = (currentLevel + 2) % numColors;
  const goalNeedA = 12 + opts.level * 4;
  const goalNeedB = 10 + opts.level * 3;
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

  let activeTool: ActiveTool = null;
  let boosters = { hammer: 2, row: 1, col: 1, shuffle: 1 };

  let clearingKeys = new Set<string>();
  let dropKeys = new Set<string>();
  let spawnKeys = new Set<string>();
  let hintKeys = new Set<string>();
  let hintTimer: number | null = null;
  let reshuffleBanner = '';
  let infoBanner = '';
  let infoTimer: number | null = null;
  let vfxHtml = '';
  let boardShake = false;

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
    SIZE = currentLevel <= 1 ? 7 : 8;
    numColors = currentLevel <= 3 ? 4 : 5;
    goalTypeA = currentLevel % numColors;
    goalTypeB = (currentLevel + 2) % numColors;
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
    boosters = { hammer: 2, row: 1, col: 1, shuffle: 1 };

    grid.length = 0;
    carpetGrid = [];
    for (let r = 0; r < SIZE; r++) {
      grid.push(Array.from({ length: SIZE }, () => null));
      carpetGrid.push(Array.from({ length: SIZE }, () => false));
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
      const iceLayers = currentLevel >= 6 ? 2 : 1;
      let g = 0;
      while (iceTarget < wantIce && g < 120) {
        g++;
        const rr = Math.floor(Math.random() * SIZE);
        const cc = Math.floor(Math.random() * SIZE);
        const cur = grid[rr][cc];
        if (cur && !cur.blocked && cur.kind >= 0 && !cur.ice) {
          cur.ice = iceLayers;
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
      const label =
        freePick === 'helicopter'
          ? '🚁 Dron'
          : freePick === 'rocket_h'
          ? '🚀 Raketa'
          : freePick === 'bomb'
          ? '🧨 Dynamit'
          : '🪩 Discokoule';
      showInfoBanner(`🎲 Náhodný startovní bonus: ${label}!`);
    }
    ensurePlayableBoard(false);
  }

  function findValidMoves(): Array<{ r1: number; c1: number; r2: number; c2: number }> {
    const valid: Array<{ r1: number; c1: number; r2: number; c2: number }> = [];
    const checkPair = (r1: number, c1: number, r2: number, c2: number): void => {
      const a = grid[r1]?.[c1];
      const b = grid[r2]?.[c2];
      if (!a || !b || a.blocked || b.blocked || a.kind < 0 || b.kind < 0 || a.chained || b.chained) return;
      if (a.special !== 'none' || b.special !== 'none') {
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

  function clearCell(r: number, c: number, extraClears: Set<string>): void {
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

    if (cell.chained) {
      cell.chained = false;
      chainsBroken++;
    }
    if (cell.ice && cell.ice > 0) {
      cell.ice -= 1;
      if (cell.ice === 0) iceBroken++;
      if (cell.special === 'none') return;
    }
    if (cell.kind === goalTypeA) collectedA++;
    if (cell.kind === goalTypeB) collectedB++;

    if (cell.special === 'rocket_h') {
      for (let i = 0; i < SIZE; i++) extraClears.add(`${r},${i}`);
    } else if (cell.special === 'rocket_v') {
      for (let i = 0; i < SIZE; i++) extraClears.add(`${i},${c}`);
    } else if (cell.special === 'bomb') {
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE) extraClears.add(`${rr},${cc}`);
        }
      }
    } else if (cell.special === 'helicopter') {
      const localExcl = new Set<string>([`${r},${c}`, ...extraClears]);
      for (const [nr, nc] of [
        [r - 1, c],
        [r + 1, c],
        [r, c - 1],
        [r, c + 1],
      ]) {
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !grid[nr]?.[nc]?.blocked) {
          const nk = `${nr},${nc}`;
          extraClears.add(nk);
          localExcl.add(nk);
        }
      }
      for (const t of pickDroneTargets(1, localExcl)) {
        extraClears.add(`${t.r},${t.c}`);
      }
    } else if (cell.special === 'rainbow') {
      const topColors = new Set(getMostFrequentColors(opts.streak >= 2 ? 2 : 1));
      for (let rr = 0; rr < SIZE; rr++) {
        for (let cc = 0; cc < SIZE; cc++) {
          const ck = grid[rr][cc]?.kind;
          if (ck !== undefined && ck >= 0 && topColors.has(ck)) extraClears.add(`${rr},${cc}`);
        }
      }
    }
    grid[r][c] = null;
  }

  function applyGravity(): void {
    dropKeys.clear();
    for (let c = 0; c < SIZE; c++) {
      const activeRows: number[] = [];
      const surviving: Cell[] = [];
      for (let r = 0; r < SIZE; r++) {
        const cur = grid[r][c];
        if (cur?.blocked) continue;
        activeRows.push(r);
        if (cur) surviving.push(cur);
      }
      const missing = activeRows.length - surviving.length;
      const newTiles = Array.from({ length: missing }, () => randomTile());
      const combined = [...newTiles, ...surviving];
      for (let idx = 0; idx < activeRows.length; idx++) {
        const rr = activeRows[idx];
        grid[rr][c] = combined[idx];
        if (idx < missing) {
          dropKeys.add(`${rr},${c}`);
        }
      }
    }
  }

  function checkEndState(): void {
    if (phase !== 'playing') return;
    const wonGoals =
      collectedA >= goalNeedA &&
      collectedB >= goalNeedB &&
      cratesBroken >= crateTarget &&
      orbsCollected >= orbTarget &&
      iceBroken >= iceTarget &&
      chainsBroken >= chainTarget &&
      carpetCovered >= carpetTarget;
    if (wonGoals) {
      phase = 'won';
      lastEarnedPoints = computeEfficiencyPoints(movesUsed, maxMoves);
      audio.playLevelUp();
      opts.onWin(lastEarnedPoints);
      return;
    }
  }

  function collectClearsAndBuildVfx(
    initialSet: Set<string>,
    rainbowOrigin?: { r: number; c: number }
  ): { clearedSet: Set<string>; html: string; hasRainbow: boolean; hasSpecial: boolean; shake: boolean } {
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

      if (cell.kind < 0) continue;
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
    let hasRainbow = rainbows.length > 0;
    let shake = bombs.length > 0 || hasRainbow || drones.length > 0;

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
      parts.push(`<div class="m3-drone-target" style="left:${txPct}%;top:${tyPct}%">🎯</div>`);
      parts.push(`<div class="m3-drone-fly" style="left:${txPct}%;top:${tyPct}%">🚁</div>`);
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
    return { clearedSet, html: parts.join(''), hasRainbow, hasSpecial, shake };
  }

  async function resolveAllClears(
    initialSet: Set<string>,
    createdSpecials: { r: number; c: number; kind: number; special: SpecialKind }[] = [],
    rainbowOrigin?: { r: number; c: number }
  ): Promise<void> {
    busy = true;
    let toClear = new Set(initialSet);
    let firstPass = true;

    while (toClear.size > 0) {
      comboCount++;
      audio.playPop();

      // Phase A: Highlight matched tiles + show Rainbow beams / Rocket lasers / Bomb shockwaves
      const preview = collectClearsAndBuildVfx(toClear, firstPass ? rainbowOrigin : undefined);
      clearingKeys = preview.clearedSet;
      vfxHtml = preview.html;
      boardShake = preview.shake;
      render();
      await new Promise((r) => setTimeout(r, preview.hasRainbow ? 620 : preview.hasSpecial ? 540 : 320));

      // Phase B: Actually clear tiles, break adjacent crates, spawn specials & apply gravity
      clearingKeys = new Set();
      vfxHtml = '';
      boardShake = false;

      const extra = new Set<string>();
      const clearedSet = new Set<string>();
      const clearedColors = new Map<string, number>();
      const spreadCarpet =
        carpetTarget > 0 &&
        Array.from(toClear).some((k) => {
          const [rr, cc] = k.split(',').map(Number);
          return carpetGrid[rr]?.[cc] === true;
        });

      for (const key of toClear) {
        const [r, c] = key.split(',').map(Number);
        if (clearedSet.has(key)) continue;
        clearedSet.add(key);
        const cellKind = grid[r]?.[c]?.kind ?? -1;
        if (cellKind >= 0) clearedColors.set(key, cellKind);
        clearCell(r, c, extra);
      }

      while (extra.size > 0) {
        const batch = Array.from(extra);
        extra.clear();
        for (const key of batch) {
          if (clearedSet.has(key)) continue;
          clearedSet.add(key);
          const [r, c] = key.split(',').map(Number);
          const cellKind = grid[r]?.[c]?.kind ?? -1;
          if (cellKind >= 0) clearedColors.set(key, cellKind);
          clearCell(r, c, extra);
        }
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

      for (const key of clearedSet) {
        const [r, c] = key.split(',').map(Number);
        const matchColor = clearedColors.get(key);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr;
          const nc = c + dc;
          const adj = grid[nr]?.[nc];
          if (adj?.kind === -1) {
            const hp = (adj.crateHp ?? 1) - 1;
            if (hp > 0) {
              adj.crateHp = hp;
            } else {
              cratesBroken++;
              grid[nr][nc] = null;
            }
          } else if (adj?.kind === -3 && matchColor !== undefined && adj.orbColor === matchColor) {
            orbsCollected++;
            grid[nr][nc] = null;
          }
        }
      }

      spawnKeys.clear();
      if (firstPass) {
        for (const sp of createdSpecials) {
          if (!grid[sp.r][sp.c]?.blocked) {
            grid[sp.r][sp.c] = { kind: sp.kind, special: sp.special };
            spawnKeys.add(`${sp.r},${sp.c}`);
          }
        }
        if (createdSpecials.length > 0) {
          const spType = createdSpecials[0].special;
          if (spType === 'helicopter') showInfoBanner('🚁 Vznikl Dron! 2× klikni nebo spoj s pomocníkem');
          else if (spType === 'bomb') showInfoBanner('🧨 Vznikl Dynamit 5×5! 2× klikni nebo spoj');
          else if (spType === 'rainbow') showInfoBanner('🪩 Vznikla Discokoule! Prohoď s barvou nebo 2× klikni');
          else if (spType === 'rocket_h' || spType === 'rocket_v') showInfoBanner('🚀 Vznikla Raketa! 2× klikni nebo spoj');
        }
        firstPass = false;
      }

      applyGravity();
      render();
      await new Promise((r) => setTimeout(r, 175));

      const next = findMatches();
      toClear = next.cells;
      createdSpecials = next.specials;
    }

    dropKeys.clear();
    spawnKeys.clear();
    ensurePlayableBoard(true);
    busy = false;
    checkEndState();
    render();
  }

  async function trySwap(r1: number, c1: number, r2: number, c2: number): Promise<void> {
    if (busy || phase !== 'playing') return;
    const dist = Math.abs(r1 - r2) + Math.abs(c1 - c2);
    if (dist !== 1) return;

    const a = grid[r1][c1];
    const b = grid[r2][c2];
    if (!a || !b || a.blocked || b.blocked || a.kind < 0 || b.kind < 0 || a.chained || b.chained) return;

    grid[r1][c1] = b;
    grid[r2][c2] = a;
    comboCount = 0;

    // Rainbow / Disco Ball swap (with normal gem or another special)
    if (a.special === 'rainbow' || b.special === 'rainbow') {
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
      } else if (other.special !== 'none') {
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
      } else {
        const targetKind = other.kind;
        const extraColors = opts.streak >= 2 ? getMostFrequentColors(1, targetKind) : [];
        const targetSet = new Set<number>([targetKind, ...extraColors]);
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            const ck = grid[r][c]?.kind;
            if (ck !== undefined && ck >= 0 && targetSet.has(ck)) clearSet.add(`${r},${c}`);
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
      await resolveAllClears(clearSet);
      return;
    }

    // Single special swapped 1 tile onto any adjacent normal gem -> move & fire from new position!
    if (a.special !== 'none' || b.special !== 'none') {
      movesLeft--;
      movesUsed++;
      selected = null;
      const spR = a.special !== 'none' ? r2 : r1;
      const spC = a.special !== 'none' ? c2 : c1;
      const m = findMatches();
      const clearSet = new Set<string>([`${spR},${spC}`, ...m.cells]);
      await resolveAllClears(clearSet, m.specials);
      return;
    }

    const first = findMatches();
    if (first.cells.size === 0) {
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      audio.playError();
      render();
      return;
    }

    movesLeft--;
    movesUsed++;
    selected = null;
    await resolveAllClears(first.cells, first.specials);
  }

  async function applyActiveTool(r: number, c: number): Promise<void> {
    const cell = grid[r]?.[c];
    if (!cell || cell.blocked || !activeTool || busy || phase !== 'playing') return;

    const clearSet = new Set<string>();
    if (activeTool === 'hammer' && boosters.hammer > 0) {
      boosters.hammer--;
      clearSet.add(`${r},${c}`);
    } else if (activeTool === 'row' && boosters.row > 0) {
      boosters.row--;
      for (let cc = 0; cc < SIZE; cc++) clearSet.add(`${r},${cc}`);
    } else if (activeTool === 'col' && boosters.col > 0) {
      boosters.col--;
      for (let rr = 0; rr < SIZE; rr++) clearSet.add(`${rr},${c}`);
    }
    activeTool = null;
    if (clearSet.size > 0) {
      comboCount = 0;
      await resolveAllClears(clearSet);
    }
  }

  function shuffleBoard(): void {
    if (busy || phase !== 'playing' || boosters.shuffle <= 0) return;
    boosters.shuffle--;
    autoReshuffleBoard(false);
    audio.playChime();
    render();
  }

  function render(): void {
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
        <div class="ts-modal m3-modal ts-modal-fullscreen">
          <div class="modal-head">
            <h3>🧩 Kostičky — Level ${currentLevel}</h3>
            <button class="modal-close" id="m3-close">✕</button>
          </div>
          <div class="m3-launch-card">
            <div class="m3-launch-sub">Série výher: 🔥 ${opts.streak} • Tahy: ${maxMoves} • 🪙 ${playerCoins}</div>
            <div class="m3-launch-goals">
              <div class="m3-goal-chip">${visA.svg} <span>${goalNeedA}×</span></div>
              <div class="m3-goal-chip">${visB.svg} <span>${goalNeedB}×</span></div>
              ${crateTarget > 0 ? `<div class="m3-goal-chip"><img src="./sprites/m3_crate.png" class="m3-crate-mini" alt="Bedna"/> <span>${crateTarget}×</span></div>` : ''}
            </div>
            <div class="m3-launch-label">🎁 Zdarma na start: <strong>🎲 Náhodný bonus</strong></div>
            <div class="m3-launch-label">Dokup si další pomocníky na start (volitelné):</div>
            <div class="m3-launch-boosters">
              ${(['helicopter', 'rocket_h', 'bomb', 'rainbow'] as StartBooster[])
                .map((sb) => {
                  const active = selectedPaidBoosters.has(sb);
                  const price = BOOSTER_PRICES[sb];
                  const curSpent = Array.from(selectedPaidBoosters).reduce((s, k) => s + BOOSTER_PRICES[k], 0);
                  const canAfford = active || playerCoins - curSpent >= price;
                  const icon = sb === 'helicopter' ? '🚁' : sb === 'rocket_h' ? '🚀' : sb === 'bomb' ? '🧨' : '🪩';
                  const name = sb === 'helicopter' ? 'Dron' : sb === 'rocket_h' ? 'Raketa' : sb === 'bomb' ? 'Dynamit' : 'Discokoule';
                  return `<button class="m3-booster-btn ${active ? 'active' : ''}" data-sb="${sb}" ${!canAfford ? 'disabled' : ''}>${icon}<span>${name}</span><em>${price}🪙</em></button>`;
                })
                .join('')}
            </div>
            <div class="m3-powerup-legend">Posuň pomocníka o 1 pole pro odpal • spoj 2 = Mega kombo</div>
            <button class="btn-primary m3-play-big" id="m3-start-btn">HRÁT LEVEL ${currentLevel}</button>
          </div>
        </div>
      `;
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

    const selectedCell = selected ? grid[selected.r]?.[selected.c] : null;
    const activeSpecialTip =
      selectedCell && selectedCell.special !== 'none' ? SPECIAL_TIPS[selectedCell.special] : '';

    container.classList.remove('hidden');
    container.innerHTML = `
      <div class="ts-modal m3-modal ts-modal-fullscreen">
        <div class="modal-head">
          <h3>🧩 Kostičky — Level ${currentLevel}</h3>
          <button class="modal-close" id="m3-close">✕</button>
        </div>
        <div class="m3-arena">
          <div class="m3-side-left">
            <div class="m3-moves-box ${movesLeft <= 0 ? 'overtime' : movesLeft <= 5 ? 'low' : ''}">
              <span class="m3-moves-lbl">${movesLeft > 0 ? 'TAHY' : 'PŘESČAS'}</span>
              <strong>${movesLeft > 0 ? movesLeft : `+${Math.abs(movesLeft)}`}</strong>
              <span class="m3-pts-pill">🏅 +${livePts} b</span>
            </div>
            <div class="m3-goals-col">
              <div class="m3-goal-row">${visA.svg} <strong>${remA === 0 ? '✅' : remA}</strong></div>
              <div class="m3-goal-row">${visB.svg} <strong>${remB === 0 ? '✅' : remB}</strong></div>
              ${orbTarget > 0 ? `<div class="m3-goal-row"><span>🔮</span> <strong>${remOrbs === 0 ? '✅' : remOrbs}</strong></div>` : ''}
              ${crateTarget > 0 ? `<div class="m3-goal-row"><img src="./sprites/m3_crate.png" class="m3-crate-mini" alt="Bedna"/> <strong>${remCrates === 0 ? '✅' : remCrates}</strong></div>` : ''}
              ${iceTarget > 0 ? `<div class="m3-goal-row"><span>🧊</span> <strong>${remIce === 0 ? '✅' : remIce}</strong></div>` : ''}
              ${chainTarget > 0 ? `<div class="m3-goal-row"><span>⛓️</span> <strong>${remChains === 0 ? '✅' : remChains}</strong></div>` : ''}
              ${carpetTarget > 0 ? `<div class="m3-goal-row"><span>🌿</span> <strong>${remCarpet === 0 ? '✅' : remCarpet}</strong></div>` : ''}
            </div>
          </div>

          <div class="m3-board-wrap">
            ${comboCount > 1 ? `<div class="m3-combo-banner">COMBO ×${comboCount}!</div>` : ''}
            ${reshuffleBanner ? `<div class="m3-reshuffle-banner">${reshuffleBanner}</div>` : ''}
            ${infoBanner ? `<div class="m3-info-banner">${infoBanner}</div>` : ''}
            ${activeSpecialTip ? `<div class="m3-tip-bar">${activeSpecialTip}</div>` : ''}
            <div class="m3-wood-frame">
              <div class="m3-vfx-layer">${vfxHtml}</div>
              <div class="m3-board ${boardShake ? 'm3-shake' : ''}" id="m3-board" style="--m3-cols:${SIZE}">
                ${grid
                  .map((row, r) =>
                    row
                      .map((cell, c) => {
                        if (!cell || cell.blocked) return `<div class="m3-void"></div>`;
                        const key = `${r},${c}`;
                        const isSel = selected && selected.r === r && selected.c === c;
                        const isClr = clearingKeys.has(key);
                        const isDrop = dropKeys.has(key);
                        const isHint = hintKeys.has(key);
                        const slotParity = (r + c) % 2 === 0 ? 'm3-slot-a' : 'm3-slot-b';
                        const hasCarpet = carpetGrid[r]?.[c] ? 'm3-carpet' : '';
                        if (cell.kind === -1) {
                          const hpClass = (cell.crateHp ?? 1) > 1 ? 'crate-2' : '';
                          return `<button class="m3-cell ${slotParity} crate ${hpClass} ${hasCarpet} ${isSel ? 'sel' : ''} ${isClr ? 'm3-clearing' : ''}" data-r="${r}" data-c="${c}"><img src="./sprites/m3_crate.png" class="m3-crate-img" alt="Bedna" draggable="false" />${(cell.crateHp ?? 1) > 1 ? '<em class="m3-sp">2</em>' : ''}</button>`;
                        }
                        if (cell.kind === -3) {
                          const orbVis = TILE_VISUALS[cell.orbColor ?? 0];
                          return `<button class="m3-cell ${slotParity} m3-orb ${hasCarpet} ${isClr ? 'm3-clearing' : ''}" style="background:${orbVis.bg}" data-r="${r}" data-c="${c}" title="Spáruj stejnou barvu vedle koule">${orbVis.svg}<span class="m3-orb-ring"></span></button>`;
                        }
                        const vis = TILE_VISUALS[cell.kind];
                        const isSpecial = cell.special !== 'none';
                        const isRainbow = cell.special === 'rainbow';
                        const isSpawn = spawnKeys.has(key);
                        const iceClass = cell.ice ? `m3-ice-${cell.ice}` : '';
                        const chainClass = cell.chained ? 'm3-chained' : '';
                        const spVisual = cell.special !== 'none' ? SPECIAL_VISUALS[cell.special] : null;
                        return `
                          <button class="m3-cell ${slotParity} ${hasCarpet} ${iceClass} ${chainClass} ${isSel ? 'sel' : ''} ${isHint ? 'm3-hint' : ''} ${isSpecial ? `special m3-special-tile m3-sp-${cell.special}` : ''} ${isRainbow ? 'rainbow' : ''} ${isClr ? 'm3-clearing' : ''} ${isDrop ? 'm3-drop' : ''} ${isSpawn ? 'm3-spawn-pop' : ''}" style="background:${spVisual ? spVisual.bg : vis.bg}" data-r="${r}" data-c="${c}">
                            ${spVisual ? spVisual.svg : vis.svg}
                            ${cell.chained ? '<em class="m3-chain-badge">⛓️</em>' : ''}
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
            <button class="m3-booster-btn ${activeTool === 'hammer' ? 'active' : ''}" id="bst-hammer" ${boosters.hammer <= 0 ? 'disabled' : ''}>
              🔨<span>Kladivo</span><em>${boosters.hammer}</em>
            </button>
            <button class="m3-booster-btn ${activeTool === 'row' ? 'active' : ''}" id="bst-row" ${boosters.row <= 0 ? 'disabled' : ''}>
              ↔️<span>Řádek</span><em>${boosters.row}</em>
            </button>
            <button class="m3-booster-btn ${activeTool === 'col' ? 'active' : ''}" id="bst-col" ${boosters.col <= 0 ? 'disabled' : ''}>
              ↕️<span>Sloupec</span><em>${boosters.col}</em>
            </button>
            <button class="m3-booster-btn" id="bst-shuffle" ${boosters.shuffle <= 0 ? 'disabled' : ''}>
              🔀<span>Míchat</span><em>${boosters.shuffle}</em>
            </button>
          </div>
        </div>

        ${
          phase === 'won'
            ? `<div class="m3-result-overlay">
                <div class="m3-result win">
                  <div class="m3-result-crown">🏆</div>
                  <h4>Level ${currentLevel} dokončen!</h4>
                  <div class="m3-result-pts">🏅 +${lastEarnedPoints} bodů výzev</div>
                  <div class="modal-actions-row">
                    <button class="btn-primary m3-result-cta" id="m3-next">Další level ▶</button>
                    <button class="btn-secondary btn-sm" id="m3-done">Zpět do města</button>
                  </div>
                </div>
              </div>`
            : phase === 'lost'
            ? `<div class="m3-result-overlay">
                <div class="m3-result lose">
                  <div class="m3-result-crown">⏳</div>
                  <h4>Došly tahy!</h4>
                  <div class="modal-actions-row">
                    ${opts.tcash >= 5 ? `<button class="btn-primary m3-result-cta" id="m3-buy-moves">+5 tahů (5 💵)</button>` : ''}
                    <button class="btn-secondary btn-sm" id="m3-retry">Zkusit znovu</button>
                  </div>
                </div>
              </div>`
            : ''
        }
      </div>
    `;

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
      currentLevel++;
      phase = 'launch';
      render();
    });

    container.querySelector('#m3-retry')?.addEventListener('click', () => {
      phase = 'launch';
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

    container.querySelector('#bst-hammer')?.addEventListener('click', () => {
      audio.playPop();
      activeTool = activeTool === 'hammer' ? null : 'hammer';
      render();
    });
    container.querySelector('#bst-row')?.addEventListener('click', () => {
      audio.playPop();
      activeTool = activeTool === 'row' ? null : 'row';
      render();
    });
    container.querySelector('#bst-col')?.addEventListener('click', () => {
      audio.playPop();
      activeTool = activeTool === 'col' ? null : 'col';
      render();
    });
    container.querySelector('#bst-shuffle')?.addEventListener('click', shuffleBoard);

    const board = container.querySelector<HTMLElement>('#m3-board');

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
      if (busy || phase !== 'playing') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.m3-cell');
      if (!btn) return;
      const r = Number(btn.dataset.r);
      const c = Number(btn.dataset.c);
      if (activeTool) {
        void applyActiveTool(r, c);
        return;
      }
      const cur = grid[r]?.[c];
      if (!cur || cur.blocked || cur.kind < 0 || cur.chained) {
        if (cur?.chained) audio.playError();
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
      const movable = Boolean(nCell && !nCell.blocked && nCell.kind >= 0);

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
          if (nCell && !nCell.blocked && nCell.kind >= 0) {
            void trySwap(start.r, start.c, tr, tc);
          }
        }
        return;
      }

      const r = start.r;
      const c = start.c;
      const cur = grid[r]?.[c];
      if (!cur || cur.blocked || cur.kind < 0 || cur.chained) {
        if (cur?.chained) audio.playError();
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
          void resolveAllClears(new Set([`${r},${c}`]), [], cur.special === 'rainbow' ? { r, c } : undefined);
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
    };

    board?.addEventListener('pointerup', handlePointerEnd);
    board?.addEventListener('pointercancel', handlePointerEnd);
  }

  render();
}
