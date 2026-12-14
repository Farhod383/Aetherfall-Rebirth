import './style.css';
import { Game } from './core/Game.js';
import { Assets } from './assets/AssetManager.js';
import { initLOD } from './assets/lod.js';

// Boot: stream every model/texture (with a progress bar), build the world,
// then show the title menu.
async function boot() {
  const box = document.getElementById('loading');
  if (box) box.innerHTML = '<h1>AETHERFALL</h1><div class="lb"><i></i></div><div class="muted">Modellar va teksturalar yuklanmoqda... 0%</div>';
  const bar = box?.querySelector('.lb i'), txt = box?.querySelector('.muted');
  try {
    await initLOD();
    await Assets.loadAll((k) => {
      if (bar) bar.style.width = Math.round(k * 100) + '%';
      if (txt) txt.textContent = `Modellar va teksturalar yuklanmoqda... ${Math.round(k * 100)}%`;
    });
    if (txt) txt.textContent = 'Dunyo qurilmoqda...';
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
    const game = new Game(document.getElementById('game'));
    box?.remove();
    if (Assets.failed?.length) console.warn('Yuklanmagan assetlar:', Assets.failed);
    if (sessionStorage.getItem('aetherfall_autocontinue')) {
      sessionStorage.removeItem('aetherfall_autocontinue');
      game.ui.title?.remove();
      game.continueGame();
    }
  } catch (err) {
    console.error(err);
    if (txt) txt.textContent = 'Ishga tushmadi: ' + err.message + ' (WebGL kerak)';
  }
}
requestAnimationFrame(() => setTimeout(boot, 30));
