import { esc } from './dom.js';
import { ROSTER, ROSTER_ORDER, ROLES, TERRITORIES, AI_GUILDS } from '../data/roster.js';
import { RANKS, EMBLEMS, EMBLEM_COLORS, GUILD_CREATE_COST, questText } from '../social/GuildSystem.js';
import { MAX_PARTY } from '../social/PartySystem.js';
import { MODES, TITLES as PVP_TITLES, titleFor } from '../pvp/PvPSystem.js';
import { QUESTS } from '../data/quests.js';
import { WAYPOINTS } from '../data/world.js';
import { missionTitle } from '../quests/Bounties.js';
import { PRESETS } from '../core/PostFX.js';

// Extra windows for the living-world systems: guild, party, recruitment,
// hero profiles, quest board, inn storage, PvP and fast travel.
export function installSocialPanels(Panels, TITLES) {
  Object.assign(TITLES, { missions: 'Topshiriqlar doskasi', guild: 'Gildiya', party: 'Jamoa', recruit: 'Yollash doskasi', hero: 'Sarguzashtchi', board: 'Quest doskasi', stash: 'Shaxsiy sandiq', pvp: 'Shon-sharaf Kolizeyi' });
  const P = Panels.prototype;

  // ---------------- guild ----------------
  P._guild = function () {
    const g = this.game, gs = g.guild;
    if (!gs.has) {
      const st = (this.gform ||= { name: '', emblem: EMBLEMS[0], color: EMBLEM_COLORS[0] });
      this.body.innerHTML = `<div style="width:560px">
        <p class="muted" style="line-height:1.6">Siz hali hech qaysi gildiyada emassiz. O'z gildiyangizni tuzing: a'zolar yollang, gildiya questlarini bajaring, Kolizeyda raqib gildiyalar bilan jang qilib hududlarni zabt eting.</p>
        <label class="f">Gildiya nomi</label><input type="text" class="gname" maxlength="20" placeholder="Masalan: Oltin Lochinlar" value="${esc(st.name)}" style="width:100%">
        <label class="f">Gerb</label><div class="emblems">${EMBLEMS.map((e) => `<button class="emb ${e === st.emblem ? 'on' : ''}" data-e="${e}">${e}</button>`).join('')}</div>
        <label class="f">Gildiya rangi</label><div class="swatches">${EMBLEM_COLORS.map((c) => `<div class="swatch ${c === st.color ? 'on' : ''}" data-c="${c}" style="background:${c}"></div>`).join('')}</div>
        <div class="gpreview" style="margin:14px 0;display:flex;gap:12px;align-items:center"><div class="gemb" style="background:${st.color}">${st.emblem}</div><b style="font-size:18px">${esc(st.name || 'Gildiya nomi')}</b></div>
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="muted">Narxi: <b class="gold">${GUILD_CREATE_COST} 🪙</b> · Talab: Lv 3</span><button class="btn primary" data-a="create">Gildiya tuzish</button></div>
      </div>`;
      const inp = this.body.querySelector('.gname');
      inp.addEventListener('input', () => { st.name = inp.value; this.body.querySelector('.gpreview b').textContent = st.name || 'Gildiya nomi'; });
      this.body.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => { st.emblem = b.dataset.e; this.refresh(); }));
      this.body.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { st.color = b.dataset.c; this.refresh(); }));
      this.body.querySelector('[data-a=create]').onclick = () => { const err = gs.create(st.name, st.emblem, st.color); if (err) this.ui.toast(err); else this.refresh(); };
      return;
    }
    const d = gs.d;
    const tab = (this.gtab ||= 'info');
    const tabs = [['info', '🏰 Umumiy'], ['members', '👥 A\'zolar'], ['invite', '✉️ Taklif'], ['chat', '💬 Chat'], ['quests', '📜 Questlar'], ['wh', '📦 Ombor'], ['rank', '🏆 Reyting'], ['terr', '🗺️ Hududlar']];
    let html = '';
    if (tab === 'info') {
      const xpN = gs.xpNeeded(), b = gs.bonus();
      html = `<div style="display:flex;gap:16px;align-items:center"><div class="gemb big" style="background:${d.color}">${d.emblem}</div>
        <div><div style="font-family:var(--font-title);font-size:24px;color:var(--gold)">${esc(d.name)}</div><div class="muted">Gildiya Lv ${d.level} · ${d.members.length} a'zo · Obro' ${d.rep.toLocaleString()} · G'alabalar ${d.wins}</div>
        <div class="bar" style="margin-top:6px;width:320px"><i style="width:${(d.xp / xpN) * 100}%"></i><span>${d.xp} / ${xpN} gildiya XP</span></div></div></div>
        <div class="gq" style="margin-top:12px"><div><b>📯 O'rinbosarlarni chaqirish</b><div class="muted">Gildiya ustasi chaqirsa, o'rinbosarlar (ko'pi bilan 8 ta; hozir ${d.members.filter((m) => m.kind === 'ai' && m.rank === 1).length} ta, oflayn bo'lsa ham) siz bilan topshiriqqa boradi. O'rinbosar tayinlash: A'zolar bo'limida ▲. Qolganlar o'z ishi bilan yuradi.</div></div>
          ${gs.summoned.length ? `<button class="btn small" data-a="dismiss">O'z ishlariga qaytarish (${gs.summoned.length})</button>` : `<button class="btn small primary" data-a="summon" ${gs.canSummon() ? '' : 'disabled'}>O'rinbosarlarni chaqirish</button>`}</div>
        <h3>Gildiya bonuslari</h3><div class="muted">+${Math.round(b.xp * 100)}% XP · +${Math.round(b.gold * 100)}% oltin · A'zolar chegarasi: ${10 + d.level * 5}</div>
        <h3>E'lonlar</h3>
        <div style="display:flex;gap:6px;margin-bottom:8px"><input type="text" class="ann" maxlength="80" placeholder="Yangi e'lon yozing..." style="flex:1"><button class="btn small" data-a="ann">E'lon qilish</button></div>
        <div class="announce">${d.announcements.map((a) => `<div>📢 ${esc(a.text)} <span class="muted">${new Date(a.t).toLocaleDateString()}</span></div>`).join('') || '<div class="muted">Hozircha e\'lon yo\'q</div>'}</div>`;
    } else if (tab === 'members') {
      html = `<div style="display:flex;justify-content:space-between;margin-bottom:8px"><span class="muted">Ranklar: ${RANKS.join(' › ')}</span><button class="btn small" data-a="recruit">+ A'zo yollash</button></div>
        <div class="mlist">${d.members.map((m, i) => `<div class="mrow"><span class="dot ${m.kind === 'player' || m.online ? 'on' : ''}"></span><b>${esc(m.name)}</b><span class="muted">${esc(m.cls)} · Lv ${m.level}${m.kind === 'companion' ? ' · hamroh' : ''}</span><span class="rank r${m.rank}">${RANKS[m.rank]}</span>
          ${m.kind === 'player' ? '' : `<button class="btn tiny" data-up="${i}">▲</button><button class="btn tiny" data-down="${i}">▼</button>${m.kind === 'ai' ? `<button class="btn tiny" data-kick="${i}">✕</button>` : ''}`}</div>`).join('')}</div>`;
    } else if (tab === 'invite') {
      const cands = gs.candidates();
      const row = (c) => { const r = c.guild && d.rivals.find((x) => x.id === c.guild); const pc = Math.round(gs.inviteChance(c) * 100);
        return `<div class="mrow"><b>${esc(c.name)}</b><span class="muted">${esc(c.cls)} · Lv ${c.level}</span>
          <span>${r ? `<span class="gemb tiny" style="background:${r.color}">${r.emblem}</span> ${esc(r.name)}` : '<span class="muted">Gildiyasiz</span>'}</span>
          <span class="muted" style="font-size:11px">Rozilik ehtimoli ~${pc}%</span>
          ${c.state === 'open' ? `<button class="btn tiny primary" data-inv="${c.id}">Taklif qilish</button>` : `<span class="tag">${c.state === 'pending' ? 'javob kutilmoqda…' : c.state === 'joined' ? '✓ qo\'shildi' : 'rad etdi'}</span>`}</div>`; };
      const free = cands.filter((c) => !c.guild), other = cands.filter((c) => c.guild);
      html = `<div class="muted" style="margin-bottom:8px">Gildiyasiz sarguzashtchilarni va boshqa gildiyalar a'zolarini taklif qiling. Boshqa gildiya a'zosi o'z gildiyasidan chiqib sizga o'tishi uchun gildiyangiz darajasi va obro'si yuqori bo'lishi kerak. A'zolar: ${d.members.length} / ${gs.cap()}</div>
        <div style="display:flex;gap:6px;margin-bottom:10px"><input type="text" class="invname" maxlength="16" placeholder="Ism bo'yicha taklif (masalan: Jasur)" style="flex:1"><button class="btn small" data-a="invname">Taklif yuborish</button><button class="btn small" data-a="invrefresh">↻ Yangi nomzodlar</button></div>
        <h3 style="margin:6px 0">Gildiyasiz sarguzashtchilar</h3><div class="mlist">${free.map(row).join('')}</div>
        <h3 style="margin:10px 0 6px">Boshqa gildiyalar a'zolari</h3><div class="mlist">${other.map(row).join('')}</div>`;
    } else if (tab === 'chat') {
      html = `<div class="gchat">${d.chat.slice(-40).map((c) => `<div><b style="color:${c.who === g.player.name ? '#ffe9a8' : c.who === 'Tizim' ? '#ffcf6b' : '#9fd8ff'}">[${esc(c.who)}]</b> ${esc(c.text)}</div>`).join('')}</div>
        <div style="display:flex;gap:6px;margin-top:8px"><input type="text" class="gmsg" maxlength="100" placeholder="Gildiyaga xabar..." style="flex:1"><button class="btn small" data-a="send">Yuborish</button></div>`;
    } else if (tab === 'quests') {
      const bt = g.bounties;
      const mine = bt.offers.guild.filter((m) => m.guildId === 'me');
      html = `<div class="muted" style="margin-bottom:8px">Gildiya topshiriqlari hamma uchun ochiq: ularni gildiyasiz o'yinchilar ham oladi. Siz bajarsangiz, gildiyangiz qo'shimcha obro' va XP oladi. Guruh topshiriqlariga butun gildiyani chaqirib boring.</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>Sizning gildiyangiz e'lon qilganlari: ${mine.length}</b><button class="btn small" data-a="board">Barcha topshiriqlar doskasi</button></div>
        ${[...bt.active.filter((m) => m.cat === 'guild'), ...bt.offers.guild].map((m) => `<div class="gq ${m.done ? 'done' : ''}"><div><b>${esc(missionTitle(m))}</b>${m.group ? ' <span class="tag">guruh</span>' : ''}<div class="muted" style="font-size:11px">Beruvchi: ${esc(m.giver)} · ${esc(m.giverTitle)}</div></div><span class="muted">${bt.active.includes(m) ? `${m.progress}/${m.n}` : `Lv ${m.minLevel}+`}</span></div>`).join('')}`;
    } else if (tab === 'wh') {
      const inv = g.inventory;
      html = `<div style="display:flex;gap:18px"><div><h3 style="margin-top:0">Gildiya ombori</h3><div class="grid">${d.warehouse.map((it, i) => this.itemSlot(it, `data-w="${i}"`)).join('')}</div><div class="muted" style="font-size:11px;margin-top:6px">O'ng tugma — sumkaga olish</div></div>
        <div><h3 style="margin-top:0">Sumka</h3><div class="grid inv">${inv.items.map((it, i) => this.itemSlot(it, `data-i="${i}"`)).join('')}</div><div class="muted" style="font-size:11px;margin-top:6px">O'ng tugma — omborga qo'yish</div></div></div>`;
    } else if (tab === 'rank') {
      html = `<table class="rtable"><tr><th>#</th><th>Gildiya</th><th>Lv</th><th>A'zolar</th><th>Obro'</th></tr>${gs.rankings().map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td><span class="gemb tiny" style="background:${r.color}">${r.emblem}</span> ${esc(r.name)}</td><td>${r.level}</td><td>${r.members}</td><td>${r.rep.toLocaleString()}</td></tr>`).join('')}</table>`;
    } else if (tab === 'terr') {
      html = `<div class="muted" style="margin-bottom:8px">Hududni zabt etish uchun Kolizeyda (Hakam Nodira) egasi bo'lgan gildiya bilan jang qiling.</div>${TERRITORIES.map((t) => { const o = gs.territoryOwner(t.id); return `<div class="gq"><div><b>${t.name}</b><div class="muted">${t.bonus}</div></div><div>Egasi: <span class="gemb tiny" style="background:${o?.color}">${o?.emblem}</span> <b style="color:${o?.me ? '#8dff8d' : '#ddd'}">${esc(o?.name || '—')}</b></div></div>`; }).join('')}`;
    }
    this.body.innerHTML = `<div style="width:680px"><div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${tab === k ? 'active' : ''}" data-gt="${k}">${n}</button>`).join('')}</div><div class="gbody">${html}</div></div>`;
    this.body.querySelectorAll('[data-gt]').forEach((b) => (b.onclick = () => { this.gtab = b.dataset.gt; this.refresh(); }));
    const q = (s) => this.body.querySelector(s);
    q('[data-a=summon]')?.addEventListener('click', () => { const err = gs.summon(); if (err) this.ui.toast(err); else this.closeAll(); });
    q('[data-a=dismiss]')?.addEventListener('click', () => { gs.dismiss(); this.refresh(); });
    q('[data-a=board]')?.addEventListener('click', () => this.open('missions', { tab: 'guild' }));
    q('[data-a=ann]')?.addEventListener('click', () => { const v = q('.ann').value.trim(); if (v) { gs.announce(v); gs.say(g.player.name, '📢 ' + v); this.refresh(); } });
    this.body.querySelectorAll('[data-inv]').forEach((b) => (b.onclick = () => { const err = gs.invite(b.dataset.inv); if (err) this.ui.toast(err); this.refresh(); }));
    q('[data-a=invname]')?.addEventListener('click', () => { const v = q('.invname').value.trim().replace(/[^\p{L}\p{N} _-]/gu, ''); if (v.length < 2) { this.ui.toast('Ismni kiriting'); return; } const err = gs.invite(null, v); if (err) this.ui.toast(err); this.refresh(); });
    q('[data-a=invrefresh]')?.addEventListener('click', () => { gs.candidates(true); this.refresh(); });
    q('[data-a=recruit]')?.addEventListener('click', () => { const err = gs.recruitAi(); if (err) this.ui.toast(err); this.refresh(); });
    const send = () => { const v = q('.gmsg').value.trim(); if (v) { gs.say(g.player.name, v); setTimeout(() => gs.say(d.members.find((m) => m.kind !== 'player' && m.online)?.name || 'Tizim', ['Albatta!', 'Zo\'r fikr!', 'Men ham boraman!', 'Ha-ha, rost!', 'Kelishdik, lider!'][Math.floor(Math.random() * 5)]), 1500); } };
    q('[data-a=send]')?.addEventListener('click', send);
    q('.gmsg')?.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') send(); });
    this.body.querySelectorAll('input[type=text]').forEach((i) => i.addEventListener('keydown', (e) => e.stopPropagation()));
    this.body.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => { gs.setRank(+b.dataset.up, -1); this.refresh(); }));
    this.body.querySelectorAll('[data-down]').forEach((b) => (b.onclick = () => { gs.setRank(+b.dataset.down, 1); this.refresh(); }));
    this.body.querySelectorAll('[data-kick]').forEach((b) => (b.onclick = () => { gs.kick(+b.dataset.kick); this.refresh(); }));
    this.body.querySelectorAll('[data-claim]').forEach((b) => (b.onclick = () => { gs.claim(+b.dataset.claim); this.refresh(); }));
    const gc = q('.gchat'); if (gc) gc.scrollTop = gc.scrollHeight;
    if (tab === 'wh') {
      this.body.querySelectorAll('[data-w]').forEach((s) => s.addEventListener('contextmenu', (e) => { e.preventDefault(); gs.withdraw(+s.dataset.w); this.refresh(); }));
      this._bindItems(this.body.querySelector('.grid.inv').parentElement, { onUse: (i) => { gs.deposit(i); this.refresh(); }, hint: () => 'Omborga qo\'yish — o\'ng tugma' });
    }
  };

  // ---------------- mission board: open to everyone ----------------
  P._missions = function () {
    const g = this.game, bt = g.bounties;
    const tab = this.opts?.tab || this.mtab || 'regular';
    this.mtab = tab;
    const row = (m, active) => `<div class="mission ${m.done ? 'done' : ''}">
      <div class="mhead"><b>${m.cat === 'guild' ? '🛡' : '📜'} ${esc(missionTitle(m))}</b>${m.group ? '<span class="tag">guruh / gildiya</span>' : ''}<span class="muted">Lv ${m.minLevel}+ · ${esc(m.zone)}</span></div>
      <div class="mgiver">Topshiriq bergan: <b>${esc(m.giver)}</b> <span class="muted">— ${esc(m.giverTitle)}</span></div>
      <div class="muted mtext">${esc(m.text)}</div>
      <div class="mfoot"><span>🪙 ${m.gold} · ✨ ${m.xp} XP${m.cat === 'guild' ? ` · 🏅 ${m.rep} obro' (gildiya a'zolari uchun)` : ''}</span>
      ${active ? (m.done ? `<button class="btn small primary" data-claim="${m.id}">Mukofotni olish</button>` : `<span class="muted">${m.progress} / ${m.n}</span> <button class="btn tiny" data-ab="${m.id}">Voz kechish</button>`)
        : `<button class="btn small" data-acc="${m.id}" ${g.player.level < m.minLevel ? 'disabled' : ''}>Olish</button>`}</div></div>`;
    const list = tab === 'active' ? bt.active : bt.offers[tab];
    this.body.innerHTML = `<div style="width:720px">
      <div class="tabs"><button class="tab ${tab === 'regular' ? 'active' : ''}" data-mt="regular">📜 Oddiy topshiriqlar (${bt.offers.regular.length})</button><button class="tab ${tab === 'guild' ? 'active' : ''}" data-mt="guild">🛡 Gildiya topshiriqlari (${bt.offers.guild.length})</button><button class="tab ${tab === 'active' ? 'active' : ''}" data-mt="active">✔ Olinganlar (${bt.active.length}/6)</button></div>
      <div class="muted" style="font-size:11px;margin:6px 0 8px">${tab === 'guild' ? 'Gildiya topshiriqlarini hamma oladi — gildiyasi bo\'lmaganlar ham. Har birida kim e\'lon qilgani ko\'rsatilgan. Jamoa yoki chaqirilgan gildiya a\'zolari bilan bajarilsa, mukofot +5% har bir ittifoqchi uchun (maks. +50%).' : tab === 'regular' ? 'Oddiy ov topshiriqlari — bosssiz, har kim olishi mumkin. Doska har kuni yangilanadi, olingan joyiga yangisi chiqadi.' : 'Mukofotni istalgan joyda shu yerdan olasiz.'}</div>
      <div class="mlist2">${list.map((m) => row(m, tab === 'active')).join('') || '<div class="muted">Bo\'sh</div>'}</div></div>`;
    this.body.querySelectorAll('[data-mt]').forEach((b) => (b.onclick = () => { this.opts = { tab: b.dataset.mt }; this.refresh(); }));
    this.body.querySelectorAll('[data-acc]').forEach((b) => (b.onclick = () => { bt.accept(b.dataset.acc); this.refresh(); }));
    this.body.querySelectorAll('[data-claim]').forEach((b) => (b.onclick = () => { bt.claim(b.dataset.claim); this.refresh(); }));
    this.body.querySelectorAll('[data-ab]').forEach((b) => (b.onclick = () => { bt.abandon(b.dataset.ab); this.refresh(); }));
  };

  // ---------------- party ----------------
  P._party = function () {
    const g = this.game, pt = g.party;
    const modes = [['follow', '🚶 Ergashish'], ['attack', '⚔️ Hujum'], ['hold', '✋ Joyida tur']];
    this.body.innerHTML = `<div style="width:600px">
      <div style="display:flex;justify-content:space-between;align-items:center"><span>Jamoa: <b>${pt.size} / ${MAX_PARTY}</b> · Lider: <b class="gold">${esc(g.player.name)}</b></span>
      <span>${modes.map(([k, n]) => `<button class="btn small ${pt.mode === k ? 'primary' : ''}" data-m="${k}">${n}</button>`).join(' ')}</span></div>
      <div class="muted" style="font-size:11px;margin:6px 0 10px">F — buyruqni almashtirish. Dushmanni urib belgilang — jamoa o'sha nishonga hujum qiladi. Dungeonga butun jamoa birga kiradi.</div>
      ${pt.members.map((m) => `<div class="prow"><div class="pic" style="border-color:${ROLES[m.role].color}">${ROLES[m.role].icon}</div><div style="flex:1"><b>${esc(m.name)}</b> <span class="muted">${ROSTER[m.id].archetype} · Lv ${m.level}</span>
        <div class="bar small hp"><i style="width:${(m.hp / m.maxHp) * 100}%"></i><span>${Math.ceil(m.hp)} / ${m.maxHp}${m.dead ? ' — yiqilgan' : ''}</span></div></div><button class="btn small" data-x="${m.id}">Jamoadan chiqarish</button></div>`).join('') || '<div class="muted" style="padding:16px 0">Jamoangiz bo\'sh. Oltin Qadah tavernasiga kiring — u yerda sarguzashtchilar sizni kutmoqda.</div>'}
      ${[...pt.hired].filter((id) => !pt.has(id)).length ? `<h3>Avval yollanganlar (bepul chaqirish)</h3>${[...pt.hired].filter((id) => !pt.has(id)).map((id) => `<button class="btn small" data-inv="${id}">${ROLES[ROSTER[id].role].icon} ${esc(ROSTER[id].name)}</button>`).join(' ')}` : ''}
    </div>`;
    this.body.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { pt.command(b.dataset.m); this.refresh(); }));
    this.body.querySelectorAll('[data-x]').forEach((b) => (b.onclick = () => { pt.dismiss(b.dataset.x); this.refresh(); }));
    this.body.querySelectorAll('[data-inv]').forEach((b) => (b.onclick = () => { pt.invite(b.dataset.inv); this.refresh(); }));
  };

  // ---------------- recruitment board & hero profiles ----------------
  P._recruit = function () {
    const pt = this.game.party;
    this.body.innerHTML = `<div style="width:760px"><div class="muted" style="margin-bottom:10px">Tavernadagi sarguzashtchilar. Ular bilan gaplashib, tarixini bilib oling yoki shu yerdan jamoaga taklif qiling (jamoa: maks. ${MAX_PARTY} kishi).</div>
      <div class="hero-grid">${ROSTER_ORDER.map((id) => { const h = ROSTER[id], r = ROLES[h.role], why = pt.canRecruit(id); return `<div class="hcard" style="--rc:${r.color}"><div class="hrole">${r.icon} ${r.name}</div><b>${esc(h.name)}</b><div class="muted">${esc(h.archetype)}</div><div class="hdesc">${esc(h.personality)}</div>
        <div class="hfoot"><span class="muted">Lv ${h.level}+ · ${pt.hired.has(id) ? 'yollangan' : h.hire + ' 🪙'}</span><span><button class="btn tiny" data-p="${id}">Profil</button> <button class="btn tiny primary" data-r="${id}" ${why ? `disabled title="${esc(why)}"` : ''}>${pt.has(id) ? 'Jamoada' : 'Taklif'}</button></span></div></div>`; }).join('')}</div></div>`;
    this.body.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => this.open('hero', { id: b.dataset.p })));
    this.body.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => { pt.invite(b.dataset.r); this.refresh(); }));
  };
  P._hero = function () {
    const id = this.opts.id, h = ROSTER[id], r = ROLES[h.role], pt = this.game.party, why = pt.canRecruit(id);
    const greet = h.lines.greet[Math.floor(Math.random() * h.lines.greet.length)];
    this.win.querySelector('h2').textContent = h.name;
    this.body.innerHTML = `<div style="width:560px"><div style="display:flex;gap:14px;align-items:center"><div class="pic big" style="border-color:${r.color}">${r.icon}</div><div><div style="font-family:var(--font-title);font-size:20px;color:var(--gold)">${esc(h.name)}</div><div class="muted">${esc(h.title)} · ${esc(h.archetype)} · <span style="color:${r.color}">${r.name}</span></div></div></div>
      <div class="quote">"${esc(greet)}"</div>
      <h3>Xarakteri</h3><div class="muted lh">${esc(h.personality)}</div>
      <h3>Tarixi</h3><div class="muted lh">${esc(h.backstory)}</div>
      <h3>Jang uslubi</h3><div class="muted lh">${esc(h.style)}</div>
      <h3>Skillar</h3><div>${h.skills.map((s) => `<span class="reward">✦ ${esc(s.name)}</span>`).join('')}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px"><span class="muted">Talab: Lv ${h.level} · ${pt.hired.has(id) ? 'bepul (avval yollangan)' : h.hire + ' 🪙'}</span>
      <span><button class="btn" data-a="back">Yollash doskasi</button> <button class="btn primary" data-a="inv" ${why ? 'disabled' : ''}>${pt.has(id) ? 'Jamoada ✓' : why || 'Jamoaga taklif qilish'}</button></span></div></div>`;
    this.body.querySelector('[data-a=back]').onclick = () => this.open('recruit');
    this.body.querySelector('[data-a=inv]').onclick = () => { if (pt.invite(id)) this.closeAll(); };
  };

  // ---------------- tavern quest board ----------------
  P._board = function () {
    const g = this.game, qs = g.quests;
    const ids = [...new Set(QUESTS.map((q) => q.giver))];
    const avail = ids.flatMap((id) => qs.availableFor(id).map((q) => ({ q, giver: id })));
    const active = ids.flatMap((id) => qs.activeFor(id));
    this.body.innerHTML = `<div style="width:620px"><h3 style="margin-top:0">Yangi topshiriqlar</h3>
      ${avail.map(({ q, giver }) => `<div class="gq"><div><b>${esc(q.name)}</b><div class="muted">${esc(g.npcs.nameOf(giver))} · ${esc(q.text.slice(0, 110))}${q.text.length > 110 ? '…' : ''}</div></div><button class="btn small" data-q="${q.id}">Qabul qilish</button></div>`).join('') || '<div class="muted">Hozircha yangi quest yo\'q — darajangizni oshiring.</div>'}
      <h3>Jarayonda</h3>${active.map((q) => `<div class="gq"><b>${esc(q.name)}</b><span class="muted">topshirish: ${esc(g.npcs.nameOf(qs.turnInNpc(q)))}</span></div>`).join('') || '<div class="muted">—</div>'}
      ${g.guild.has ? `<h3>Gildiya questlari</h3>${g.guild.d.quests.map((q) => `<div class="gq"><span>${esc(questText(q))}</span><span class="muted">${Math.min(q.progress, q.n)} / ${q.n}</span></div>`).join('')}` : ''}</div>`;
    this.body.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { const q = QUESTS.find((x) => x.id === b.dataset.q); qs.accept(q); g.npcs.refreshMarkers(); this.refresh(); }));
  };

  // ---------------- inn storage ----------------
  P._stash = function () {
    const g = this.game, inv = g.inventory, st = g.stash;
    this.body.innerHTML = `<div style="display:flex;gap:18px"><div><h3 style="margin-top:0">Sandiq</h3><div class="grid">${st.map((it, i) => this.itemSlot(it, `data-s="${i}"`)).join('')}</div><div class="muted" style="font-size:11px;margin-top:6px">O'ng tugma — sumkaga olish</div></div>
      <div><h3 style="margin-top:0">Sumka</h3><div class="grid inv">${inv.items.map((it, i) => this.itemSlot(it, `data-i="${i}"`)).join('')}</div><div class="muted" style="font-size:11px;margin-top:6px">O'ng tugma — sandiqqa qo'yish</div></div></div>`;
    this.body.querySelectorAll('[data-s]').forEach((s) => s.addEventListener('contextmenu', (e) => { e.preventDefault(); const i = +s.dataset.s; if (st[i] && inv.addItem(st[i], true)) { st[i] = null; inv.changed(); } }));
    this._bindItems(this.body.querySelector('.grid.inv').parentElement, { onUse: (i) => { const e = st.indexOf(null); if (e < 0) return this.ui.toast('Sandiq to\'la'); st[e] = inv.items[i]; inv.items[i] = null; inv.changed(); }, hint: () => 'Sandiqqa qo\'yish — o\'ng tugma' });
  };

  // ---------------- PvP / coliseum ----------------
  P._pvp = function () {
    const g = this.game, pv = g.pvp, t = pv.title();
    const tab = (this.ptab ||= 'modes');
    let html = '';
    if (tab === 'modes') {
      html = `<div class="hero-grid">${Object.entries(MODES).map(([k, m]) => `<div class="hcard"><b>${m.name}</b><div class="hdesc">${m.desc}</div><div class="hfoot"><span class="muted">${m.size}v${m.size}</span>${k === 'guild' ? `<button class="btn tiny" data-gt="1">Raqib tanlash</button>` : `<button class="btn tiny primary" data-start="${k}">Boshlash</button>`}</div></div>`).join('')}
        <div class="hcard"><b>👁️ Tomosha rejimi</b><div class="hdesc">Ikki AI gildiya o'rtasidagi 3v3 jangni tomosha qiling. Tab — kamera, Esc/E — chiqish.</div><div class="hfoot"><span></span><button class="btn tiny primary" data-a="spec">Tomosha</button></div></div></div>`;
    } else if (tab === 'board') {
      html = `<table class="rtable"><tr><th>#</th><th>Jangchi</th><th>Elo</th><th>Unvon</th></tr>${pv.leaderboard().slice(0, 15).map((r, i) => { const tt = titleFor(r.elo); return `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.elo}</td><td style="color:${tt.color}">${tt.name}</td></tr>`; }).join('')}</table>`;
    } else if (tab === 'guild') {
      if (!g.guild.has) html = '<div class="muted">Gildiya jangi uchun avval gildiya tuzing (Gildiya ustasi Doniyor, yoki G tugmasi).</div>';
      else html = `<div class="muted" style="margin-bottom:8px">Raqib gildiya va hududni tanlang. G'alaba — hudud, obro' va gildiya XP.</div>${TERRITORIES.map((tr) => { const o = g.guild.territoryOwner(tr.id); return `<div class="gq"><div><b>${tr.name}</b><div class="muted">${tr.bonus}</div></div><div>${o?.me ? '<b style="color:#8dff8d">Sizniki ✓</b>' : `<span class="gemb tiny" style="background:${o.color}">${o.emblem}</span> ${esc(o.name)} <button class="btn tiny primary" data-gb="${tr.id}" data-rv="${AI_GUILDS.find((x) => x.name === o.name)?.id}">Jang!</button>`}</div></div>`; }).join('')}`;
    }
    this.body.innerHTML = `<div style="width:720px"><div class="pvp-head"><div><div class="muted">Reyting</div><b style="font-size:22px">${pv.elo}</b></div><div><div class="muted">Unvon</div><b style="color:${t.color}">${t.name}</b></div><div><div class="muted">G'alaba / Mag'lubiyat</div><b>${pv.wins} / ${pv.losses}</b></div><div><div class="muted">Turnir g'alabalari</div><b>${pv.tourneyWins}</b></div></div>
      <div class="tabs"><button class="tab ${tab === 'modes' ? 'active' : ''}" data-pt="modes">⚔️ Rejimlar</button><button class="tab ${tab === 'board' ? 'active' : ''}" data-pt="board">🏆 Reyting jadvali</button><button class="tab ${tab === 'guild' ? 'active' : ''}" data-pt="guild">🛡️ Gildiya janglari</button></div>
      <div>${html}</div><div class="muted" style="font-size:11px;margin-top:10px">Unvonlar: ${PVP_TITLES.map((x) => `<span style="color:${x.color}">${x.name} (${x.min}+)</span>`).join(' · ')}</div></div>`;
    this.body.querySelectorAll('[data-pt]').forEach((b) => (b.onclick = () => { this.ptab = b.dataset.pt; this.refresh(); }));
    this.body.querySelector('[data-gt]')?.addEventListener('click', () => { this.ptab = 'guild'; this.refresh(); });
    this.body.querySelectorAll('[data-start]').forEach((b) => (b.onclick = () => pv.start(b.dataset.start)));
    this.body.querySelectorAll('[data-gb]').forEach((b) => (b.onclick = () => pv.start('guild', { rival: b.dataset.rv, territory: b.dataset.gb })));
    this.body.querySelector('[data-a=spec]')?.addEventListener('click', () => pv.spectate());
  };

  // ---------------- world map with fast travel ----------------
  const origMap = P._map;
  P._map = function () {
    origMap.call(this);
    const g = this.game, travel = !!this.opts?.travel;
    const list = document.createElement('div');
    list.className = 'travel';
    list.innerHTML = `<h3 style="margin-top:0">Teleport toshlari</h3><div class="muted" style="font-size:11px;margin-bottom:6px">${travel ? 'Manzilni tanlang:' : 'Teleport qilish uchun istalgan teleport toshiga boring (E).'}</div>${WAYPOINTS.map((w) => { const ok = g.discovered[w.id]; return `<button class="btn small wp ${ok ? '' : 'locked'}" data-wp="${w.id}" ${ok && travel ? '' : 'disabled'}>${ok ? '🌀' : '🔒'} ${ok ? esc(w.name) : '???'}</button>`; }).join('')}`;
    this.body.querySelector('.map-wrap').appendChild(list);
    list.querySelectorAll('[data-wp]').forEach((b) => (b.onclick = () => g.travelTo(b.dataset.wp)));
  };

  // ---------------- graphics presets in settings ----------------
  const origSettings = P._settings;
  P._settings = function () {
    origSettings.call(this);
    if (this.opts?.controlsOnly) return;
    const s = this.game.settings;
    const gfx = [...this.body.querySelectorAll('h3')].find((h) => h.textContent === 'Grafika');
    if (!gfx) return;
    const box = document.createElement('div');
    box.innerHTML = `<div class="presets">${Object.keys(PRESETS).map((k) => `<button class="btn small ${s.quality === k ? 'primary' : ''}" data-preset="${k}">${{ low: 'Past', medium: 'O\'rta', high: 'Yuqori', ultra: 'Ultra' }[k]}</button>`).join('')}</div>
      <div class="settings-grid" style="margin-top:8px">
        <span>Bloom (yorug'lik nuri)</span><input type="checkbox" data-x="bloom" ${s.bloom ? 'checked' : ''}>
        <span>Ambient occlusion</span><input type="checkbox" data-x="ao" ${s.ao ? 'checked' : ''}>
        <span>O't va gullar</span><input type="checkbox" data-x="grass" ${s.grass ? 'checked' : ''}>
        <span>Muhit ovozlari</span><input type="range" data-x="ambient" min="0" max="1" step="0.05" value="${s.ambient ?? 0.6}">
        <span>Kamera balandligi</span><input type="range" data-x="camHeight" min="1.0" max="2.4" step="0.05" value="${s.camHeight ?? 1.55}">
        <span>Avto ruxsat (FPS)</span><input type="checkbox" data-x="autoRes" ${s.autoRes !== false ? 'checked' : ''}>
      </div><div class="muted" style="font-size:11px">RTX 3050 uchun tavsiya: Yuqori (45–60 FPS). Ultra — AO bilan, kuchliroq GPU uchun.</div>`;
    gfx.after(box);
    box.querySelectorAll('[data-preset]').forEach((b) => (b.onclick = () => { this.game.applyPreset(b.dataset.preset); this.refresh(); }));
    box.querySelectorAll('[data-x]').forEach((x) => x.addEventListener(x.type === 'range' ? 'input' : 'change', () => { s[x.dataset.x] = x.type === 'checkbox' ? x.checked : +x.value; s.quality = 'custom'; this.game.applySettings(); }));
  };
}
