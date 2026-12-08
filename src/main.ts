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
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {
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

  if (hash === '#township') {
    activeTownship = new TownshipApp(appEl, () => {
      window.location.hash = '#hub';
    });
  } else {
    renderHubView(
      appEl,
      (gameId) => {
        window.location.hash = `#${gameId}`;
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
