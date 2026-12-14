// =====================================================================
//  ORIGINAL ADVENTURER ROSTER — recruitable AI companions.
//  These are original characters written for this game (inspired by the
//  *archetypes* of competitive-gaming anime, not copies of any character).
// =====================================================================
export const ROLES = {
  tank:     { name: 'Tank', color: '#5b8def', icon: '🛡️' },
  dps:      { name: 'DPS', color: '#e0533f', icon: '⚔️' },
  healer:   { name: 'Healer', color: '#5cd67a', icon: '✚' },
  support:  { name: 'Support', color: '#f1c40f', icon: '📯' },
  assassin: { name: 'Assassin', color: '#b36bff', icon: '🗡️' },
};

export const ROSTER = {
  arslon: {
    name: 'Arslon Kuzgibarg', title: 'Faxriy qilichboz', role: 'dps', archetype: 'Tajribali qilichboz',
    look: { body: 'knight', hair: 'long', beard: true, hairColor: '#5a4a3a', skin: 'light' }, weapon: 'sword', offhand: 'shield', range: 2.4,
    personality: 'Sokin, kinoyali, har bir harakatni oldindan o\'ylaydi. Kam gapiradi, lekin har gapi o\'rinli.',
    backstory: 'O\'n yil avval Kolizeyning eng mashhur jangchisi edi. Bir mag\'lubiyatdan so\'ng g\'oyib bo\'ldi va tavernada qo\'riqchi bo\'lib ishladi. Endi esa — qaytish vaqti keldi, deydi u.',
    style: 'Aniq combo, to\'g\'ri vaqtda parry, hech qachon ortiqcha harakat qilmaydi.',
    skills: [{ id: 'leaf_cut', name: 'Kuzgi barg kesimi', cd: 7, kind: 'cleave', mult: 2.2, r: 4 }, { id: 'riposte', name: 'Javob zarbasi', cd: 12, kind: 'burst', mult: 3.2 }],
    lines: {
      greet: ['Yana bir sarguzasht? Qariyalarni ham olib borasizmi?', 'Qilichim zanglamagan, xavotir olmang.'],
      join: ['Mayli. Faqat oldinda yugurmang — orqangizni men qo\'riqlayman.'],
      combat: ['Ritmni yo\'qotmang!', 'Shoshmang... endi!', 'O\'n yil — bir zarbaga arziydi.'],
      lowhp: ['Hmm, yoshlikdagidek emas...', 'Hali erta!'],
      kill: ['Toza ish.', 'Keyingisi.'],
      idle: ['Bu taverna pivosi o\'n yil avval yaxshiroq edi.', 'Har bir jang — dars.'],
    },
    base: { hp: 1.1, atk: 1.05, def: 1.1 }, hire: 300, level: 1, idlePose: 'sit',
  },
  sora: {
    name: 'Sora Yulduzko\'z', title: 'Daho mergan', role: 'dps', archetype: 'Daho mergan',
    look: { body: 'rogue', hair: 'long', hairColor: '#2a1d14' }, weapon: 'bow', range: 16, ranged: true,
    personality: 'Shiddatli, o\'ziga ishongan, raqobatni yaxshi ko\'radi. Har bir o\'qni hisoblaydi.',
    backstory: 'Tegirmonqishloqda qushlarni uchayotganda urib o\'rgangan. Kolizeyning yosh rekordchisi — lekin hali haqiqiy jamoasi yo\'q.',
    style: 'Masofada turadi, zaif nuqtalarga kritik o\'q uzadi.',
    skills: [{ id: 'star_volley', name: 'Yulduz yomg\'iri', cd: 9, kind: 'volley', mult: 0.9, n: 5 }, { id: 'pierce', name: 'Teshib o\'tuvchi o\'q', cd: 6, kind: 'snipe', mult: 2.6 }],
    lines: {
      greet: ['Siz ham Kolizeyga borasizmi? Men birinchi o\'rindaman, bilasizmi?', 'Nishon tanlang — qolganini men hal qilaman.'],
      join: ['Zo\'r! Orqada turaman, siz shunchaki ularni ushlab turing.'],
      combat: ['Nishonga oldim!', 'Bitta o\'q — bitta dushman!', 'Juda sekin!'],
      lowhp: ['Voy, menga yaqinlashishmasin!', 'Yordam kerak!'],
      kill: ['Bullseye!', 'Yana bittasi hisobimga!'],
      idle: ['Kamon ipini yangilash kerak...', 'Bugun shamol g\'arbdan.'],
    },
    base: { hp: 0.85, atk: 1.15, def: 0.8 }, hire: 350, level: 2, idlePose: 'idle',
  },
  nilufar: {
    name: 'Nilufar Tunpichoq', title: 'Ikki pichoqli qotil', role: 'assassin', archetype: 'Ikki tig\'li qotil',
    look: { body: 'rogue_hooded', alt: true, tint: '#5a5a66' }, weapon: 'dagger', range: 2.0,
    personality: 'Kam gapiradi, sovuq ko\'rinadi, ammo jamoasiga juda sodiq.',
    backstory: 'Soya gildiyasidan qochgan. O\'tmishini so\'ramang — faqat dushmanlaringizni ko\'rsating.',
    style: 'Dushman orqasiga sakraydi, zaharli zarbalar beradi.',
    skills: [{ id: 'shadowstep', name: 'Soya qadami', cd: 8, kind: 'blink', mult: 2.4 }, { id: 'venom', name: 'Zaharli raqs', cd: 11, kind: 'poison', mult: 1.2 }],
    lines: {
      greet: ['...', 'Ishingiz bormi? Tez gapiring.'],
      join: ['Mayli. Lekin men soyada yuraman.'],
      combat: ['Orqadan...', 'Sezmadingmi?', 'Tinch.'],
      lowhp: ['Chekinaman...', 'Tsk.'],
      kill: ['Tugadi.', 'Jim.'],
      idle: ['...', 'Bu yerda juda shovqin.'],
    },
    base: { hp: 0.85, atk: 1.2, def: 0.8 }, hire: 380, level: 3, idlePose: 'idle', crit: 0.25,
  },
  jahongir: {
    name: 'Jahongir Strateg', title: 'Taktik qo\'mondon', role: 'support', archetype: 'Taktik qo\'mondon',
    look: { body: 'knight', alt: true, hair: 'simpleparted', beard: true, hairColor: '#8a8478' }, weapon: 'sword', offhand: 'shield_badge', range: 2.4,
    personality: 'Sabrli, kuzatuvchan, har jangni shaxmat o\'yini deb biladi. Hamma uni "Ustoz" deb chaqiradi.',
    backstory: 'Bir paytlar eng kuchli gildiyani tuzgan va yo\'qotgan. Endi yangi avlodni o\'rgatmoqchi — ehtimol siz bilan.',
    style: 'Jamoaga buyruq beradi: hujum bufflari, dushmanni sekinlashtirish.',
    skills: [{ id: 'command', name: 'Strateg buyrug\'i', cd: 18, kind: 'rally', buff: { atk: 0.15, def: 0.1 }, dur: 10 }, { id: 'pin', name: 'Taktik bosim', cd: 10, kind: 'slowall', r: 7 }],
    lines: {
      greet: ['Har bir jang — oldindan yutiladi yoki yutqaziladi.', 'Sizda salohiyat bor. Uni to\'g\'ri ishlating.'],
      join: ['Yaxshi. Jamoa bo\'lib harakat qilamiz — yakka qahramonlik yo\'q.'],
      combat: ['Chap qanotga!', 'Hozir — hammasi birga!', 'Fokus: eng zaifini!'],
      lowhp: ['Chekinish ham taktika!', 'Meni himoya qiling!'],
      kill: ['Reja ishladi.', 'Keyingi bosqich.'],
      idle: ['Kolizeyning yangi mavsumi qiziq bo\'ladi.', 'Choy yaxshi — fikrlashga yordam beradi.'],
    },
    base: { hp: 1.0, atk: 0.9, def: 1.1 }, hire: 420, level: 3, idlePose: 'sit',
  },
  ozod: {
    name: 'Ozod Olovqo\'l', title: 'Stixiya sehrgari', role: 'dps', archetype: 'Sehrgar',
    look: { body: 'mage', showHelmet: false, hair: 'long', beard: false, hairColor: '#b5541c', tint: '#c07a6a' }, weapon: 'staff', range: 14, ranged: true, caster: true,
    personality: 'Qiziquvchan, biroz manman, kitoblarni jangdan ham ko\'proq yaxshi ko\'radi.',
    backstory: 'Akademiyadan "juda xavfli tajribalar" uchun haydalgan. Endi tajribalarini monstrlarda o\'tkazadi.',
    style: 'Olov sharlari va maydon sehrlari — ko\'p dushmanga.',
    skills: [{ id: 'meteor', name: 'Kichik meteor', cd: 10, kind: 'aoe', mult: 2.4, r: 4.5 }, { id: 'firebolt', name: 'Olov o\'qi', cd: 4, kind: 'bolt', mult: 1.8 }],
    lines: {
      greet: ['Siz sehrga qiziqasizmi? Yo\'qmi? Attang.', 'Qo\'limni kuydirib olmaslikka harakat qilyapman.'],
      join: ['Ajoyib! Nihoyat amaliyot qilish imkoniyati!'],
      combat: ['Yonib ket!', 'Nazariya amalda!', 'Orqaga turing — portlaydi!'],
      lowhp: ['Bu kitobda yozilmagan edi!', 'Shifokor!'],
      kill: ['Kul bo\'ldi.', 'Formulam to\'g\'ri chiqdi!'],
      idle: ['Mana bu runa qiziq...', 'Kim mening kitobimni oldi?'],
    },
    base: { hp: 0.8, atk: 1.2, def: 0.75 }, hire: 360, level: 2, idlePose: 'sit',
  },
  rustam: {
    name: 'Rustam Ayyor', title: 'Oldindan bilib bo\'lmas', role: 'assassin', archetype: 'Kutilmagan ayyor',
    look: { body: 'barbarian', hair: 'buzzed', beard: true, hairColor: '#1a1a1e' }, weapon: 'axe', range: 2.4,
    personality: 'Hazilkash, qoidalarni yoqtirmaydi, hech kim uning keyingi qadamini bilmaydi — u o\'zi ham.',
    backstory: 'Port atrofida qimor o\'ynab katta bo\'lgan. Omad unga doim kulib boqadi... ko\'pincha.',
    style: 'Tasodifiy: ba\'zan ulkan kritik, ba\'zan hech narsa. Ammo doim qiziq.',
    skills: [{ id: 'dice', name: 'Omad toshi', cd: 9, kind: 'gamble', mult: 1.0 }, { id: 'whirl', name: 'Telba girdob', cd: 12, kind: 'cleave', mult: 1.6, r: 4 }],
    lines: {
      greet: ['Tanga tashlaymizmi? Burgut — men siz bilan boraman.', 'Hey do\'stim! Sarguzasht hidini sezyapman!'],
      join: ['Ha-ha! Bu qiziq bo\'ladi!'],
      combat: ['Omad, menga kul!', 'Buni kutmagandingiz-a?', 'Oops!'],
      lowhp: ['Omad yuz o\'girdi...', 'Rejada yo\'q edi!'],
      kill: ['Jekpot!', 'Ko\'rdingizmi? Ko\'rdingizmi?!'],
      idle: ['Kim qarta o\'ynaydi?', 'Shu tanga ikki tomoni ham burgut... sir!'],
    },
    base: { hp: 1.0, atk: 1.1, def: 0.9 }, hire: 330, level: 2, idlePose: 'sit', crit: 0.2,
  },
  hikmat: {
    name: 'Hikmat Oqnur', title: 'Elita tabib', role: 'healer', archetype: 'Elita tabib',
    look: { body: 'mage', showHelmet: false, hair: 'simpleparted', beard: true, hairColor: '#d8d2c4', tint: '#e8e2d4', skin: 'light' }, weapon: 'wand', offhand: 'spellbook', range: 12, ranged: true, caster: true,
    personality: 'Mehribon, ammo qat\'iy. Jamoadoshini o\'ldirishga yo\'l qo\'ymaydi — hatto siz xato qilsangiz ham.',
    backstory: 'Ma\'bad tabibi edi, lekin "devor ortidagi odamlar ham davolanishi kerak" deb sarguzashtga chiqdi.',
    style: 'Doim eng zaif jamoadoshini davolaydi, xavfli paytda qalqon beradi.',
    skills: [{ id: 'radiance', name: 'Oq nur', cd: 14, kind: 'groupheal', heal: 0.3 }, { id: 'ward', name: 'Muqaddas qalqon', cd: 16, kind: 'shield', amount: 0.3 }],
    lines: {
      greet: ['Yaralanmadingizmi? Ko\'rsating-chi.', 'Sog\'lik — eng katta boylik.'],
      join: ['Men orqangizdaman. Faqat juda uzoqqa ketmang.'],
      combat: ['Davolayapman!', 'Turing, hali erta!', 'Nur siz bilan!'],
      lowhp: ['O\'zimni ham davolashim kerak...', 'Meni himoya qiling!'],
      kill: ['Kechirasan...', 'Tinchlan.'],
      idle: ['Bu o\'tlar — dorivor.', 'Hammaga choy damlaymi?'],
    },
    base: { hp: 0.9, atk: 0.7, def: 0.9 }, hire: 400, level: 1, idlePose: 'sit',
  },
  bahodir: {
    name: 'Bahodir Temirdevor', title: 'Arena chempioni', role: 'tank', archetype: 'Arena chempioni',
    look: { body: 'barbarian', alt: true, hair: 'buzzed', beard: true, hairColor: '#5a3a22', tint: '#a87060' }, weapon: 'axe', offhand: 'shield_spikes', range: 2.6,
    personality: 'Baland ovozli, maqtanchoq, lekin jamoadoshlari uchun o\'zini qurbon qilishga tayyor.',
    backstory: 'Kolizeyda ketma-ket 47 g\'alaba. 48-chisini siz bilan birga olmoqchi.',
    style: 'Dushmanlarni o\'ziga tortadi, zarbalarni qalqon bilan to\'xtatadi.',
    skills: [{ id: 'roar', name: 'Chempion na\'rasi', cd: 9, kind: 'taunt', r: 9 }, { id: 'bulwark', name: 'Temir devor', cd: 18, kind: 'fortify', dur: 6 }],
    lines: {
      greet: ['HA! Yana bir muxlis! Avtograf kerakmi?', '47 g\'alaba! Eshitganmisiz?'],
      join: ['Orqamda turing — men devorman!'],
      combat: ['MEN BILAN JANG QIL!', 'Shumi kuching?!', 'Chempionni yengib bo\'lmaydi!'],
      lowhp: ['Bu... faqat tirnalgan!', 'Hali turibman!'],
      kill: ['48!', 'Yana bir g\'alaba!'],
      idle: ['Mushaklarimni ko\'rdingizmi?', 'Kolizeyni sog\'indim.'],
    },
    base: { hp: 1.45, atk: 0.85, def: 1.4 }, hire: 450, level: 4, idlePose: 'cheer',
  },
};
export const ROSTER_ORDER = ['arslon', 'sora', 'nilufar', 'jahongir', 'ozod', 'rustam', 'hikmat', 'bahodir'];

// Rival AI guilds for rankings, guild battles and territory
export const AI_GUILDS = [
  { id: 'kokbori', name: 'Ko\'k Bo\'ri', emblem: '🐺', color: '#4a7aff', level: 6, rep: 4200, power: 1.15, members: 38 },
  { id: 'shamol', name: 'Shamol Qanoti', emblem: '🦅', color: '#5cd6c8', level: 5, rep: 3300, power: 1.05, members: 31 },
  { id: 'temirqala', name: 'Temir Qal\'a', emblem: '🏰', color: '#9a9aa8', level: 4, rep: 2500, power: 1.0, members: 27 },
  { id: 'oltinburgut', name: 'Oltin Burgut', emblem: '🦁', color: '#f1c40f', level: 3, rep: 1700, power: 0.9, members: 20 },
  { id: 'tungisoya', name: 'Tungi Soya', emblem: '🌙', color: '#8a5ad8', level: 2, rep: 900, power: 0.8, members: 14 },
];
// territories that guilds can hold
export const TERRITORIES = [
  { id: 'forest', name: 'Yashilzor o\'rmoni', owner: 'shamol', bonus: 'O\'rmonda +10% XP' },
  { id: 'port', name: 'Daryo porti', owner: 'oltinburgut', bonus: 'Do\'konlarda −10% narx' },
  { id: 'ruins', name: 'Kulrang xarobalar', owner: 'kokbori', bonus: 'Xarobalarda +15% oltin' },
  { id: 'village', name: 'Tegirmonqishloq', owner: 'temirqala', bonus: 'Iksirlar +20% kuchli' },
  { id: 'frost', name: 'Ayozcho\'qqi', owner: 'tungisoya', bonus: 'Ayozda +10% kritik' },
];

const FIRST = ['Aziz', 'Bobur', 'Dilnoza', 'Eldor', 'Feruza', 'G\'ayrat', 'Hulkar', 'Ilhom', 'Kamola', 'Lochin', 'Madina', 'Nodir', 'Oydin', 'Po\'lat', 'Rayhona', 'Sanjar', 'Shahzoda', 'Tohir', 'Umid', 'Vasila', 'Xurshid', 'Yulduz', 'Zafar', 'Akira', 'Ren', 'Haru', 'Mei', 'Kenji', 'Yuki'];
const EPI = ['Tezoyoq', 'Bo\'ron', 'Qoraqush', 'Oltinqo\'l', 'Shamshir', 'Yashin', 'Tog\'', 'Kumush', 'Chaqmoq', 'Ayiq', 'Lochin', 'Sher'];
export function randomAdventurerName() {
  return `${FIRST[Math.floor(Math.random() * FIRST.length)]} ${EPI[Math.floor(Math.random() * EPI.length)]}`;
}
