import './style.css';
import { Game } from './core/Game.js';
import { Assets } from './assets/AssetManager.js';
import { initLOD } from './assets/lod.js';

// Boot: stream every model/texture (with a progress bar), build the world,
// then show the title menu.
async function boot() {
  const box = document.getElementById('loading');
  if (box) box.innerHTML = `<img class="le" src="${import.meta.env.BASE_URL}brand/emblem.svg" alt="" /><h1>AETHERFALL</h1><div class="lb"><i></i></div><div class="muted">Modellar va teksturalar yuklanmoqda... 0%</div><div class="lt"></div>`;
  const bar = box?.querySelector('.lb i'), txt = box?.querySelector('.muted');
  // lore lines while the world loads
  const LORE = [
    'Aytishlaricha, Yaratuvchi har ming yilda bir marta oddiy odamni chaqiradi.',
    'Nurobod — Tong shahri. Uning darvozalari hech qachon yopilmagan.',
    'Yashilzor o\'rmonida tunda nurli o\'simliklar o\'sadi. Tabiblar ularni oltindan qadrlaydi.',
    'Tosh Titan Gorrat bir paytlar shahar devorlarini qurgan edi.',
    'Aetherfall yuragi so\'nib bormoqda. Unga yangi qalb kerak.',
    'Gildiya ustasi chaqirsa — butun gildiya keladi.',
  ];
  const lt = box?.querySelector('.lt');
  let li = Math.floor(Math.random() * LORE.length);
  const lore = () => { if (lt) lt.textContent = LORE[li++ % LORE.length]; };
  lore();
  const loreT = setInterval(lore, 4200);
  try {
    await initLOD();
    await Assets.loadAll((k) => {
      if (bar) bar.style.width = Math.round(k * 100) + '%';
      if (txt) txt.textContent = `Modellar va teksturalar yuklanmoqda... ${Math.round(k * 100)}%`;
    });
    if (txt) txt.textContent = 'Dunyo qurilmoqda...';
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
    const game = new Game(document.getElementById('game'));
    clearInterval(loreT);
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
