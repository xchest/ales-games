import './styles/main.css';
import { renderHubView } from './hub/HubView';
import { TownshipApp } from './games/township/ui/TownshipApp';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const appEl = document.querySelector<HTMLElement>('#app')!;
let activeTownship: TownshipApp | null = null;
let deferredPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
  if (!activeTownship) {
    navigate();
  }
});

function registerSw(): void {
  if ('serviceWorker' in navigator) {
    let controller = navigator.serviceWorker.controller;
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const previous = controller;
      controller = navigator.serviceWorker.controller;
      // The first installation claims the already loaded game. Only replacing an
      // existing worker needs a refresh to pick up the newer app version.
      if (!previous || !controller || previous === controller || refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      void navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => undefined))
        .catch(() => {
          // SW registration optional in dev
        });
    });
  }
}

function navigate(): void {
  const hash = window.location.hash || '#hub';
  if (activeTownship) {
    activeTownship.destroy();
    activeTownship = null;
  }

  if (hash === '#township' || hash === '#match3' || hash === '#runner' || hash === '#runner-3' || hash === '#farmland' || hash === '#defense') {
    const initialModal =
      hash === '#match3'
        ? 'match3'
        : hash === '#runner-3'
        ? 'runner-3'
        : hash === '#runner'
        ? 'runner'
        : hash === '#farmland'
        ? 'farmland'
        : hash === '#defense'
        ? 'defense'
        : undefined;
    activeTownship = new TownshipApp(
      appEl,
      () => {
        window.location.hash = '#hub';
      },
      initialModal
    );
  } else {
    renderHubView(
      appEl,
      (target) => {
        window.location.hash = `#${target}`;
      },
      {
        canInstallPwa: deferredPrompt !== null,
        onInstallPwa: async () => {
          if (!deferredPrompt) return;
          await deferredPrompt.prompt();
          await deferredPrompt.userChoice;
          deferredPrompt = null;
          navigate();
        },
      }
    );
  }
}

window.addEventListener('hashchange', navigate);
registerSw();
navigate();
