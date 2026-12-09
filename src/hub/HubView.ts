import { audio } from '../shared/audio';
import { loadLocalSave } from '../shared/save';
import { getEra } from '../games/township/data/eras';
import { TOWNSHIP_SAVE_KEY, TOWNSHIP_SAVE_VERSION } from '../games/township/state/engine';
import type { TownshipState } from '../games/township/state/types';

export type LaunchTarget = 'township' | 'match3' | 'runner' | 'farmland' | 'defense';

export interface HubOptions {
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

function readProgressLabel(): string {
  try {
    const saved = loadLocalSave<TownshipState>(TOWNSHIP_SAVE_KEY, TOWNSHIP_SAVE_VERSION);
    if (!saved) return '✨ Nové dobrodružství';
    const era = getEra(saved.eraIndex ?? 0);
    const pts = Math.round((saved.challengePoints ?? 0) * 100) / 100;
    return `${era.monumentIcon} ${era.name} • Lvl ${saved.level ?? 1} • 🪙 ${saved.coins ?? 0} • 🏅 ${pts} b`;
  } catch {
    return '✨ Nové dobrodružství';
  }
}

export function renderHubView(
  container: HTMLElement,
  onLaunchGame: (target: LaunchTarget) => void,
  opts?: HubOptions
): void {
  const progressText = readProgressLabel();

  container.innerHTML = `
    <div class="splash-page" id="splash-page">
      <div class="splash-bg" style="background-image:url('./sprites/hero_splash.jpg')"></div>
      <div class="splash-vignette"></div>
      <div class="splash-particles" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span><span></span>
      </div>

      <header class="splash-topbar">
        <div class="splash-progress-pill">${progressText}</div>
        <div class="splash-top-actions">
          ${
            opts?.canInstallPwa
              ? `<button class="splash-chip-btn" id="btn-install-pwa">📲 Instalovat</button>`
              : ''
          }
          <button class="splash-chip-btn" id="btn-ios-hint" title="Instalace na iPhone">? iPhone</button>
        </div>
      </header>

      <div class="splash-ios-popover hidden" id="splash-ios-popover">
        <strong>Instalace na iPhone (Safari / Chrome):</strong>
        <span>Klepni na <em>Sdílet</em> (čtvereček se šipkou) → <em>Přidat na plochu</em>.</span>
      </div>

      <main class="splash-hero">
        <div class="splash-emblem">
          <div class="splash-badge">0 Kč • BEZ REKLAM • PC + iPHONE</div>
          <h1 class="splash-title">CHRONOTOWN</h1>
          <div class="splash-tagline">MĚSTO • KOSTIČKY • VOJÁCI • OBRANA</div>
        </div>
      </main>

      <footer class="splash-cta-wrap">
        <button class="splash-play-btn" id="play-township">
          <span class="splash-play-icon">▶</span>
          <span>HRÁT</span>
        </button>

        <div class="splash-quick-row">
          <button class="splash-quick-pill" data-go="township">🏘️ Město</button>
          <button class="splash-quick-pill" data-go="match3">🧩 Kostičky</button>
          <button class="splash-quick-pill" data-go="runner">⚔️ Vojáci</button>
          <button class="splash-quick-pill" data-go="defense">🛡️ Obrana</button>
        </div>
      </footer>
    </div>
  `;

  const splashEl = container.querySelector<HTMLElement>('#splash-page');
  const launchWithTransition = (target: LaunchTarget): void => {
    audio.playChime();
    splashEl?.classList.add('splash-leaving');
    window.setTimeout(() => {
      onLaunchGame(target);
    }, 220);
  };

  container.querySelector<HTMLButtonElement>('#btn-install-pwa')?.addEventListener('click', () => opts?.onInstallPwa());

  const iosPopover = container.querySelector<HTMLElement>('#splash-ios-popover');
  container.querySelector<HTMLButtonElement>('#btn-ios-hint')?.addEventListener('click', () => {
    audio.playPop();
    iosPopover?.classList.toggle('hidden');
  });

  container.querySelector<HTMLButtonElement>('#play-township')?.addEventListener('click', () => {
    launchWithTransition('township');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = (btn.dataset.go as LaunchTarget) || 'township';
      launchWithTransition(target);
    });
  });
}
