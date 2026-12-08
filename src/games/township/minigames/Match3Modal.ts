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

type SpecialKind = 'none' | 'rocket' | 'bomb';

interface Cell {
  kind: number;
  special: SpecialKind;
}

export interface Match3Options {
  level: number;
  streak: number;
  eraIcons?: string[];
  tcash: number;
  onSpendTcash: (amount: number) => boolean;
  onWin: () => void;
  onClose: () => void;
}

export function openMatch3Modal(container: HTMLElement, opts: Match3Options): void {
  const SIZE = 8;
  const numColors = opts.level >= 4 ? 6 : 5;
  const maxMoves = Math.max(16, 24 - Math.floor(opts.level / 3));
  const goalTypeA = opts.level % numColors;
  const goalTypeB = (opts.level + 2) % numColors;
  const goalNeedA = 14 + opts.level * 4;
  const goalNeedB = 12 + opts.level * 3;
  const crateTarget = opts.level >= 2 ? Math.min(8, 2 + opts.level) : 0;

  let movesLeft = maxMoves;
  let collectedA = 0;
  let collectedB = 0;
  let cratesBroken = 0;
  let selected: { r: number; c: number } | null = null;
  let busy = false;
  let finished = false;
  let dragStart: { r: number; c: number; x: number; y: number } | null = null;

  const grid: (Cell | null)[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => null)
  );

  function randomTile(): Cell {
    return { kind: Math.floor(Math.random() * numColors), special: 'none' };
  }

  function initBoard(): void {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        let cell = randomTile();
        while (
          (c >= 2 && grid[r][c - 1]?.kind === cell.kind && grid[r][c - 2]?.kind === cell.kind) ||
          (r >= 2 && grid[r - 1][c]?.kind === cell.kind && grid[r - 2][c]?.kind === cell.kind)
        ) {
          cell = randomTile();
        }
        grid[r][c] = cell;
      }
    }
    let placed = 0;
    while (placed < crateTarget) {
      const rr = 2 + Math.floor(Math.random() * (SIZE - 3));
      const cc = 1 + Math.floor(Math.random() * (SIZE - 2));
      if (grid[rr][cc]?.kind !== -1) {
        grid[rr][cc] = { kind: -1, special: 'none' };
        placed++;
      }
    }
  }

  function findMatches(): { cells: Set<string>; specials: { r: number; c: number; kind: number; special: SpecialKind }[] } {
    const matched = new Set<string>();
    const specials: { r: number; c: number; kind: number; special: SpecialKind }[] = [];

    for (let r = 0; r < SIZE; r++) {
      let run = 1;
      for (let c = 1; c <= SIZE; c++) {
        const cur = c < SIZE ? grid[r][c] : null;
        const prev = grid[r][c - 1];
        if (cur && prev && cur.kind >= 0 && cur.kind === prev.kind) {
          run++;
        } else {
          if (run >= 3 && prev && prev.kind >= 0) {
            for (let k = c - run; k < c; k++) matched.add(`${r},${k}`);
            if (run === 4) specials.push({ r, c: c - 2, kind: prev.kind, special: 'rocket' });
            if (run >= 5) specials.push({ r, c: c - 3, kind: prev.kind, special: 'bomb' });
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
        if (cur && prev && cur.kind >= 0 && cur.kind === prev.kind) {
          run++;
        } else {
          if (run >= 3 && prev && prev.kind >= 0) {
            for (let k = r - run; k < r; k++) matched.add(`${k},${c}`);
            if (run === 4) specials.push({ r: r - 2, c, kind: prev.kind, special: 'rocket' });
            if (run >= 5) specials.push({ r: r - 3, c, kind: prev.kind, special: 'bomb' });
          }
          run = 1;
        }
      }
    }

    return { cells: matched, specials };
  }

  function clearCell(r: number, c: number, extraClears: Set<string>): void {
    const cell = grid[r]?.[c];
    if (!cell) return;
    if (cell.kind === -1) {
      cratesBroken++;
      grid[r][c] = null;
      return;
    }
    if (cell.kind === goalTypeA) collectedA++;
    if (cell.kind === goalTypeB) collectedB++;

    if (cell.special === 'rocket') {
      for (let i = 0; i < SIZE; i++) {
        extraClears.add(`${r},${i}`);
        extraClears.add(`${i},${c}`);
      }
    } else if (cell.special === 'bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (r + dr >= 0 && r + dr < SIZE && c + dc >= 0 && c + dc < SIZE) {
            extraClears.add(`${r + dr},${c + dc}`);
          }
        }
      }
    }
    grid[r][c] = null;
  }

  function applyGravity(): void {
    for (let c = 0; c < SIZE; c++) {
      let writeR = SIZE - 1;
      for (let r = SIZE - 1; r >= 0; r--) {
        if (grid[r][c] !== null) {
          grid[writeR][c] = grid[r][c];
          if (writeR !== r) grid[r][c] = null;
          writeR--;
        }
      }
      for (let r = writeR; r >= 0; r--) {
        grid[r][c] = randomTile();
      }
    }
  }

  function isGoalMet(): boolean {
    return collectedA >= goalNeedA && collectedB >= goalNeedB && cratesBroken >= crateTarget;
  }

  async function resolveBoard(): Promise<void> {
    busy = true;
    while (true) {
      const { cells, specials } = findMatches();
      if (cells.size === 0) break;

      audio.playPop();
      const extra = new Set<string>();
      const crateHits = new Set<string>();

      for (const key of cells) {
        const [r, c] = key.split(',').map(Number);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (grid[nr]?.[nc]?.kind === -1) crateHits.add(`${nr},${nc}`);
        }
        clearCell(r, c, extra);
      }
      for (const key of extra) {
        const [r, c] = key.split(',').map(Number);
        clearCell(r, c, new Set());
      }
      for (const key of crateHits) {
        const [r, c] = key.split(',').map(Number);
        clearCell(r, c, new Set());
      }
      for (const sp of specials) {
        grid[sp.r][sp.c] = { kind: sp.kind, special: sp.special };
      }

      applyGravity();
      render();
      await new Promise((res) => setTimeout(res, 180));
    }

    busy = false;
    if (isGoalMet() && !finished) {
      finished = true;
      audio.playLevelUp();
      opts.onWin();
      render();
      return;
    }
    if (movesLeft <= 0 && !finished) {
      render();
    }
  }

  async function trySwap(r1: number, c1: number, r2: number, c2: number): Promise<void> {
    if (busy || finished || movesLeft <= 0) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    const a = grid[r1][c1];
    const b = grid[r2][c2];
    if (!a || !b || a.kind === -1 || b.kind === -1) return;

    grid[r1][c1] = b;
    grid[r2][c2] = a;

    if (a.special !== 'none' || b.special !== 'none') {
      movesLeft--;
      const extra = new Set<string>();
      if (a.special !== 'none') clearCell(r2, c2, extra);
      if (b.special !== 'none') clearCell(r1, c1, extra);
      for (const k of extra) {
        const [rr, cc] = k.split(',').map(Number);
        clearCell(rr, cc, new Set());
      }
      applyGravity();
      render();
      await resolveBoard();
      return;
    }

    const { cells } = findMatches();
    if (cells.size === 0) {
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      audio.playError();
      render();
      return;
    }

    movesLeft--;
    render();
    await resolveBoard();
  }

  function render(): void {
    const tA = TILE_VISUALS[goalTypeA];
    const tB = TILE_VISUALS[goalTypeB];
    const won = isGoalMet();
    const lost = movesLeft <= 0 && !won;

    container.classList.remove('hidden');
    container.innerHTML = `
      <div class="ts-modal">
        <div class="modal-head">
          <h3>🧩 Kostičky — Úroveň ${opts.level} ${opts.streak >= 2 ? `<small>🔥 Série ×${opts.streak}</small>` : ''}</h3>
          <button class="modal-close" id="m3-close">✕</button>
        </div>

        <div class="m3-hud">
          <div class="m3-goals">
            <span class="m3-goal-chip">${tA.svg} ${Math.min(collectedA, goalNeedA)}/${goalNeedA}</span>
            <span class="m3-goal-chip">${tB.svg} ${Math.min(collectedB, goalNeedB)}/${goalNeedB}</span>
            ${crateTarget > 0 ? `<span class="m3-goal-chip"><img src="./sprites/m3_crate.png" class="m3-crate-mini" alt="Bedna" /> ${Math.min(cratesBroken, crateTarget)}/${crateTarget}</span>` : ''}
          </div>
          <div class="m3-moves ${movesLeft <= 4 ? 'low' : ''}">Tahů: <strong>${movesLeft}</strong></div>
        </div>

        <div class="m3-board m3-wood-frame" id="m3-board">
          ${grid
            .map((row, r) =>
              row
                .map((cell, c) => {
                  const isSel = selected?.r === r && selected?.c === c;
                  if (!cell || cell.kind === -1) {
                    return `<button class="m3-cell crate" data-r="${r}" data-c="${c}"><img src="./sprites/m3_crate.png" class="m3-crate-img" alt="Bedna" /></button>`;
                  }
                  const tv = TILE_VISUALS[cell.kind];
                  const badge = cell.special === 'rocket' ? '🚀' : cell.special === 'bomb' ? '💣' : '';
                  return `
                    <button
                      class="m3-cell ${isSel ? 'sel' : ''} ${cell.special !== 'none' ? 'special' : ''}"
                      data-r="${r}"
                      data-c="${c}"
                      style="background:${tv.bg}"
                    >
                      ${tv.svg}
                      ${badge ? `<em class="m3-sp">${badge}</em>` : ''}
                    </button>
                  `;
                })
                .join('')
            )
            .join('')}
        </div>

        ${
          won
            ? `
              <div class="m3-result win">
                <strong>🎉 Úroveň ${opts.level} splněna!</strong>
                <button class="btn-primary btn-sm" id="m3-done">Pokračovat do města</button>
              </div>
            `
            : lost
            ? `
              <div class="m3-result lose">
                <strong>Došly tahy!</strong>
                <div class="modal-actions-row" style="margin-top:8px">
                  <button class="btn-primary btn-sm" id="m3-extra">+5 tahů (5 💵)</button>
                  <button class="btn-secondary btn-sm" id="m3-retry">Zkusit znovu</button>
                </div>
              </div>
            `
            : `<p class="muted" style="margin:8px 0 0;text-align:center">Spoj 3+ stejné nebo 4 pro 🚀 / 5 pro 💣. Táhni nebo klikni.</p>`
        }
      </div>
    `;

    container.querySelector('#m3-close')?.addEventListener('click', () => opts.onClose());
    container.querySelector('#m3-done')?.addEventListener('click', () => opts.onClose());
    container.querySelector('#m3-retry')?.addEventListener('click', () => {
      movesLeft = maxMoves;
      collectedA = 0;
      collectedB = 0;
      cratesBroken = 0;
      finished = false;
      selected = null;
      initBoard();
      render();
    });
    container.querySelector('#m3-extra')?.addEventListener('click', () => {
      if (opts.onSpendTcash(5)) {
        movesLeft += 5;
        audio.playChime();
        render();
      } else {
        audio.playError();
      }
    });

    const board = container.querySelector('#m3-board');
    board?.addEventListener('pointerdown', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-r]');
      if (!btn) return;
      const r = Number(btn.dataset.r);
      const c = Number(btn.dataset.c);
      dragStart = { r, c, x: (e as PointerEvent).clientX, y: (e as PointerEvent).clientY };
    });

    board?.addEventListener('pointermove', (e) => {
      if (!dragStart || busy || finished) return;
      const dx = (e as PointerEvent).clientX - dragStart.x;
      const dy = (e as PointerEvent).clientY - dragStart.y;
      if (Math.hypot(dx, dy) < 22) return;
      const { r, c } = dragStart;
      dragStart = null;
      selected = null;
      if (Math.abs(dx) > Math.abs(dy)) {
        void trySwap(r, c, r, c + (dx > 0 ? 1 : -1));
      } else {
        void trySwap(r, c, r + (dy > 0 ? 1 : -1), c);
      }
    });

    board?.addEventListener('pointerup', (e) => {
      if (!dragStart) return;
      const { r, c } = dragStart;
      dragStart = null;
      if (busy || finished) return;
      if (!selected) {
        selected = { r, c };
        render();
      } else if (selected.r === r && selected.c === c) {
        selected = null;
        render();
      } else {
        const prev = selected;
        selected = null;
        void trySwap(prev.r, prev.c, r, c);
      }
      void e;
    });
  }

  initBoard();
  render();
}
