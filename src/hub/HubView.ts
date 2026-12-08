export interface HubOptions {
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export function renderHubView(
  container: HTMLElement,
  onLaunchGame: (gameId: 'township') => void,
  opts?: HubOptions
): void {
  container.innerHTML = `
    <div class="hub-page">
      <header class="hub-header">
        <div class="hub-badge">PWA • PC + iPhone • 0 Kč</div>
        <h1>Alešovy Hry</h1>
        <p class="hub-subtitle">
          Vlastní herní portál bez reklam, bez paywallů a bez utrácení za prémiovou měnu.
        </p>
        ${
          opts?.canInstallPwa
            ? `<button class="btn-primary hub-install-btn" id="btn-install-pwa">📲 Nainstalovat jako aplikaci (PC / Chrome)</button>`
            : ''
        }
      </header>

      <main class="hub-grid">
        <article class="game-card active-card">
          <div class="game-card-top">
            <span class="game-emoji">🏘️</span>
            <span class="status-pill ready">Hra #1 • Aktivní</span>
          </div>
          <h2>Alešov: Město • Kostičky • Vojáci</h2>
          <p>
            Spojený svět bez reklam a mikrotransakcí: stavěj izometrické město a farmu,
            vydělávej skládáním kostiček (Match-3), dobývej vlny přes multiplikátorové brány
            a plň denní i týdenní eventy!
          </p>
          <ul class="feature-list">
            <li>🏘️ Farma, zvířata, továrny, vrtulník, vlak, trh a vylepšování</li>
            <li>🧩 Skládání kostiček (rakety, bomby, bedny, rostoucí obtížnost)</li>
            <li>⚔️ Vojáci &amp; Brány (multiplikátory, střelba, bossové) + ☁️ GitHub Cloud Save</li>
          </ul>
          <button class="btn-primary hub-play-btn" id="play-township">
            Hrát Alešov (3 v 1)
          </button>
        </article>

        <article class="game-card coming-card">
          <div class="game-card-top">
            <span class="game-emoji">🚜</span>
            <span class="status-pill soon">Hra #2 • Připravuje se</span>
          </div>
          <h2>Farmland: Ostrovní Farma</h2>
          <p>
            Akční farmaření s joystickem: běhej panáčkem po ostrově, automatická sklizeň na dotek,
            stohy úrody na zádech, stánky na prodej a odemykání nových ostrovů.
          </p>
          <ul class="feature-list">
            <li>🕹️ Virtuální joystick + WASD</li>
            <li>🐮 Krávy, ovce, rybaření, pomocníci</li>
            <li>🏝️ Rozšiřování ostrovů bez reklam</li>
          </ul>
          <button class="btn-secondary" disabled>Připravuje se — Hra #2</button>
        </article>

        <article class="game-card coming-card">
          <div class="game-card-top">
            <span class="game-emoji">⚔️</span>
            <span class="status-pill soon">Hra #3 • Připravuje se</span>
          </div>
          <h2>Top War: Multiplikátor &amp; Základna</h2>
          <p>
            Kombinace merge základny a akční běhačky s panáčkem: probíhej modrými a červenými branami
            (×2, +15, ÷2), sbírej armádu, nič vlny vojáků a vylepšuj jednotky na mapě.
          </p>
          <ul class="feature-list">
            <li>🚪 Taktické multiplikátorové brány</li>
            <li>🪖 Merge jednotek na mřížce základny</li>
            <li>💥 Bossové a vlny nepřátel</li>
          </ul>
          <button class="btn-secondary" disabled>Připravuje se — Hra #3</button>
        </article>
      </main>

      <footer class="hub-footer">
        <p>
          <strong>Instalace na iPhone (Chrome / Safari):</strong> Otevři stránku → klepni na
          <em>Sdílet</em> (ikona čtverečku se šipkou) → <em>Přidat na plochu</em>. Na PC v Chrome klikni na ikonu instalace v adresním řádku.
        </p>
      </footer>
    </div>
  `;

  const installBtn = container.querySelector<HTMLButtonElement>('#btn-install-pwa');
  installBtn?.addEventListener('click', () => opts?.onInstallPwa());

  const btn = container.querySelector<HTMLButtonElement>('#play-township');
  btn?.addEventListener('click', () => onLaunchGame('township'));
}
