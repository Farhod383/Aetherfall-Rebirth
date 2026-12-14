// LocalStorage persistence: auto-save every 30 s, on level-up, quest turn-in,
// boss kills and when the tab closes.
const KEY = 'aetherfall_save_v1';
const SETTINGS_KEY = 'aetherfall_settings_v1';

export class SaveSystem {
  constructor(game) {
    this.game = game;
    this.timer = 30;
    window.addEventListener('beforeunload', () => { if (this.game.state === 'playing') this.save(true); });
  }
  static hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
  static peek() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  static deleteSave() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
  save(quiet = false) {
    const g = this.game;
    if (g.state !== 'playing' && g.state !== 'dead') return false;
    const data = {
      version: 2, savedAt: Date.now(), playTime: g.playTime,
      player: g.player.serialize(),
      inventory: g.inventory.serialize(),
      quests: g.quests.serialize(),
      flags: g.flags,
      cooldowns: {},
      discovered: g.discovered,
      env: g.world.env.serialize(),
      party: g.party?.serialize(),
      bounties: g.bounties?.serialize(),
      guild: g.guild?.serialize(),
      pvp: g.pvp?.serialize(),
      stash: g.stash,
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      if (!quiet) g.ui?.saveIndicator();
      return true;
    } catch (e) {
      console.warn('Save failed', e);
      return false;
    }
  }
  load() { return SaveSystem.peek(); }
  update(dt) {
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = 30; this.save(); }
  }
  static loadSettings() { try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; } }
  static saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
}
