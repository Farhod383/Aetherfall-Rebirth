# Aetherfall: Qayta tug'ilish

Brauzerda o'ynaladigan 3D fantastik action-MMORPG. Loyiha **Three.js + Vite** asosida, oddiy JavaScriptda yozilgan.
O'yin g'oyalari raqobatli MMO o'yinlardan ilhomlangan: 8 ta klass, skill chain, shaklini o'zgartiradigan universal qurol, gildiyalar va Kolizey. Barcha personajlar, joylar va nomlar original.

**2-versiya (Dunyo transformatsiyasi):**
- skeletli animatsiyali GLB modellar va PBR teksturalar;
- HDRI yoritish, kun/tun va ob-havo;
- taverna va mehmonxona interyerlari, yurib yuradigan shahar aholisi;
- gildiya, 5 kishilik AI jamoa, yangi katakombalar dungeoni, PvP Kolizey va teleport xaritasi.

Barcha 3D modellar va teksturalar **CC0** (bepul, ochiq) manbalardan olingan — ro'yxati `ASSETS.md` faylida. Ovozlar esa WebAudio yordamida sintez qilinadi.

> Loyiha kod nomi: *Glory — Rebirth*. Butun o'yin o'zbek tilida.

---

## Ishga tushirish (Windows 11)

1. **Node.js 18+** (LTS) ni o'rnating: https://nodejs.org
2. Arxivni oching. Papka ichida terminal oching (Explorer'da o'ng tugma → *Open in Terminal*) va quyidagilarni yozing:

```bash
npm install
npm run dev
```

3. Brauzer o'zi **http://localhost:5173** manzilini ochadi. Ochilmasa, bu manzilni Chrome yoki Edge'da qo'lda oching.

Optimallashtirilgan versiya kerak bo'lsa: `npm run build`, keyin `npm run preview`.

**RTX 3050 noutbuk uchun maslahat:** brauzer NVIDIA videokartasida ishlashi kerak. Buning uchun Windows Sozlamalari → Tizim → Displey → Grafika bo'limida Chrome/Edge uchun *Yuqori unumdorlik* ni tanlang. FPS tushsa, o'yin ichida **Esc → Grafika** bo'limida soyalarni yoki render o'lchamini pasaytiring.

---

## Boshqaruv

| Tugma | Vazifa |
|---|---|
| **W A S D** | Yurish |
| **Sichqoncha** | Kamerani burish. Avval o'yin dunyosiga bir marta bosing; Esc sichqonchani bo'shatadi |
| **G'ildirak** | Yaqinlashtirish / uzoqlashtirish |
| **Chap tugma** | Oddiy hujum. Ketma-ket bossangiz combo bo'ladi, oxirgi zarba ×1.5 |
| **O'ng tugma** | Og'ir hujum |
| **Space** | Sakrash. Havoda yana bossangiz dodge qiladi |
| **Shift** | Qisqa bosish — dodge (dumalash, bu paytda zarar o'tmaydi). Bosib turish — sprint |
| **Q (bosib turish)** | Blok. Zarbadan sal oldin bossangiz **Parry** bo'ladi |
| **1 – 8** | Skillar |
| **Z / X** | HP iksiri / MP iksiri |
| **E** | NPC bilan gaplashish yoki portaldan foydalanish |
| **Tab / R** | Ming Qiyofa quroli: formani almashtirish / Forma San'ati |
| **I / C / K / J / M** | Inventar / Qahramon / Skill daraxti / Questlar / Xarita |
| **F** | Jamoaga buyruq: Ergashish → Hujum → Joyida turish |
| **P / G** | Jamoa oynasi / Gildiya oynasi |
| **Enter** | Chat (`/help` buyruqlar ro'yxatini ko'rsatadi) |
| **Esc** | Sozlamalar (o'yin pauza bo'ladi) yoki oynalarni yopish |

## Qo'llanma
Yangi qahramon bilan birinchi marta kirganingizda 11 qadamli o'zbekcha qo'llanma ochiladi: kamera, yurish, sakrash va dodge, hujum, og'ir hujum va blok, skill, HUD, inventar, birinchi quest, xarita. Har bir vazifani bajarsangiz, keyingi qadam o'zi ochiladi. Qo'llanmani o'tkazib yuborish mumkin, keyin esa **Sozlamalar → Qo'llanmani qayta ko'rish** tugmasi yoki chatdagi `/tutorial` buyrug'i bilan qayta ko'rish mumkin.

## O'yin jarayoni
1. Qahramon yarating: ism, jins, teri, soch, soch turmagi (tikanli / uzun / dumcha), ko'z va kiyim rangi, so'ng 8 ta klassdan birini tanlang.
2. Favvora yonidagi **Oqsoqol Marjona** (boshida sariq **!**) bilan gaplashing. Questlar zanjiri sizni quyidagi joylarga olib boradi: Mashq arenasi → Yashilzor o'rmoni → Kulrang xarobalar → Titan chuquri (Boss) → Ayozcho'qqi vodiysi → Tubsizlik qa'ri (Dungeon Boss).
3. Monstrlardan oltin va loot tushadi. Loot ustidan yurib o'tsangiz, o'zi olinadi; nur rangi uning noyobligini bildiradi.
4. **Temirchi Gulnoza**: jihozni +1 dan +10 gacha kuchaytiradi, iksir, qurol, zirh va afsonaviy qurol yasaydi. **Savdogar Otabek**: buyumlarni sotib oladi va sotadi.
5. Har bir levelda +1 skill ochkosi beriladi (K).
6. O'yin avtomatik saqlanadi: har 30 soniyada, level oshganda, quest topshirilganda, boss o'lganda va oyna yopilganda.

**Skill chain:** 3 soniya ichida *turli* skillarni ishlatsangiz, zarar har qadamda +12% ga oshadi (×5 gacha).

## Kontent
- **8 klass × 8 skill:** Qilichboz, Sehrgar, Kamonchi, Soya qotili, Miltiqchi, Ritsar, Tabib, Stixiyachi. Skillar 1, 1, 2, 3, 5, 7, 9 va 12-levellarda ochiladi; har birini 5 rankgacha oshirish mumkin.
- **Ming Qiyofa (afsonaviy qurol):** Tig', Nayza, To'p, Egida va O'roq formalari. Tosh Titandan tushgan Qadimiy yadro bilan yasaladi, Bo'shliq yuragi bilan uyg'otiladi.
- **Monstrlar:** 5 ta oddiy (Mox shilimshiq, Tikantish bo'ri, Tikanzor goblini, Suyak kamonchi, Zamburug' shomon), 3 ta elita (Temirteri to'ng'iz, Qabr ritsari, Ayoz arvohi), 2 ta boss (Gorrat — Tosh Titan, Niksara — Bo'shliq Malikasi).
- **Jihozlar:** qilich, katta qilich, xanjar, kamon, miltiq, hassa va qalqon, shuningdek dubulg'a, zirh, etik va uzuk. Noyobligi 5 xil: Oddiy, Noodatiy, Nodir, Epik, Afsonaviy.

## Loyiha tuzilishi
```
src/core       o'yin sikli, input, sozlamalar, toon-shading yordamchilari
src/world      landshaft, shahar, arena, xarobalar, dungeon, osmon, to'qnashuv
src/player     o'yinchi, anime personaj modeli, qurollar
src/camera     uchinchi shaxs kamerasi
src/combat     zarar, snaryadlar, effektlar, zarrachalar
src/skills     skill tizimi
src/enemies    dushman sun'iy intellekti va modellari
src/bosses     Gorrat, Niksara
src/inventory  inventar, upgrade, crafting, loot
src/quests     quest tizimi
src/npc        NPClar
src/ui         HUD, oynalar, dialog, chat, mini-xarita, qo'llanma
src/save       LocalStorage saqlash
src/audio      sintezlangan ovoz
src/data       klasslar, buyumlar, monstrlar, questlar, dunyo (barcha kontent shu yerda)
```

## Dev buyruqlari (chatda)
`/level 15` · `/gold 5000` · `/myriad` (afsonaviy qurolni beradi) · `/god` (o'lmaslik) · `/stuck` (shaharga qaytish) · `/tutorial` · `/save`

## Saqlanganni o'chirish
Bosh menyuda **Saqlanganni o'chirish** tugmasini bosing yoki brauzer konsolida `localStorage.clear()` ni ishga tushiring.


---

## 2-versiya: yangi tizimlar

**Grafika.** Personajlar skeletli GLB modellar (KayKit rig, 95 ta animatsiya): yurish, yugurish, combo, sehr, o'tirish, uxlash, o'lim. Yer ustidagi teksturalar PBR splat usulida qo'yilgan (o't, tuproq, tosh, qum, toshyo'l). HDRI osmon yoritishi, Preetham osmoni, oy va yulduzlar bor. Ob-havo o'zgaradi: ochiq / bulutli / yomg'ir / momaqaldiroq / tuman. Daryo suvi animatsiyali normal map bilan ishlaydi. Bloom va AO effektlari, shuningdek Low / Medium / High / Ultra presetlari bor (**Esc → Grafika**).

**Unumdorlik:**
- daraxtlar instancing bilan chizilib, chunklarga bo'lingan;
- uzoqdagi chunklar soddalashtirilgan (LOD, meshoptimizer);
- yaqindagi 8 ta chiroq "pool" orqali ishlaydi;
- statik obyektlar material bo'yicha birlashtirilgan;
- uzoqdagi NPC animatsiyalari kamroq yangilanadi.

**Shahar hayoti:**
- **Oltin Qadah tavernasi** (ichiga kiriladi): stullarga o'tirasiz (E), barmen Sherzoddan choy va taom olasiz, quest doskasi va yollash doskasi bor.
- **Osuda Tun mehmonxonasi:** 4 ta xona, ochiladigan eshiklar, karavot va shaxsiy sandiq. Karavotda uxlasangiz HP/MP to'ladi, vaqt 6 soat oldinga o'tadi va **"Dam olgan"** buffi beriladi (+5% hujum).
- Ko'chada aholi yuradi, soqchilar patrul qiladi, bozorda savdogarlar turadi. Ular gapiradi, tavernada esa mehmonlar o'tiradi.

**Jamoa (5 kishigacha).** Tavernada 8 ta original sarguzashtchi o'tiradi. Ular bilan gaplashing yoki yollash doskasidan foydalaning:

| Qahramon | Arxetip | Rol |
|---|---|---|
| Arslon Kuzgibarg | Faxriy qilichboz | DPS |
| Sora Yulduzko'z | Daho mergan | DPS (masofa) |
| Nilufar Tunpichoq | Ikki tig'li qotil | Assassin |
| Jahongir Strateg | Taktik qo'mondon | Support |
| Ozod Olovqo'l | Stixiya sehrgari | DPS (sehr) |
| Rustam Ayyor | Kutilmagan ayyor | Assassin |
| Hikmat Oqnur | Elita tabib | Healer |
| Bahodir Temirdevor | Arena chempioni | Tank |

Har birining xarakteri, tarixi, jang uslubi, 2 ta skilli va gaplari bor. Hamrohlar jang qiladi: tank dushmanni o'ziga tortadi, tabib davolaydi va qalqon beradi, qo'mondon jamoani kuchaytiradi. Ular siz bilan dungeonga kiradi va o'ljani bo'lishadi. Yiqilgan hamroh jangdan keyin o'zi turadi.

**Gildiya (G).** Gildiya ustasi Doniyor orqali yoki G tugmasi bilan tuziladi (Lv 3, 500 🪙). Imkoniyatlar:
- nom, gerb va rang tanlash;
- 5 ta rank, a'zo yollash, lavozim berish va gildiyadan chiqarish;
- e'lonlar va gildiya chati (`/g xabar`);
- kunlik gildiya questlari va ombor;
- gildiya darajasi, obro' va bonuslar;
- 5 ta AI gildiya bilan reyting va hududlar.

**Dungeonlar:**
- **Unutilgan katakombalar** (Lv 9+, port g'arbidagi kirish): tikan tuzoqlar, devordagi yoriq ortida yashirin xazina xonasi, sandiqlar, mini-boss *Katakomba qo'riqchisi* va 3 fazali final boss *Suyak Lord*.
- **Tubsizlik qa'ri:** Niksara endi 3 fazali, 3-fazada "Tutilish" nurlari chiqadi.

**PvP — Shon-sharaf Kolizeyi** (Hakam Nodira):
- rejimlar: 1v1 duel, reytingli 1v1 (Elo), 3v3, 5v5, 3 bosqichli turnir (afsonaviy sovg'a), gildiya jangi (g'alaba qilsangiz hudud sizniki);
- tomosha rejimi: Tab — kamera, Esc/E — chiqish;
- reyting jadvali va 6 ta unvon.

**Xarita va teleport (M).** 11 ta teleport toshi bor. Uning yoniga borsangiz, tosh ochiladi. Istalgan toshda E bossangiz, ochilgan joylarga teleport qilasiz.

## O'z modelingizni qo'yish
- **Qahramon yaratishda** "📁 GLB yuklash" tugmasini bosing. Model brauzerda saqlanadi.
- Yoki faylni `public/assets/custom/player.glb` qilib qo'ying.
- Model KayKit skeletiga mos bo'lsa (masalan, KayKit Adventurers), barcha 95 animatsiya ishlaydi. Boshqa skeletlarda modelning o'z animatsiyalari nomi bo'yicha (idle / walk / run / attack) ulanadi.
- Har qanday model yoki teksturani `src/assets/manifest.js` faylida almashtirish mumkin — gameplay kodiga tegish shart emas.

## Yangi dev buyruqlari
`/recruit id` (masalan `/recruit hikmat`), `/time 21`, `/weather storm`, `/tp x,z`, `/g xabar`.


---

## 3-versiya: vizual qayta ishlash

**Personajlar.** Chibi KayKit tanalari olib tashlandi. Endi barcha odamlar — o'yinchi, NPClar, hamrohlar, shahar aholisi va odam dushmanlar — realistik proporsiyali modellardan yig'iladi:
- Quaternius Universal Base Characters: bosh, yuz, ko'z, soch, soqol;
- Modular Outfits Fantasy: kiyim va zirh;
- Universal Animation Library: 84 ta animatsiya.

Qahramon yaratishda tanlanadi: tana turi, kapyushon, kiyim rangi, 5 xil soch turmagi, soch rangi, soqol va teri rangi. Jangdan tashqarida qurol orqaga osiladi, jangda qo'lga olinadi.

**Dushmanlar.** Multfilmga o'xshash o'rgimchak, kalamush, ari va ilonlar o'rniga quyidagilar keldi:
- yo'l qaroqchilari va qaroqchi kamonchilar;
- qon shomonlari, qora ritsarlar va katakomba gullari;
- tulki, bo'ri va buqa.

Bosslar ham odam qiyofasida: tosh titan Gorrat, Niksara, Suyak Qiroli.

**Atrof-muhit:**
- Daraxtlar EZ-Tree bilan yaratiladi: po'stloq teksturasi, shamolda tebranadigan barglar, ikki darajali LOD.
- Markaziy maydon qayta qurildi: uch qavatli o'yma favvora, bronza haykal, temir fonarlar, gul o'tqazgichlar, naqshli maydon poli va teleport obelisklari.
- Bir xato topildi va tuzatildi: statik birlashtirgich siqilgan geometriyani buzib, shahar binolari "quvur"ga aylanib qolardi. Endi binolar to'g'ri ko'rinadi.
- Oq tuman va oqarish olib tashlandi: tuman faqat uzoqda boshlanadi, tone mapping almashtirildi (ACES → Neutral), quyosh va soya kontrasti kuchaytirildi.

**HUD.** Hammasi ixchamroq qilindi: portretli kichik hayot/mana paneli, 42px hotbar, 150px minixarita, shaffof quest trekeri, jamoa ramkalari va chat.

**Tezlik:**
- Dinamik ruxsat: FPS 42 dan pastga tushsa, render o'lchami avtomatik pasayadi.
- O'yin brauzer Intel ichki grafikasida ishlayotganini aniqlasa, chatda ogohlantiradi.
- Shuningdek: yaqin va uzoq daraxt LOD'i, chiroqlar "pool"i va torroq soya maydoni.

**Qo'shimcha (3.1):**
- **Kamera:** yelka ortidan ko'rinish, devorga va interyer shiftiga to'qnashuv, sozlamalarda balandligi o'zgaradi, g'ildirak bilan 2.4–14 m zoom.
- **Animatsiyalar:** sakrash → tushish → qo'nish; Shift bosib turilsa sprint. Yurish, yugurish va sprint tezligi animatsiyaga moslangan, shuning uchun oyoqlar sirpanmaydi.
- **Materiallar:** kiyim va teri uchun `MeshPhysicalMaterial` (mato sheen'i), ACES tone mapping, sRGB.
- **Toon pipeline butunlay olib tashlandi:** `toon.js` va eski `CharacterModel.js` o'chirildi, ularning o'rniga `core/pbr.js`.

## 3.2: Topshiriqlar doskasi va gildiya yurishi
- **B** tugmasi yoki taverna doskasi → *Topshiriqlar doskasi*. Uchta bo'lim bor: Oddiy, Gildiya, Olinganlar.
- Oddiy topshiriqlar bosssiz ov ishlari. Ularni har kim olishi mumkin. Doskada doim 8 ta bo'ladi va har kuni yangilanadi.
- Gildiya topshiriqlari (elita, boss, sandiq, Kolizey) **hamma uchun ochiq**. Har bir topshiriqda **kim bergani** (ism + gildiya) ko'rsatiladi.
  - Gildiyangiz bo'lsa, qo'shimcha obro' va gildiya XP olasiz.
- Bir vaqtda 6 tagacha topshiriq olish mumkin. Jamoa yoki gildiya bilan bajarsangiz, har bir ittifoqchi uchun +5% bonus beriladi (ko'pi bilan +50%).
- **Gildiyani chaqirish:** gildiya ustasi uchun G → Umumiy → "Hammani chaqirish".
  - Onlayn a'zolar (8 tagacha) AI ittifoqchi bo'lib sizga ergashadi, jang qiladi va dungeon/teleportda siz bilan boradi.
  - "O'z ishlariga qaytarish" tugmasi ularni qo'yib yuboradi. Kolizey boshlanganda ham avtomatik qaytishadi.
  - Chaqirilmagan a'zolar shaharda o'z ishi bilan yuradi (ism ustida `<Gildiya nomi>` yozuvi turadi).
