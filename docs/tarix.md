# TalentHub — qurilgan ishlar tarixi

CLAUDE.md dan 2026-11-19 da ko'chirildi (matn o'zgarmagan). Har bo'lim: nima qurildi, nima uchun, qaysi commit, jonli tekshirildimi.
Qidirish: `grep -n "<servis yoki kalit so'z>" docs/tarix.md`.

## Qolgan ishlar (2026-10-18 holatiga)

**MINIAPP-2 — bloklovchilar tuzatildi va JONLI TEKSHIRILDI (2026-10-18).**
Audit: `docs/miniapp2-audit-2026-10-18.md` (58 da'vo → 35 tasdiqlangan).
To'rtala bloklovchi `9f2a6b8` da tuzatilib, jonli deploy'da isbotlandi:
- `reveal()` oq ro'yxati — `interview` holatidan ochib bo'lmadi, mijoz
  qarori saqlandi, ikkinchi kredit yechilmadi
- `candidate_no` dan ochish 400 qaytardi, kredit yechilmadi
- Ism redaksiyasi ishladi: mijoz kartasida tavsif matni ichida ism
  o'rnida `A-XC7L` kodi turdi (xom ma'lumotda u yerda ism bor edi).
  Bazadagi 798 nomzoddan 60 tasida (7.5%) summary/fitReason ichida ism
  bor — demak nuqson haqiqiy edi
- Toast CSS: 191×42px, z-index 9999, modal (200) ustida

**Hali tekshirilmagan:** nomzod tomoni (ariza berish, nomzod kabineti) —
Eskizga bog'liq. Qolgan 14 major + 17 minor topilma ham ochiq.

**Mini App ichidagi chat — QURILDI** (2026-10-18, `919ca4e`..`7a0ccb4`).
Mijoz ↔ nomzod suhbati kontakt ochilganda avtomatik ochiladi; kontakt
ham, chat ham beriladi (chat kontakt o'rnini bosmaydi). Ikkala
kabinetda inbox: tepada qadalgan "TalentHub ✓", ostida suhbatlar.
Har xabar bot orqali Telegramga push bo'ladi — Mini App'ning o'z
push'i yo'q, usiz chat o'lik bo'lardi. Agentlik `/suhbatlar.html`
dan hammasini ko'radi va istalganiga yozadi.

Qolgani: nomzod tomonini haqiqiy nomzod bilan sinash. Eskiz SHART
EMAS: kalitlar yo'q bo'lsa panel deep-link'ni "qo'lda" rejimda beradi,
uni uchinchi Telegram akkauntga (admin ham, mijoz ham emas) tashlash
kifoya. Ma'lum kichik kamchilik: `'ca'` turidagi suhbat uchun unikal
indeks yo'q, ikkita bir vaqtdagi inbox yuklanishi dublikat yaratishi
mumkin (oyna juda tor).

**Nomzod tomoni tuzatishlari** (`387cf50`, kod auditi): Mini App'dan
"TalentHub"ga yozilgan xabar BotMessage'ga yozilmasdi — nomzod
suhbatidan yo'qolardi, admin reply'i nomzodga yetmasdi. Endi webhook
va Mini App bitta yo'l: `botRelay.receiveFromCandidate()`.

**Avtomatik vakansiya — JONLI TEKSHIRILDI** (2026-10-18, `4331240`..):
mijoz botda qidirib nomzod tanlasa vakansiya o'zi yaratiladi
(`services/vacancyAuto.js`), taklif AI orqali QAT'IY SHABLONGA
ajratiladi (satrlarni server yig'adi). Yopiq (`listed:false`) tug'iladi,
botdagi "📢 E'lon qilish" tugmasi yoki kabinet orqali ochiladi. Shu
lavozimga ochiq vakansiya bo'lsa yangisi ochilmaydi — formalarda
lavozim majburiy, eski 'boshqa' yozuvlar sarlavhadan taniladi.
Jonli isbot: ikkinchi qidiruv yangi vakansiya ochmadi (2 tanlov),
E'lon qilish ishladi. `/ping` endi deploy qilingan commit'ni qaytaradi.

**Kontaktdan keyingi to'liq profil — QURILDI** (`e862479`, Anas
2026-10-19 da Telegramda sinab "hammasi ishladi" dedi): kontaktgacha
ikki tomon anonim, ochilgach to'liq. "Ochilgan" ning yagona ta'rifi —
`services/contactView.js` (revealedAt bor, refunded emas). Mijoz:
chatda ism+foto, sarlavha/"Rezyumeni ochish" → rezyume (ichki maydonlar
chiqmaydi). Nomzod: mijoz nomini bossa kompaniya kartasi (Client
`address`/`about` dan — panelda to'ldirilishi kerak) va taklif qilingan
vakansiya; ish o'rnini bossa hh kabi sahifa (kontaktgacha nomsiz).

**Vakansiyadan "Mos nomzodlar" — QURILDI va sinaldi** (`5f61fb0`,
Anas 2026-10-19): Mini App'da vakansiya → anonim kartalar → tanlov shu
vakansiyaga bog'lanadi (`SearchSession.vacancyId`). Shu vakansiyaga
tanlanganlar qayta chiqmaydi (`candidateSearch` `excludeIds`). Eslatma:
`Candidate.shownToClients` yoziladi, lekin hech qayerda filtr sifatida
ishlatilmaydi.

**Pastki navigatsiya — JONLI TEKSHIRILDI** (2026-10-19, `610c85b` gacha):
ikkala kabinetda "suyuq shisha" kapsula (iOS Liquid Glass taqlidi —
haqiqiy sinish veb'da mumkin emas), Lucide ikonkalari, yozuvlar qoladi,
faol bo'limda kamalak chetli linza; linzani barmoq bilan surib bo'lim
tanlanadi. Surishda `disableVerticalSwipes()` + touchmove preventDefault
— aks holda iOS'da butun Mini App qimirlardi. O'qilmagan xabarga qizil
nuqta (`/api/ma/unread`, `/api/cand/unread`); nomzodning "TalentHub"
yozishmasi nuqtaga kirmaydi — BotMessage'da o'qilganlik yo'q.

**Tanlov va vakansiya ekranlari** (2026-10-19, `530a673`, `a1d33f9`):
nomzod kartasi bitta (`candHtml`) — Tanlovlar va vakansiya sahifasida;
bosqichlar chizig'i Kontakt → Suhbat → Ishga olindi; vakansiyada voronka
(mos · tanlangan · kontakt · ishga olindi, "mos" = `countRelaxed`).
Rezyume kontaktgacha ham ochiladi — ANONIM (`anonymize.forClient`), faqat
mijoz tanlovidagi yoki unga ariza bergan nomzod (`clientKnows`). Yangi
ariza: mijozga Telegram xabari (`?apps=<vakansiya>`, hash emas — Telegram
launch parametrlarini hash'ga qo'yadi), Vakansiya tabida nuqta.

**Mijoz kabineti tuzilmasi** (`e9a78b0`): tablar Tanlovlar · Arizalar ·
Vakansiya · Aloqa (Balans tab emas — tepadagi kredit raqamini bosganda
oyna). Pastki oyna ZANJIR: har oyna boshida `sheetEnter(kalit, chizish)`,
"‹" va Telegram BackButton bir qadam orqaga — yangi oyna qo'shilsa shu
qoidaga rioya qiling. Ko'rsatishda bir xil yozuv — `utils/labels.js`
(Toshkent, tillar o'zbekcha); rol 'boshqa' bo'lsa `guessRole(desiredPosition)`.
Arizadan kontakt ochish JONLI ISHLADI (Anas, 2026-10-19: balans 2→1).

**ARIZADAN KONTAKTNI MIJOZ O'ZI OCHADI** (`af12e84`, Anas qarori
2026-10-19): ariza — nomzodning o'z roziligi, agentlik tekshiruvi shart
emas. Qoida YAGONA joyda — `services/applyReveal.js`: rozilik 14 kundan
yangi (ariza sanasi yoki `jobStatusAt` — yangirog'i), nomzod "not_looking"
emas, telefon haqiqiy UZ formatida. Server qayta tekshiradi, kredit
oldindan tekshiriladi, keyin MAVJUD `shortlistSvc.reveal({viaApplication})`
— alohida kredit yechish yozilmasin. Qidiruvdan tanlangan nomzod esa
avvalgidek faqat agentlik orqali ochiladi (u rozilik bermagan).
Haqiqiy kredit bilan sinaldi (yuqoriga qarang).

**Rollar tozalandi — BAZADA BAJARILDI** (2026-10-19, `dae82a7`, `de2e4f2`):
162 ta `boshqa`dan 130 tasi rolga o'tdi (menejer 89→166, xostess 138→172,
ofitsiant +11, kassir +5, operator +3). Ildiz sabab: resumeParser AI
rolini kalitga AYNAN solishtirib 'boshqa' qo'yardi; qidiruvda esa alohida
ROLE_ALIAS bor edi. Endi YAGONA jadval — `data/roles.js guessRole()`
(tahlilchi, vakansiya, qidiruv). Zavod "operator"i va savdo menejeri
restoran roli emas. 23 administrator Anas qarori bilan ish tarixiga
qarab ajratildi (supervayzer/restoran menejeri -> menejer). Qayta
ishlatish: `POST /api/recruitment/roles/reclassify` (apply:false — ko'rish).

Shuningdek 32 ta tahlil qilinmagan rezyume (2026-10-05 dagi `xo1xx.pdf`
partiyasi — o'sha kuni AI kvotasi tugagan) AI bilan qayta tahlil qilindi:
deyarli hammasi xostess. **Endi `boshqa` = 0.** (2026-10-19)

**DUBLIKATLAR — TOZALANDI va JONLI O'LCHANDI** (2026-10-19, `b21c824`):
50 odam bazada 2-4 martadan edi (3-6 oktabr hh partiyalari). Sabab:
yuklash telefonni MATN sifatida aynan solishtirardi ("+998 90 135 93 94"
≠ "+998901359394"), AI yiqilsa telefon ajratilmay tekshiruv o'tib ketardi.
Tuzatish: `utils/candidateKeys.js` — `textHash` (AI'dan OLDIN, kvota
tejaladi), `phoneKey` (oxirgi 9 raqam), email. Anas tasdig'i bilan
birlashtirildi: 57 yozuv o'chdi, 799 → 742, qayta tekshiruv 0 guruh,
8 tanlovdagi 12 yozuvning hech biri yetim qolmadi (Kasimova Sabrina'ning
tanlovdagi yozuvi qoldi), 742 tasiga kalit yozildi. Jonli isbot: bazadagi
PDF qayta yuklandi → `duplicates:1, created:0`. Telefon formati yo'li
(boshqa PDF, shu raqam) jonli sinalmagan. Qayta ishlatish:
`POST /api/recruitment/duplicates` (apply:false — ko'rish; Telegramga
ulangan yoki tanlovdagi ikki yozuvli guruh `conflicts`ga tushadi, tegilmaydi).
8 guruhda nusxalar roli har xil edi — qoladigan yozuv roli qoldi.

**TIL TIZIMI (o'zbek/rus) — mijoz Mini App'i DEPLOY QILINDI** (2026-10-19,
`c951e5c`): lug'at BITTA fayl — `public/js/th-i18n.js` (brauzer va server
`require` qiladi), matn KALIT bo'yicha (RestoOne'dagi `i18n.js` kabi matn
qidirish EMAS). Rus ko'plik shakllari massiv bilan. Til odamga yoziladi:
`Client.lang` / `Candidate.lang` (bo'sh — Telegram `language_code`dan).
`/api/ma` javoblari (holat, rol, maosh, Toshkent, tillar, sabab, xatolar)
`req.lang` da; servis xatolari `ERR_RU` jadvali bilan res.json ichida
tarjima. Avtomatik vakansiya sarlavhasi bazaga O'ZBEKCHA yoziladi,
`vac.full(v, extra, lang)` / `titleFor` o'quvchi tilida ko'rsatadi; panel
(lang'siz) o'zgarmaydi. Mini App: `data-t`, `t()`, Aloqa'da UZ | RU.
Anas Telegramda sinadi (2026-10-20).

**Bot ham mijoz tilida** (2026-10-20, `065364f`, jonli deploy): qoida
`th-i18n.resolve(Client.lang, Client.tgLang)` — `tgLang` Telegram tili,
webhook va Mini App guard'da yangilanadi (bildirishnomalar shundan til
oladi). Xush kelibsiz ostida UZ/RU tugmalari (`lw:`), `/til` (`lg:`).
AI agent: til tanlangan bo'lsa faqat o'sha tilda; tanlanmagan bo'lsa
mijoz YOZGAN tildan aniqlab BIR MARTA saqlaydi (3+ so'z yoki ovoz) —
Anas roziligi bilan: ko'p menejerning Telegrami ruscha, o'zi o'zbekcha
yozadi. Tizim qatorlari, vakansiya kartasi, sharoitlar (`perksText`),
kontakt/ariza/chat bildirishnomalari lug'atdan. Mini App kirish xatosi:
"Sessiya eskirgan — ilovani yopib, qayta oching". Jonli: lug'at, xatolar,
webhook holati tekshirildi; haqiqiy mijoz chatida HALI SINALMAGAN.
O'zbekcha qolgani: agentlik admini xabarlari, nomzod boti va kabineti,
AI xulosalari (bazada). Reja: `docs/taklif-til-anketa-ilova-2026-10-19.md`.

**ANKETA MODULI (1-bosqich) — DEPLOY QILINDI** (2026-10-20, `60e30be`..):
o'z nomzod oqimi. E'lon havolasi `t.me/TalentHubUzBot?start=a_<kod>_<kanal>`
(umumiy) yoki `v_<vakansiya uuid>_<kanal>` (to'ldirgach ARIZA ham tushadi)
-> bot "Anketani to'ldirish" (web_app) -> `anketa.html` (har ekranda bitta
savol, UZ/RU) -> bazada tayyor nomzod (`source:'anketa'`, `channel`,
`consentAt`). Javob -> maydon SHABLON bo'yicha (`services/survey.toFields`),
AI yo'q. Telefon — Mini App `requestContact`, bot webhook'i `message.contact`
(contact.user_id === from.id) bilan TASDIQLAYDI (`phoneVerifiedAt`);
qo'lda — zaxira. Nomzod topish: shu Telegram akkaunti, keyin telefon
(qo'lda yozilgan raqam bilan birovning bog'langan profili egallanmaydi).
Modellar: `Survey` (savollar bazada, shablon — Tarnov Verifix anketasi
asosida), `SurveyResponse` (har javobda saqlanadi, `step` — qayerda
to'xtagan). Ariza oqimi yagona: `services/applications.submit` (kabinet
ham). Panel: Vakansiyalar -> "Anketa" / "Umumiy anketa havolasi" (kanal
tanlanadi, manba bo'yicha boshladi/yubordi). Jonli: sahifa, API himoyasi,
havola yaratish tekshirildi (umumiy kod HMXT37).

**Birinchi haqiqiy anketa** (2026-10-20): uchinchi akkauntdan to'ldirildi
("Aziza", xostess, telefon tasdiqlangan, kanal `bot`). Havolasiz `/start`
endi begona odamga umumiy anketani ochadi (`a1b91f6`, `plainStart`).

**ANKETA 2-VERSIYA + SHARTLI SAVOLLAR — PROD'GA YOZILDI** (2026-10-20,
`81f5fd3`..`d90a69c`, Anas tasdig'i bilan `POST /api/surveys/upgrade`
apply:true). Tartib: ISH haqida -> SIZ haqingizda -> QO'SHIMCHA (`sec`).
Yangi: qachondan (`startWhen` -> `availableFrom`), ingliz tili, ism 2 so'z,
smena "faqat dam olish kunlari", maosh "kelishamiz", jins ixtiyoriy.
SHART (`showIf {q, in}`) savolning o'zida, bazada: faqat OLDINGI variantli
savolning belgilangan javobida so'raladi; yashirin savol majburiy emas va
javobi nomzodga tushmaydi. Qoida YAGONA: `survey.shownQuestions`
(server: majburiylik, `toFields`) = `anketa.html shownList` (progress
javobga qarab o'zgaradi). Lavozim ma'lum bo'lsa (vakansiya) shart shu
lavozim bo'yicha. Umumiy anketada lavozimga xos savollar shartli
(c_bron xostess, c_kuxnya/c_sex oshpaz, c_stol/c_kassa ofitsiant);
lavozim anketalari shablondan `forRole` bilan yasaladi (`ROLE_PRESETS`da
faqat farq). Prod: HMXT37 umumiy 24 savol, H7SDZW xostess 20 (rasm
majburiy), 6C62ZP oshpaz 20 (ingliz yo'q), Y23KFT ofitsiant 21.
Xostess vakansiyalari havolasi endi Xostess anketasini ochadi.
Konstruktorda "Faqat ma'lum javobda so'rash"; yangi savol/variant
kaliti brauzerda beriladi (saqlanmagan savolga shart qo'yish uchun).
Shu ishda tuzatilgan: variant bosilib 160 ms ichida "Keyingisi" ham
bosilsa javob ikki marta saqlanib, oldingi savolga keyingisining qiymati
yozilardi. Jonli: qayta upgrade o'zgarishsiz, o'zgarishsiz saqlash
ma'lumotni buzmadi, noto'g'ri shart 400. **Telegramda nomzod sifatida
HALI SINALMAGAN.**

**Konstruktor — DEPLOY QILINDI** (2026-10-20, `a661597`..`7d8b7e0`):
`anketalar.html` (Vakansiyalar -> Anketalar): ro'yxat, savol tahriri UZ/RU,
o'z savoli (matn/uzun matn/tanlov -> `Candidate.extraAnswers`), lavozim
anketalari (vakansiya havolasi `surveyForVacancy` bilan shu lavozim
anketasini ochadi), telefon ko'rinishi. Himoya SERVERDA
(`survey.cleanQuestions`): standart savol turi o'zgarmaydi, `keys:'fixed'`
variantga yangisi qo'shilmaydi, ism/telefon/rozilik o'chmaydi, rozilik
oxirida, bitta lavozimga bitta faol anketa. Jonli topilgan va tuzatilgan:
unikal indeksdan oldingi parallel so'rov 2-umumiy anketa (XYAFYP) yaratgan
edi — `ensureDefault` endi takrorni o'chiradi (eng eskisi qoladi) va
indeksni quradi. Jonli: bitta anketa qoldi, o'zgarishsiz saqlash ma'lumotni
buzmadi, roziliksiz saqlash 400. Keyingi: eslatma (Render bepul tarifida
cron ishonchsiz), ovozli javob, ball/saralash, nomzod kabineti ruscha.

**TAYYORLIK AUDITI (2026-10-20)** — to'rt yo'nalish (backend, Mini App,
panel, dizayn). Xulosa: yuzaki emas (mantiq puxta, qoidalar bir joyda),
lekin pulli mijozlar uchun to'liq tayyor emas. To'liq hisobot ATAYLAB
repoda EMAS (repo ochiq, tuzatilmagan teshiklar ro'yxati) — Anasda.
**0-bosqich (7 ta) — `19f43e9` da tuzatildi**: superadmin paroli faqat
`SUPERADMIN_PASSWORD` env'dan (har ishga tushishda bazadagi parol unga
tenglashadi — ilovada parol almashtirish oynasi yo'q); anketa telefon
bo'yicha mavjud profilga FAQAT Telegram tasdiqlagan raqam bilan ulanadi;
mijoz chatida `t` o'zgaruvchisi `t()` ni yopib tugma qotardi; `reveal()`
shu mijoz BOSHQA tanlovda ochgan nomzod uchun kredit yechmaydi
(`openedBefore`); qayta tahlil ism/telefon/email/rolni ustidan yozmaydi
(`mergeParsed`), fotosi yo'qlarga AI chaqirmaydi (`photoOnly`); telefon
o'zgarsa `phoneVerifiedAt` tushadi; `anonymize.hideContacts` matndan
telefon/email/@username/havolani yashiradi.
**1-bosqich — `6026fbb`..`bcfdbc1` da**: `shortlist.refund` (sabab
`pipeline.REFUND_REASONS`, faqat jurnalda yechilgan bo'lsa +1, hired'dan
yo'q; panelda tugma, mijozga UZ/RU xabar); `credits.move` balans+jurnal
BITTA tranzaksiyada, jurnalda element boshiga bitta reveal/refund
(partial unique indeks); qo'lda ayirish `adjust`; qidiruvda hired va
not_looking chiqmaydi; `services/alert.js` — 500 va unhandledRejection
egasiga Telegramda (`ALERT_CHAT_ID`, bo'lmasa agentlik admin chati;
30 daq/kalit, 20/soat); AI 45 s timeout; Telegram 429 qayta urinish;
rasm havolasida initData o'rniga `utils/photoToken` (12 soat, guard'lar
`X-Photo-Token` sarlavhasida beradi); frameguard o'rniga frame-ancestors;
kunlik shifrlangan zaxira `.github/workflows/backup.yml` (GitHub sirlari
`MONGODB_URI`, `BACKUP_PASSPHRASE` kerak); testlar `npm test` (node:test,
pul oqimi mongodb-memory-server replika to'plamida), CI har push'da,
natija annotatsiyada. `package-lock.json` eskirgan (pdf-parse yo'q) —
CI `npm install` ishlatadi. Qolgani: maosh filtri (maosh matn), Client
tgChatId noyobligi (avval takrorni o'lchash). Keyingi: huquqiy (hh nomzodlari
roziliksiz mijozga ko'rinadi, Gemini bepul tarifi, ma'lumot
lokalizatsiyasi), 2-bosqich (panel sikli: agentlik natija/refund
belgilay olmaydi, tanlov faqat mijozdan, arizalar faqat o'qish, TalentHub
RestoOne restoran tenant'i ichida), 3-bosqich (Telegram qorong'i mavzu,
cold start/retry, chat jonli emas, BackButton chatda yo'q, profil.html
faqat o'zbekcha, yagona token CSS, kontrast, brend).

**TALENTHUB TARNOVDAN AJRATILDI (kod)** (2026-10-22, `dbb3b2a`): Tarnov
paneliga boshqa xodimlar ham kiradi, Rekruting faqat TalentHub uchun, 742
hh nomzodi Tarnov bilan kelishilgan holda TalentHub'ga o'tadi (Anas qarori).
`Restaurant.kind='agency'`; `middleware/agency.js` — rekruting API'lari faqat
agentlikka, O'TISH REJIMI: agentlik yo'q bo'lsa eskicha. Ko'chirish —
super-admin "TalentHub'ni ajratish" (`POST /api/super/agency-split`, reja ->
ko'chirish, takror xavfsiz, bot admin chati ham). Agentlik login ->
`/talenthub.html`. **Ko'chirishni Anas o'zi qiladi** (yangi akkaunt paroli).

**DIZAYN — iOS uslubi, DEPLOY QILINDI** (2026-10-22, `21f535b`..`f219ce6`):
yagona tizim `public/css/th.css` (tizim shrifti — SF Pro'ni ulab bo'lmaydi,
Dynamic Type o'lchamlari, iOS ranglarining KONTRASTLI variantlari, kunduz/tun
`data-theme`). Panel: `js/th-shell.js` (bitta chap menyu, sanoqlar, telefonda
☰), `css/th-app.css` (eski sahifa tokenlari body darajasida yangisiga
bog'lanadi — sahifa CSS'i qayta yozilmagan), "Bugun" `/talenthub.html`
(`GET /api/agency/today`). Mini App/profil/anketa: tokenlar th.css'ga,
`applyTheme()` Telegram colorScheme -> data-theme + setHeaderColor; anonim
kartada lavozim belgisi (`roleIcon`) va ishonch belgilari (`phoneVerified`,
`fromAnketa` — anonymize, faqat ha/yo'q); "Ochish · 1 kredit". `js/uz-date.js`
— brauzerda 'uz' sana formati yo'q (M10 22) — o'zi chiqaradi. Belgi:
`img/talenthub-mark.svg`. Namuna: `docs/dizayn-taklif.html`.

**PANEL ISH OQIMI (2-bosqich) — DEPLOY QILINDI** (2026-10-22, `213d667`..`0172466`):
agentlik natijani o'zi belgilaydi (`POST /api/shortlists/:id/outcome/:cid` —
`setClientState` clientId'siz; suhbat sana bilan, mos kelmadi sabab bilan,
yakuniy qayta o'zgarmaydi); tanlovni paneldan yaratish ("Mijozga taklif",
`POST /api/shortlists`, nomzodlar 'selected', mijozga `nc.proposed`);
arizalar oynasida "Tanlovga qo'shish"/"Rad etish"/"Bazada ochish"
(`POST /api/vacancies/:id/applications/:appId/shortlist|reject`, Mini App
qoidasi bilan bir xil); recruitment `?q=` va publicCode bo'yicha qidiruv;
telefonda: jadvallar kartaga (th-shell `data-label` + th-app.css), Nomzodlarda
bosqich `<select>`, Suhbatlarda "‹ Suhbatlar". `test/workflow.test.js`.
Hali qolgan: nomzodlar bazasi ikki sahifaga bo'lingan (ro'yxat/kanban
birlashtirilmagan), 1000+ sahifalash, o'chirishda ogohlantirish, qo'lda
qo'shishda dublikat tekshiruvi, profil.html ruscha.

**RASM OYNASI VA MIJOZ LOGOTIPI — DEPLOY QILINDI** (2026-10-22, `4492a2a`,
`51b80a8`): `public/js/th-viewer.js` — yagona iOS Photos uslubidagi oyna
(Mini App, profil, panel sahifalari). Sahifaga ulash kifoya: `img[data-zoom]`
yoki src'da `/photo`/`/logo` bo'lgan rasmni o'zi ushlaydi (`data-nozoom` —
chiqarib tashlash). Ikki marta bosish/ikki barmoq — kattalashtirish (asl
o'lchamdan 2x dan oshmaydi), pastga surish/✕/Esc/Telegram "orqaga" — yopish.
miniapp.html BackButton zanjiri: `window.thViewerHostBack = true` va
`onTgBack` boshida `thViewer.consumeBack()`; boshqa sahifada oyna o'zi
boshqaradi. Izohda yopuvchi script tegini yozmang (ichki joylashtirishni
buzadi). Logotip: `Client.logo` (data URL, ≤200 KB, png/jpeg/webp,
`logoAt`), panel Mijozlar → Tahrirlash (brauzerda 256px gacha kichraytiriladi,
darhol saqlanadi); `GET /api/clients/:id/logo` (agentlik),
`GET /api/cand/companies/:id/logo?t=<photoToken>` — faqat kontakt ochilgan
nomzodga. Ro'yxat javobida faqat `hasLogo`, base64 chiqmaydi.
`fc6c080`: nomzod Xabarlar ro'yxati va chat sarlavhasida ham logotip
(`/api/cand/chats` → `hasLogo` faqat ochiq kontaktda). Chat ro'yxati va
sarlavha avatarlari `data-nozoom` — bosish chatni/kartani ochadi, rasm
oynasini emas (aks holda mijoz Mini App'ida nomzod fotosini bossa chat
ochilmasdi). Qadalgan TalentHub — "Yordam chati": quloqchin belgisi
(`AG_IC`), bo'sh chatda salomlashuv (bazaga yozilmaydi, `chat.supportHello`).

**ANKETALAR KONSTRUKTORI — iOS USLUBI, DEPLOY QILINDI** (2026-10-22,
`f4e1721`, `3717bdd`): bo'limlar (`sections()` = `survey.withMeta` qoidasi:
standart savol bo'limni belgilaydi, o'z savoli oldingisinikini oladi),
har savol bitta qator (tur ikonkasi, `*`, kulrang izoh), shart inson
tilida (`condLabel`: ko'p variant tanlangan bo'lsa teskarisi — "«Yo'q»
bo'lmasa"). Anketalar segment tugmalarida, nom/lavozim/faollik
"Sozlamalar"da. AVTOMATIK SAQLASH: o'zgarishdan 0.9 s keyin butun anketa
PUT; holat yopishqoq sarlavhada; shart xatosi bo'lsa yuborilmaydi; server
rad etsa sabab + "Qayta urinish". Saqlangach `CUR`ga tegilmaydi (yozish
davom etishi mumkin). Tartib: sudrash (sichqoncha) + ochiq savolda
Yuqoriga/Pastga (telefon). Tahrir qator ostida — telefon ko'rinishi yonida
qoladi. "Call operator" -> "Call-markaz operatori" (roles.js, i18n, panel);
prod'dagi 4 anketaning lavozim varianti ham Anas roziligi bilan
o'zgartirildi (boshqa hech narsa o'zgarmagani solishtirib tekshirildi).
Variant matnlari BAZADA — roles.js o'zgarsa eski anketalar o'zgarmaydi.

**NOMZODLAR MANBA BO'YICHA IKKI BO'LIM — JONLI TEKSHIRILDI** (2026-10-22,
`daf58c4`..`4a8c3ba`): baza BITTA (dublikat, qidiruv, tanlov hamma bo'yicha),
bo'lim — `recruitment.html?src=anketa` ("Anketadan") va usiz ("hh.uz bazasi",
`source $ne anketa`); kanban ham `?src=`. Anketadan: tepada javob kutmoqda /
ko'rilmagan / shu hafta / boshladi→yubordi (`GET /api/recruitment/sections`),
kartada ko'rilmagan (ko'k), "N kundan beri javobsiz", ishga chiqish, tasdiqlangan
telefon, kanal, "Qo'ng'iroq". Qoida YAGONA — `services/contactLog.js`:
`seenAt` (kartani ochish, `POST /:id/seen`), `firstContactAt` (bosqich
o'zgarishi, guruh amali, Telegram xabari — panel va admin reply,
`POST /:id/contacted`); faqat birinchisi yoziladi; bosqichi 'new' dan boshqa —
ko'rilgan/bog'lanilgan. Yon menyu: `anketaUnseen`, `baseWeek` (/api/agency/today).
`test/sections.test.js`. Jonli: sanoqlar bazaga mos, Aziza "ko'rildi" 1→0.
KESH: CSS/JS endi `Cache-Control: public, no-cache` (304 bilan) — ilgari 1 soat
eski menyu ko'rinardi; panel sahifalarida `?v=2`. CI yiqilgan test tafsilotini
(expected/actual/qator) annotatsiyada beradi.

**VAKANSIYA.UZ SINOVI** (2026-10-22, Anas qarori): Anas o'z "vakansiya.uz"
Telegram kanaliga anketa havolasini tashlab oqimni sinaydi. Kanal kaliti
`vakuz` (`survey.CHANNELS`, havola oynasida birinchi va asosiy; `bd39cd1`,
jonli: `a_HMXT37_vakuz`, vakansiya havolasi 44 belgi). Ro'yxat bo'sh
ko'rinmasligi uchun «Работа в ресторане Уз» (@workinrestaurant) guruhining
22.10 e'lonlaridan 19 restoran "Kutilmoqda" mijoz (izohda manba, qo'shimcha
tel/TG) va 33 ochiq vakansiya yaratildi (ofitsiant 13, oshpaz 12, xostess 3,
kassir 3, barmen 2). Nomzodga restoran nomi ko'rinmaydi (`vac.forCandidate`).
Kunlik to'lov — `conditions` matnida (oylik maosh to'qilmagan). Shubhali
(karaoke/raqqosa), restoran bo'lmagan va kamsituvchi talabli e'lonlar olinmadi.
MODEL: ariza kelsa — 24 soatda nomzodga qo'ng'iroq, tekshirib, restoranga
"birinchi 3 nomzod bepul" bilan chiqish; rozi bo'lsa mijozga 3 sinov krediti
(Mijozlar → Kredit). Nomzodga kontaktdan oldin restoran nomini aytish.

**VAKANSIYA SHABLONI — NOMZOD UCHUN TAVSIF, JONLI** (2026-10-22, `99aa3e9`):
Anas "soxtaga o'xshaydi, hammasi bir xil" dedi. Sabablar: 13 ta "Ofitsiant ·
Toshkentda restoran", kunlik maosh matnda yashirin (maosh qatori 4/33),
sharoit bitta blok, "Bugun tasdiqlangan" asossiz. Yangi ixtiyoriy maydonlar
(`Vacancy`): `venue` (joy tavsifi NOMSIZ), `landmark`, `salaryPeriod`
(month|day|shift — salaryText "… / smena"), `payout` (daily|weekly|twice|
monthly), `perks` (th-i18n PERK_KEYS, + tajribasiz, talaba), `duties`,
`requirements` (bandlar, ≤6), `hook` (e'londagi haqiqiy fakt), `verifiedAt`.
ISHONCH (`forCandidate.trust`): verified — agentlik ish beruvchiga
qo'ng'iroq qilib "Tekshirildi" bosgan (`POST /api/vacancies/:id/verify`),
client — faol mijoz, posted — faqat "Joylandi: N kun oldin". Talab bandlarida
minExp/yosh takrorlanmaydi (jadvalda bor). Nomzod kabineti (profil.html):
karta — sarlavha, joy, maosh/davr, to'lov, 3 belgi, jalb; batafsil —
Vazifalar/Talablar/Ish sharoiti/Afzalliklar. 33 ta import vakansiya qayta
yozildi (maosh 16 tasida — qolganlarida e'londa raqam yo'q edi). Mijoz
Mini App formasi yangi maydonlarni hali bermaydi.

**ARIZA OQIMI — QAYTA QURILDI, JONLI** (2026-10-22, `5406931`..`2fcc5be`):
Anas: "bosdim, hech narsa bo'lmadi". Sabab: kabinet xatoni `alert()` bilan
ko'rsatardi — Telegram ichida chiqmaydi, tugma jimgina qaytardi (bazada 33
yangi vakansiyaga 0 ariza). Eng ehtimolli xato — initData 24 soatdan eskirgan
(guard endi `code:'expired'` qaytaradi). profil.html'da `alert()` QOLMADI —
xato oyna ichida (`fail()`), har biriga yechim tugmasi. Ariza oynasi: profil
tekshiruvi (ism+telefon majburiy), ixtiyoriy xat (`message`), muvaffaqiyat
ekrani 3 qadam bilan. Apply xato kodlari: no_name, no_phone, bad_phone,
closed, duplicate. HAYOT YO'LI — `services/appLife.stepsFor` (saqlanmaydi,
yig'iladi): Application (yuborildi, ko'rib chiqildi — agencySeenAt/seenAt,
HR bog'landi — contactedAt, taklif/rad) + Shortlist elementi (suhbat sanasi,
natija). Nomzodga Telegram: taklif qilindi / rad (yumshoq) — panel ham, mijoz
Mini App ham (`appLife.notify`; 'open' yo'lida reveal() o'zi yozadi).
Panel `/arizalar.html`: hamma vakansiyalar bo'yicha bitta quti
(`GET /api/vacancies/applications/inbox`, tab new/work/done), ko'rilmagan,
"N kundan beri javobsiz", Qo'ng'iroq/Bog'landim (`POST .../applications/:id/
seen|contacted`), taklif, ikki bosqichli rad. Yon menyu: Arizalar
(`appsUnseen`). `test/applications.test.js`. Anas nomzod akkauntidan ariza
berdi — "Arizalarim"da bosqichlar chiqdi (2026-10-22). Xat maydoni Anas
qarori bilan olib tashlandi (ko'k yoqa uchun ortiqcha). Kartani bosish:
mijozda rezyume (`wireCardTap`, tugmalar `CARD_SKIP`), nomzodning arizasida
kompaniya (kontakt ochiq) yoki vakansiya (`72050ee`).

**NOMZODNI USHLAB QOLISH** (2026-10-22, `37b8005`): anketa tugagach nomzod
"Rahmat" ekranida qolmaydi — 2 s da o'zi `profil.html#jobs` (ariza bergan
bo'lsa `#apps`); ekranda "Sizga mos N ta ish" (finish javobida `jobs`,
`matches`, `next` — nomzod kabineti ro'yxati qoidasi bilan bir xil). initData
sahifalar orasida saqlanadi (telegram-web-app.js sessionStorage). Botdagi
rahmat va qaytgan nomzodning `/start` xabari — "💼 Ishlarni ko'rish" /
"👤 Profilim" tugmalari bilan. Chala anketa eslatmasi — pastda.
`test/unit.test.js` endi hamma marshrut faylini yuklaydi (sintaksis xatosi CI'da).
`/start` birinchi xabari (`97ffb4f`, `telegram.js hookText`, HTML): ism bilan
salom, kimmiz, HOZIR nechta ochiq ish va 5 ta asosiy lavozim (bazadan —
kabinet ro'yxati qoidasi), to'rt va'da ("HR 24 soat ichida qo'ng'iroq
qiladi" — jamoa majburiyati), "📝 Anketani boshlash · 3 daqiqa"; vakansiya
havolasida qo'shimcha qator. uz/ru, rus ko'plik shakllari. Nomzodni
Telegramdan uzish — panel Telegram oynasida (`POST /api/recruitment/:id/tg/
unlink`, rezyume qoladi; `abced18`). Farina (hh) test akkauntidan uzildi.

**ANKETA QISQARTIRILDI — PROD'GA YOZILDI** (2026-10-22, Anas qarori): ko'k yoqa
uchun 20–24 savol ko'p edi. To'rtala anketada qoldi: role, experience,
startWhen, shift, salary, fullName, birthDate, phone, location, russian,
photo, consent (+ c_kuxnya oshpazga). Olib tashlandi: lastJob, gender,
english, sanitary, c_sanit, study, c_vaqt, c_bron, c_sex, c_stol, c_kassa
(konstruktorning "Olib tashlangan standart savollar" menyusidan qaytadi).
Nomzod ko'radi: umumiy 12 (oshpaz 13), xostess/ofitsiant 11, oshpaz 12.
(2026-10-23: `experience` o'rnini `lastJob` — ish tajribasi ekrani oldi, soni o'sha.)
Qolgan savollar mazmuni o'zgarishsiz (solishtirildi). Matn "2 daqiqa"
(`a837df7`). Diqqat: `survey.template()` (yangi agentlik/upgrade) hali
eski uzun ro'yxat — kerak bo'lsa shablonni ham qisqartirish.

**ANKETADA ISH TAJRIBASI — PROD'GA YOZILDI** (2026-10-23, `27823c5`..`86084c3`):
Anas: "rezyumeda deyarli hech narsa yo'q, filtr qilib bo'lmaydi". "Qancha
tajribangiz bor?" o'rniga "Qayerda ishlagansiz?" (`lastJob`, tur `work`):
tepada "Tajribam yo'q" almashtirgichi (javob `'none'`), aks holda 1–3 ish joyi
— joy nomi, lavozim, muddat oralig'i (`th-i18n` WORK_ROLES, WORK_DURS:
6 oygacha · 6 oy–1 yil · 1–3 · 3–5 · 5+). Oy/yil, vazifalar, izoh ATAYLAB yo'q
(birinchi variant "juda yuzaki va qiyin" deb rad etildi). Dizayn iOS
Sozlamalari: guruhlangan qatorlar, Lavozim/Muddat pastdan ✓ ro'yxatli oyna
(`openSheet`, Telegram BackButton avval oynani yopadi). Javob ->
`Candidate.workHistory` (company/position/period), `experienceYears` =
oraliqlar PASTKI chegarasi yig'indisi (`DUR_MONTHS`; panelda anketa
nomzodiga "1+ yil"), `experienceSummary`. Eski `experience` savoli
`legacyQuestions()` da (katalog, eski anketalar buzilmaydi). Panel kartasi:
"Ish tajribasi" bloki — ro'yxatda workHistory yo'q, karta ochilganda
`GET /api/recruitment/:id` dan olinadi (hh nomzodlarida ham chiqadi), Smena
qatori, tarix "Qo'shildi · manba", anketa nomzodida AI qatori yo'q.
Prod: 4 anketada `experience` o'rnida `lastJob` (zaxira bilan solishtirildi —
boshqa hech narsa o'zgarmadi). Jonli: fayllar, prod anketalari, hh kartasida
blok. **Telegramda nomzod sifatida HALI TO'LDIRILMAGAN.** Eski anketa
nomzodlarida (oldin to'ldirganlar) workHistory yo'q.

**TARIFLAR VA TO'LOV — DEPLOY QILINDI** (2026-10-23, `cfde213`): Anas bilan
kelishilgan (birinchi 20 restoran uchun, keyin 690k/1.29m/3.99m): Base 499 000 /
14 kun / 10 kontakt, Pro 999 000 / 30 kun / 30, Max 2 999 000 / 30 kun / "cheksiz"
(ichki 100) + shaxsiy HR; bepul sinov 3 kontakt / 7 kun (bir marta). Kafolat:
Base/Pro — kamida 5/15 ta tekshirilgan nomzod, bo'lmasa muddat uzayadi; Max —
oy ichida 1 xodim ishga chiqadi, bo'lmasa keyingi oy bepul; shart: maosh bozor
darajasida, 48 soatda javob, oshpaz/menejer kafolatsiz. Jadval YAGONA —
`src/data/plans.js`. Tarif = kredit (`credits.purchase`) + `Client.plan`
(key/endsAt); qolgan kreditlar yangi tarifga o'tadi, muddat tugaganda yonadi
('expire'), 3 kun oldin eslatma — `billing.tick` soatlik cron ichida (kunduzi).
Buyurtma `Order`; faollashtirish YAGONA — `billing.activate` (takror xavfsiz):
Payme Merchant API (`services/payme.js`, `/api/pay/payme`, Basic Paycom:KEY,
tiyin, 12 soat timeout), Click SHOP API (`services/click.js`,
`/api/pay/click/prepare|complete`, md5 imzo), qo'lda — panel `/tolovlar.html`
yoki botdagi "✅ To'landi" tugmasi (`bo:`). Kalitlar Render env'da:
`PAYME_MERCHANT_ID`, `PAYME_KEY` (`PAYME_TEST=1` sinov kassasi), `CLICK_SERVICE_ID`,
`CLICK_MERCHANT_ID`, `CLICK_SECRET_KEY` — yo'q bo'lsa Mini App faqat "Menejer
orqali" taklif qiladi. **Merchant shartnoma (YaTT/yuridik shaxs) hali YO'Q** —
avtomatik to'lov jonli sinalmagan; endpoint'lar kalitsiz to'g'ri rad etadi.
Mini App: balans oynasida tarif holati, "Tarif tanlash" -> kartalar -> to'lov
usuli. `test/billing.test.js`. Taqdimot va savdo rejasi artifact'larda (Anasda).

**TO'LOV 2-BOSQICH — DEPLOY QILINDI** (2026-10-24, `a163f23`): rasmiy hujjatlar
o'rganildi (developer.help.paycom.uz, docs.click.uz, developer.uzumbank.uz).
Payme: sinov sahifasi `test.paycom.uz`; boshqa faol tranzaksiyali buyurtmaga
Create -31008 (sandbox talabi), CheckPerform -31099; 12 soat Payme `time` dan
(`paymeTime`), GetStatement shu bo'yicha; ichki xato -32400; Cancel state 2 dan
-2 — `billing.refundOrder` (faqat tarif kreditlari ishlatilmagan bo'lsa;
oldingi tarif `Order.prevPlan` dan tiklanadi), aks holda -31007; SetFiscalData
saqlanadi; fiskal `detail` — `PAYME_IKPU`+`PAYME_PACKAGE_CODE` (+`PAYME_VAT`).
Click: tekshirish tartibi rasmiy kutubxonadagidek (-8,-1,-3,-5,-6,-4,-2,-9),
summa ±0.01, havola `/services/pay/?..amount=N.00`. **Uzum Bank Merchant API**
(`services/uzum.js`, `/api/pay/uzum/check|create|confirm|reverse|status`,
Basic `UZUM_LOGIN:UZUM_PASSWORD`, `UZUM_SERVICE_ID`, xato HTTP 400 + errorCode,
confirm 30 daqiqa). Buyurtmada qisqa `code` (8 raqam) — Uzum'da qo'lda yoziladi;
deep link `uzumbank.uz/open-service` RASMIY EMAS (Uzum bilan tasdiqlash).
Yangiliklar: **kafolat avtomatik** (`billing.guaranteeProgress`: davrda kontakti
ochilgan yoki candidate_ok nomzodlar, Max — hired; bajarilmasa `tick` muddatni
bir marta `plan.days` ga uzaytiradi, `bill.extended`); **kam balans** (reveal
dan keyin ≤2 — botda Pro taklifi `?open=plans`, davrda bir marta `plan.lowAt`);
faol tarifda yangilash muddat OXIRIDAN; **avto-yangilash** (`paymeSubscribe.js`:
karta Mini App'da to'g'ridan-to'g'ri Payme'da tokenlanadi, server cards.check,
1 kun oldin receipts.create+pay, tarifni Merchant API yoqadi; kafolat
bajarilmagan bo'lsa yechilmaydi; `PAYME_SUBSCRIBE=1`); **hisob-faktura**
(provider `invoice`, kompaniya+STIR); **oferta** `/oferta.html` (uz/ru, LOYIHA —
rekvizitlar `[ ]`, yuristga ko'rsatish kerak); **tavsiya** (`Client.referralCode`,
`ref_<kod>` botda kutilmoqda mijoz yaratadi, birinchi to'lovda ikkalasiga +3).
Mini App `alert()` -> `showMsg` (TG.showAlert). `test/billing-extra.test.js`.
Jonli: endpoint'lar kalitsiz to'g'ri rad etadi, oynalar soxta ma'lumot bilan
tekshirildi. Merchant shartnoma bo'lmagani uchun haqiqiy to'lov HALI SINALMAGAN.
**SERVICE WORKER**: `sw.js` (RestoOne PWA, panel sahifalari `utils.js` orqali
o'rnatadi, scope `/`) JS/CSS'ni "avval kesh" berardi — deploydan keyin ?v=
o'zgarmagan skript abadiy eski qolardi. Endi JS/CSS tarmoqdan (v6 kesh).

**KARTAGA O'TKAZMA — DEPLOY QILINDI** (2026-10-25, `29fd1f6`, Anas qarori: merchant
shartnomasigacha yarim avtomat). Qoida YAGONA — `services/cardPay.js`. Rekvizit
`Restaurant.payCard` (panel To'lovlar -> "Kartaga o'tkazma", Luhn ogohlantirish,
o'zgarsa admin chatiga xabar). Mijoz: tarif -> "Kartaga o'tkazma" -> karta, aniq
summa, nusxa tugmalari, buyurtma №, ixtiyoriy "kimning kartasidan" -> "To'ladim"
(`claimedAt`) -> "Tekshirilmoqda" (5 s da o'zi yangilanadi) -> "Tasdiqlandi". Botga
ham rekvizit xabari (HTML, <code> — bosib nusxa) va "✅ To'ladim" (`pc:`). Agentlikka
botda "✅ Pul tushdi — yoqish" (`bo:` -> billing.activate) / "❌ Tushmadi" (`bx:` ->
reject, mijozga xabar, qayta "To'ladim" mumkin). Bir tarifga ikkinchi buyurtma
ochilmaydi. `billing.tick`: 3 soat "To'ladim" yo'q -> mijozga eslatma, 72 soat ->
bekor, "To'ladim" 2 soat tasdiqlanmasa -> agentlikka eslatma. Yon menyu sanog'i
faqat "To'ladim" bosilganlarni oladi. `test/cardpay.test.js`. Jonli: oynalar soxta
ma'lumot bilan tekshirildi; HAQIQIY karta hali kiritilmagan (Anas panelda kiritadi).
CI: yiqilgan test fayli bloki "Yiqilgan fayl tafsiloti" annotatsiyasida (sintaksis
xatosi ham ko'rinadi).

**MINI APP "HISOB" BO'LIMI — DEPLOY QILINDI** (2026-10-25, `d57c2f7`, Anas: "balans,
tariflar, to'lov juda yuzaki"). Pastki menyuda 5-tab `tHS` (Lucide wallet), `loadAccount`/
`renderAccount`: balans kartasi (kontakt soni, tarif, muddat chizig'i — 3 kun qolsa sariq),
kutilayotgan to'lov/avto-yangilash xatosi bannerlari, kafolat halqasi, bepul sinov,
tariflar (segment Base/Pro/Max + batafsil: narx, kontakt narxi, 3 ko'rsatkich, imkoniyatlar),
ro'yxat (avto-yangilash, tavsiya, oferta, yordam), Tarix (To'lovlar | Kreditlar). Hisobda
tepadagi `.chead` yashiriladi (`#cabMode.on-hs`). `showCredits`/`showPlans` endi shu
bo'limga olib boradi. To'lov — `choosePay`: buyurtma xulosasi (muddat oralig'i — faol
tarif oxiridan, balans X -> Y, kafolat, jami), to'lov usuli radio ro'yxati, oferta roziligi,
yopishqoq "To'lash". `/api/ma/plans` endi `history` (oxirgi 20 buyurtma, holati bilan) va
`current.startedAt` beradi. Ikonkalar `AIC` (`IC` band — bir nom ikki marta e'lon qilinsa
butun Mini App oq ekran bo'ladi). Lokal ko'rib chiqish: `.preview/` (git'ga kirmaydi:
`.git/info/exclude`) + `.claude/launch.json` "preview-static" (PowerShell HttpListener,
public/ ni beradi, `/__p/` — soxta API bilan sahifa).

**YAGONA DIZAYN v2 — DEPLOY QILINDI** (2026-10-26, `1fe4cf2`, Anas: "Hisob dizayni
yoqdi, hamma qismi shunday bo'lsin, tepadagi balans kerak emas"). miniapp.html: `.chead`
(balans qatori) OLIB TASHLANDI — o'rniga katta sarlavha `.lt` (restoran nomi + bo'lim
nomi `ltTitle`, Vakansiyada "+ Yangi" `ltAct` -> `bNewV`); balans faqat Hisob bo'limida.
Har uch sahifa (miniapp, profil, anketa) `<style>` oxirida "YAGONA DIZAYN v2" bloki —
oldingi qoidalar ustidan yozadi: 18px chegarasiz kartalar, kapsula chiplar (`--th-*-soft`),
to'ldirilgan tugmalar (`--th-fill`), KPI plitkalar, guruhlangan suhbatlar ro'yxati,
pastdan oyna (tutqich, yumaloq ✕). Nomzod profili — gradient karta (Hisob balansi bilan bir
xil), Ish o'rinlari/Arizalarim/Xabarlar katta sarlavhali. Yangi komponent qo'shsangiz —
shu blokdagi tokenlar bilan.

**NOMZOD PROFILI KARTASI RANGI — DEPLOY QILINDI** (2026-10-26, `7bd2810`): nomzod kartasi
rangini o'zi tanlaydi — 8 ta BOSIQ rang (To'q ko'k, Grafit, Zumrad, Dengiz, Bordo, Siyohrang,
Chang-pushti, Bronza), `services/profileStyle.js`, `PATCH /api/cand/style`,
`Candidate.profileStyle`. Boshlang'ich rang — Telegram profil rangidan (`tg.getChat` ->
`profile_accent_color_id`, eng yaqin bosiq rangga), bo'lmasa to'q ko'k. Jinsga qarab avtomatik
rang YO'Q (Anas taklif qildi, rad etildi: jins noma'lum, kamsitish xavfi). Birinchi variant (16
yorqin gradient + emoji naqsh + oltin rozetka) Anas: "juda bachkana, professional emas" —
olib tashlandi. Tasdiq belgisi — oq doira ichida ✓ (`phoneVerified`). Faqat o'z kabinetida.

**VAKANSIYA — TO'LIQ EKRAN SAHIFA, DEPLOY QILINDI** (2026-10-26, `6a8b114` nomzod,
`d313d17` mijoz): pastdan oyna o'rniga o'ngdan suriladigan sahifa (`.vp`, z-index 65 —
suhbat 60 va oyna 70 orasida). Nomzod (`profil.html showJob`): sarlavha, joy, maosh, shartlar
plitkalarda, Vazifalar/Talablar, "Ariza berish" doim pastda, Ulashish ->
`t.me/<bot>?start=v_<id>_ref` (`/api/cand/me` endi `bot` beradi), `profil.html#v=<id>`
havolasi. Mijoz (`miniapp.html showVacancy`, `#vx`): holat, voronka, arizalar, nomzodlar,
shartlar, ⋯ menyu, pastda "Mos nomzodlarni ko'rish"; qidiruvga o'tilsa sahifa ochiq qoladi
(`vp-lock` vaqtincha olinadi, `backToCab` qaytaradi). Telegram "Orqaga": oyna -> qidiruv
kartasi -> vakansiya sahifasi (`onTgBack`, `syncBack`).

**ANKETA C VARIANT + TALABA + NOMZOD KABINETI TUZATISHLARI** (2026-10-23,
`4addf87`..`6689dea`): ish tajribasi ekrani — REZYUME KARTALARI (Anas uchta
variantdan C'ni tanladi): bo'sh holatda "Ish joyi qo'shish" (pastki tugma) va
"Hali tajribam yo'q" havolasi; qo'shish/tahrir pastdan oynada 3 bosqich (joy ->
lavozim (emoji) -> muddat), matn bosqichida oyna butun ekran (iOS'da
klaviatura ko'tarish kodi oynani tepaga chiqarib yuborardi — olib tashlandi).
"Talabamisiz?" (study: Kunduzgi/Kechki ta'lim/Masofaviy/Yo'q) shablonda smena
o'rnida, `STUDY_SHIFT` bilan smena javobdan yoziladi; shift `legacyQuestions`da.
Prod: 4 anketada `shift` o'rnida `study` (zaxira bilan solishtirildi — boshqa hech narsa
o'zgarmadi). Ko'chirish jonli ishladi: 3 anketa nomzodiga `experienceMonths` yozildi.
BARCHA SAVOLLAR MAJBURIY (Anas, 2026-10-23): prod'dagi 4 anketada rasm (3 tasida) va
oshpazda rus tili ham majburiy qilindi, shablon ham (jins — ixtiyoriy, anketalarda yo'q).
Rasm majburiyligi tugatishni kamaytirishi mumkin — anketa statistikasida (`dropAt`) kuzatish.
`Candidate.experienceMonths` — 0 yil, lekin 6–12 oy ishlagan "Tajribasiz" bo'lib
chiqardi (mijoz kartasi, profil); eski anketa nomzodlari server ishga tushganda
`services/migrations.js` bilan to'ldiriladi. Panel kartasi: anketa nomzodida
rezyume maydonlari (email, ko'nikma, fayl) yo'q — "Anketa javoblari" rawText'dan
(`ankAnswers`, standart savollarga qisqa nom). Nomzod kabineti: Tajriba
(`expText`), Smena yozuvi (xom kalit emas), "O'zingiz haqingizda" anketa tizim
matnini ko'rsatmaydi (`autoSummary`), ishlar ro'yxatida qidiruv va filtr
(Hammasi / Sizga mos / lavozim), pastki menyuda o'qilmaganlar SONI (ikkala
Mini App), qadalgan "TalentHub" chatida o'qilmaganlar (`Candidate.supportSeenAt`,
`chat.supportUnread`).

**ADMIN TEST REJIMI — DEPLOY QILINDI** (2026-10-23, `0252539`..`126903c`):
botda `/test` (faqat agentlik admin chati — `Restaurant.telegram.adminChatId`):
👔 Mijoz · 👤 Nomzod · 🛠 Admin · 🔄 Anketani qaytadan (callback `tm:`).
Qoida YAGONA — `services/testMode.js`, holat `TestMode` (rejim, sinov mijozi/
nomzodi, test rejimidan oldingi ulanishlar `saved`). Bot va Mini App'lar odamni
FAQAT tgChatId bo'yicha taniydi — rejim almashganda sinov yozuvi akkauntga
ULANADI, boshqalari uziladi (mavjud kod o'zgarmagan); admin rejimida oldingi
ulanishlar tiklanadi. Test rejimida (mijoz/nomzod) admin chati tarmog'i
chetlab o'tiladi (admin reply faqat admin rejimida). Sinov mijozi — «🧪 Sinov
restoran» (`Client.isTest`, kredit 2 dan kam bo'lsa 5 gacha `credits.bonus`
bilan). Sinov nomzodi — test rejimida to'ldirilgan anketadan
(`SurveyResponse.isTest` -> `Candidate.isTest`; telefon bo'yicha haqiqiy profilga
ulanmaydi). "Anketani qaytadan": shu akkaunt SurveyResponse'lari o'chadi, sinov
nomzodi uziladi (panelda "🧪 SINOV" bo'lib qoladi), keyingi /start — yangi odam.
HIMOYA: `shortlist.reveal` — sinov mijozi faqat sinov nomzodini ochadi (holat va
kreditdan OLDIN); `candidateSearch` — sinov nomzodi faqat `includeTest`
(sinov mijozi / sinov vakansiyasi) qidiruvida; `Vacancy` pre-validate hook —
sinov mijozining vakansiyasi `isTest`, haqiqiy nomzodlarga ko'rinmaydi;
"Bugun", "Anketadan", anketa statistikasi, arizalar sanog'i, ochiq ishlar soni
sinov yozuvlarini hisoblamaydi. `test/testmode.test.js`. Jonli: deploy'dan
oldin va keyin sanoqlar bir xil, webhook sog'. **Telegramda /test HALI
BOSILMAGAN** (Anas sinaydi).

**CHALA ANKETA ESLATMASI — JONLI ISHLADI** (2026-10-23, `85cfbdb`): botda
/start bosib anketani ochmagan yoki yarmida qoldirganlarga bot yozadi.
Qoida YAGONA — `services/reminders.js`: faqat `started`, 7 kundan yangi;
1-eslatma 2 soatdan keyin, 2-(oxirgi) 22 soatdan keyin, keyin jim; tunda
emas (Toshkent 22:00–09:00); shu Telegram nomzodga/mijozga ulangan yoki
boshqa anketani tugatgan bo'lsa — yozilmaydi; 403 (bloklagan) ->
`remindStop`. Matn ikki xil (ochmagan / yarmida — "Davom ettirish",
javoblar saqlangan), tugma `anketa.html?r=<id>`. Chaqiruvchi —
`.github/workflows/reminders.yml` (soatlik :20, qo'lda ham) ->
`POST /api/cron/reminders`, sarlavha `X-Cron-Secret` = Render va GitHub'dagi
`CRON_SECRET` (ikkalasi BIR XIL; Render'da Environment Variables, Secret
Files EMAS). `{dry:true}` — kimga ketishini ko'rsatadi. Logda faqat sonlar.
Jonli: birinchi ishga tushishda 7/7 yuborildi (6 ochmagan, 1 yarmida),
qayta tekshiruvda navbat 0. `test/reminders.test.js`.

**MIJOZ VAKANSIYA FORMASI, NOMZOD KABINETI RUSCHA, JONLI CHAT — DEPLOY
QILINDI** (2026-11-03, `8ce0030`..`368caac`, CI 83/83):
- Mijoz Mini App vakansiya formasi panel bilan teng: maosh davri, to'lov
  tartibi, afzalliklar (bosiladigan belgilar `.pk`), joy, mo'ljal, asosiy
  afzallik, vazifalar, talablar; vakansiya sahifasi ularni ko'rsatadi.
- Nomzod kabineti (profil.html) uz/ru: matn lug'atda `cb.*` (statik HTML —
  `data-t`/`data-tph`/`data-tal`, `applyStatic()`), profil oxirida "Til"
  UZ | RU -> `PATCH /api/cand/me {lang}`. Server (`routes/candidate.js`):
  miniapp.js kabi til middleware + `errText`, guard `Candidate.lang` va
  `Candidate.tgLang` (Telegram tili, bot xabarlari uchun). `vac.forCandidate(v,
  cl, lang)` — sarlavha (avtomatik bo'lsa), maosh, to'lov, afzalliklar, joy;
  `appLife.stepsFor(a, item, lang)` va `notify` (`al.*`, `resolve(lang, tgLang)`).
  Qo'lda yozilgan erkin matn (venue, hook, vazifalar) yozilgan tilida qoladi.
  Hali o'zbekcha: nomzod boti (/start dan tashqari), anketa matnlaridan
  tashqari tizim xabarlari, AI xulosalari.
- Chat jonli: Mini App'ga server push qila olmaydi — ochiq suhbat 4 s,
  ro'yxat 12 s, o'qilmaganlar 30 s (`liveTick`), fonda to'xtaydi;
  `MSG_SIG` — o'zgarmasa qayta chizilmaydi, yuqoriga aylantirilgan bo'lsa
  joyida qoladi. Ikkala faylda bir xil — birini o'zgartirsangiz ikkinchisini ham.
- Telegramda haqiqiy akkaunt bilan HALI SINALMAGAN.

**SUHBATNI AVTOMATIK KELISHISH — DEPLOY QILINDI** (2026-11-08, `a63f94f`..`1f2b6f4`,
CI 94/94). Hook: "suhbatga kelmagan nomzod uchun pul to'lamaysiz". Qoida YAGONA —
`services/interviews.js`, yozuv `Interview` (status offered/scheduled/confirmed/done/
declined/expired/noshow/conflict/cancelled). Mijoz Mini App kartasida "Suhbat" qadami
-> `ivSheet`: "Nomzod tanlasin" (kunlar + soat oralig'i -> `Client.ivPrefs`, keyingi
safar saqlanadi) yoki "Aniq vaqt"; manzil. Nomzodga botda 3 kun × 4 vaqtgacha tugma
(`makeSlots`: hozirdan 3 soat keyin, shu mijozning band vaqtlari ±30 daq chiqariladi),
tanlasa tanlov elementi `interview` + `interviewAt` (`markItem`). Eslatma: 24 soat oldin
(kamida 25 soat oldin belgilangan bo'lsa) va 2 soat oldin "✅ Boraman / ❌ Bora olmayman",
"🚶 Yo'ldaman" — mijozga xabar; 30 daqiqa qolib tasdiqlamasa mijozga ogohlantirish.
Suhbatdan 1 soat keyin ikki tomondan "keldimi?" (mijoz javob bermasa 20 soatdan keyin
bir marta qayta). "Keldi" -> "Ishga olasizmi?" (hired / o'ylayapman / not_fit sabab bilan).
KREDIT QAYTADI (`shortlist.refund`, yangi sabab `no_show`): nomzod "umuman bormayman",
24 soatda vaqt tanlamadi, mijoz "kelmadi" yoki nomzod "bormadim". Mijoz "kelmadi" +
nomzod "bordim" -> `conflict`, kredit qaytmaydi, agentlik admin chatiga ⚠️. Har qaytish
admin chatiga ↩️ (suiiste'molni ko'rish uchun). Bot tugmalari `iv:<amal>:<id>[:<arg>]`
(`CB_RE`, amal harf+raqam — `h1`), faqat egasining chatidan. Nomzod Telegramda bo'lmasa
(hh) — eski qo'lda sana. Rejali qism `tick()`: server ichida HAR 2 DAQIQA (server.js
`setInterval` — GitHub cron 34 daqiqagacha kechikadi, "2 soat oldin"ga yaramaydi; server
UptimeRobot bilan uyg'oq) + `/api/cron/reminders` zaxira; har xabar oldidan bayroq atomik.
Mini App kartada holat qatori (`ivLine`, emoji'siz), "Keldi / Kelmadi" (`POST
/api/ma/interviews/:id/outcome`), faol suhbatni "Boshqa vaqt" / "Bekor qilish".
`test/interviews.test.js`. **Telegramda HALI SINALMAGAN** — to'liq sinov uchun IKKI
akkaunt kerak (mijoz va nomzod bir vaqtda ulangan bo'lishi kerak; /test bitta akkauntda
faqat bittasini ulaydi).

**ARIZADAN KEYIN BOTDA TEKSHIRUV + MOSLIK BALI — DEPLOY QILINDI** (2026-11-09,
`50922de`, CI 102/102). HR har arizachiga qo'ng'iroq qilmasin. `services/prescreen.js`:
`applications.submit` dan keyin (Telegramdagi nomzodga) botda savollar — shartlar (joy,
smena, maosh) mosmi (✅ / 💬 maosh / ❌ -> sababi: maosh/joy uzoq/smena/boshqa, keyin
tugaydi), qachondan chiqadi (anketada `availableFrom` bo'lsa so'ralmaydi — `startPre`,
raqamlash "1/2"), yo'l qancha (30/60/90/bilmayman), ixtiyoriy 20-30 s OVOZLI TANISHUV
(nomzod chatidagi ovozli xabar `takeVoice` bilan oxirgi savoldagi arizaga yoziladi,
48 soat). Javoblar `Application.screen`; tugmalar `ps:<f|w|s|c|v>:<appId>:<qiymat>`,
faqat egasining chatidan; 3 soatda javob bermasa bitta eslatma (kunduzi, server
taymeri). MOSLIK BALI `services/matchScore.js` — SAQLANMAYDI, har ko'rsatishda: lavozim
25, tajriba 20, maosh 15 (`parseMoney` "4-5 mln" -> 4 000 000, faqat oylik vakansiya),
yo'l/tuman 10, smena 10, qachondan 10, shartlarga roziligi 10; AI yo'q, jins/yosh
ATAYLAB yo'q. Mijoz Mini App: arizada "86% mos" (yashil ≥75), 4 tagacha sabab
(yashil/qizil), "Bot savollariga javob kutilmoqda", "Ovozli tanishuv · 0:27" — ovoz
mijozning TELEGRAM CHATIGA yuboriladi (`POST /api/ma/applications/:id/voice`, sendVoice
file_id bilan; OGG iOS Mini App'da ishonchsiz). Qaror qilinmagan arizalar ball bo'yicha
tepada (`appOrder`). Panel `arizalar.html`da ball HALI yo'q. `test/prescreen.test.js`.
**Telegramda HALI SINALMAGAN.**

**VAKANSIYA KANALGA O'ZI CHIQADI + MOS NOMZODLARGA XABAR — DEPLOY QILINDI** (2026-11-09,
`31b5afc`, CI 109/109). `services/jobPost.js`. Kanal — `Restaurant.telegram.jobChannel`
(panel Vakansiyalar -> "Kanal": "@kanal" / t.me havola; saqlashda bot huquqi
tekshiriladi — `getChatMember`, kanalda "Xabar joylash" huquqli ADMIN bo'lishi shart),
zaxira `JOB_CHANNEL` env. Server taymeri (`tick`, 2 daqiqa): ochiq + listed + sinov emas
+ hali joylanmagan + `createdAt`/`confirmedAt` >= `jobChannelSince` (kanal ulangan payt —
eski vakansiyalar o'zi chiqmaydi, panelda "Kanalga joylash") vakansiyani kunduzi
(09–21), tick'da 3 tagacha HTML post qiladi: sarlavha, joy tavsifi, 📍/💰/🕒/✅, jalb,
vazifa/talab 3 tadan, RESTORAN NOMISIZ, tugma `t.me/<bot>?start=v_<uuid>_vakuz` (anketa ->
ariza shu vakansiyaga). `Vacancy.channelPost` {chatId, messageId, url, postedAt, closedAt};
yopilsa yoki listed=false — postga "❌ YOPILDI", tugma olinadi (kechasi ham). Joylanganda
`alertCandidates`: Telegramdagi, jobStatus≠not_looking, `jobAlertsOff`≠true, sinov emas,
shu lavozim (`guessRole` ruscha ham), ariza bermagan, `jobAlertAt` 20 soatdan eski,
`matchScore` >= 55 — eng moslari 40 tagacha, "💼 Sizga mos ish" + profil.html#v= +
"🔕 kerak emas" (`ja:off`). Mijozga "kanalga chiqdi, N ta nomzodga yozildi" (havola bilan);
Mini App vakansiya sahifasida "Kanalda e'lon qilingan · Ko'rish ›". `test/jobpost.test.js`.
**Kanal hali ULANMAGAN** — Anas botni kanalga admin qilib, panelda "Kanal"ni saqlashi kerak.

**ISHGA OLINGANDAN KEYIN KUZATUV + KAFOLAT + ISHONCHLILIK — DEPLOY QILINDI** (2026-11-09,
`cce312f`, CI 116/116). `services/placements.js`, yozuv `Placement` — `shortlist.setClientState`
'hired' bo'lganda yaratiladi (Mini App, bot "Ha, olaman", panel natijasi — hammasi shu
nuqtadan). Server taymeri: 1-, 7-, 30-kunda (10:00–20:00) mijozga "ishga chiqdimi / hali
ishlayaptimi?" (✅/❌), nomzodga "ish qanday?" (👍 / 😐 muammo bor — agentlik admin chatiga
⚠️ telefon bilan, bir marta / ❌ ketdim). Faqat joriy bosqich so'raladi (eskisi o'tkazib
yuboriladi); 33 kundan o'tib ketmaganlar — `done`. 30 KUN ICHIDA KETSA — KAFOLAT
(`markLeft`): vakansiya qayta ochiladi (open, listed, `channelPost` tozalanadi — jobPost
yangi post qiladi va mos nomzodlarga yozadi), mijozga +1 kredit (`credits.bonus`, "keyingi
kontakt bepul"), nomzod `jobStatus` yana 'active'; agentlikka 🛡. O'chirish —
`REPLACE_GUARANTEE=0` env. ANAS TASDIQLADI (2026-11-09): +1 kredit qoladi, HAMMA tariflarda;
oshpaz va menejer — kreditsiz (oferta 5-band), faqat vakansiya qayta ochiladi (`pl.reopened`).
Hisob bo'limida har tarifda `pl.fReplace`, oferta 5-bandida umumiy band (uz/ru). ISHONCHLILIK `services/reliability.js` (saqlanmaydi):
suhbatlar done/(done+noshow) — oldindan "bormayman" hisobga olinmaydi; ishda 30+ kun
qolgan. Mijoz anonim kartalarida (qidiruv, arizalar, tanlov, rezyume) "3/3 suhbatga
kelgan", "Oldingi ishda 1+ oy". Mini App ishga olingan kartada `plLine` ("Ishlayapti ·
7-kun", "Ketdi · kafolat: o'rniga qidirilmoqda"). `test/placements.test.js`.

**OVOZLI REZYUME + AI OVOZI — DEPLOY QILINDI** (2026-11-10, `e902f80`, `71f25ca`, CI 122/122):
botda anketa yonida "🎤 Ovoz bilan" (`vi:go`). Qoida YAGONA — `services/voiceIntake.js`, holat
anketaning o'zi (`SurveyResponse.mode:'voice'`, `vstep` consent -> wait -> review -> chase):
rozilik -> 9 savollik shablon (`vi.template`) -> nomzod gapiradi -> Gemini JSON (`VOICE_SCHEMA`)
-> javoblar anketa maydonlariga `survey.checkAnswer` orqali (noto'g'risi tashlanadi, variantlar
`{key, uz, ru}`) -> tasdiq -> yetishmaganini (rasm, telefon, variantli savollar) bot bittadan
so'raydi -> `survey.finalize` (anketa bilan BITTA qoida: dublikat, telefon tasdig'i, ariza).
Nomzodda `voiceIntro{fileId,dur}`, `prefersVoice`; mijoz rezyumeda "Ovozli rezyume" — Telegram
chatiga yuboriladi (`POST /api/ma/candidates/:id/voice`, faqat `clientKnows`). AI rekruter: nomzod
ovozi matnga aylanib agentga boradi; `prefersVoice` bo'lsa javob ovoz bilan (`services/tts.js`,
Aisha TTS `back.aisha.group`, `AISHA_API_KEY` bo'lmasa o'chiq, `AI_VOICE=0` — o'chirish; WAV ->
OGG ffmpeg-static). Thanks/agentlik xabari — `services/anketaDone.js` (anketa va ovoz uchun bitta).
Mijozning ovozli vakansiyasi QURILMAGAN (Anas: hozircha kerak emas). `test/voiceintake.test.js`.
KALIT (2026-11-10, `3beed7b`): Aisha kalitini endi VoiceLab beradi (voicelab.uz -> Разработчик ->
Ключи API, `vlk_...`) — BOSHQA API: `api.voicelab.uz/v1/tts`, Bearer, JSON, `voice_id` `/v1/voices`
dan (yoki env `VOICELAB_VOICE_UZ`/`_RU`), 202 bo'lsa navbat kutiladi; prefiks bo'yicha tanlanadi.
Kalit ruxsatlari: Преобразование текста в речь — Доступ, Голоса — Читать (boshqasi kerak emas;
faqat "Писать" bilan 403 insufficient_scope). Kalit Render RestoPro xizmatida `AISHA_API_KEY`.
Server ishga tushganda `tts.selfCheck` — Render Logs'da `[TTS] tayyor` / `[TTS] ISHLAMAYAPTI`.
Ovoz NOMI bo'yicha tanlanadi (`PREFER`: uz Gulnoza/Sardor/Lola, ru Alina/Vera; env
`VOICELAB_VOICE_UZ`/`_RU` — nom yoki id) — katalogdagi birinchi ovoz aksentli edi (Anas). JONLI: o'zbekcha sintez + OGG ishladi. Ruscha ovoz va Telegramdagi ovozli javob HALI SINALMAGAN.

**O'SISH FUNKSIYALARI — DEPLOY QILINDI** (2026-11-10, `9bcc29e`):
- MAOSH TAHLILI `services/market.js`: nomzodlar kutgan maosh (`parseMoney`, 1–50 mln) va ochiq
  oylik takliflar medianasi/p25/p75, 100 mingga yaxlitlanadi, KAMIDA 5 yozuv (bo'lmasa null —
  bitta odam maoshi ochilmasin), sinov yozuvlari yo'q. `advise`: low ≤ −15%, high ≥ +20%. Mini App
  vakansiya formasi va sahifasida `marketHint` (`GET /api/ma/market`). Ochiq sahifa `/maosh.html`
  (`GET /api/public/market`, agentlik — standart anketa egasi, 10 daq kesh) — sotuv uchun;
  restoran tugmasi `?start=emp_<manba>` -> botda "kutilmoqda" mijoz + admin xabari (`employerStart`).
- ISH BERUVCHI REYTINGI `services/employerRating.js`: 7/30-kun "ishlayapti" javobidan keyin
  xodimdan "maosh va shartlar va'da qilinganidek?" (`pl:py|pq|pn`, `Placement.payOk`); "yo'q" —
  agentlikka 🚩. Belgi (kamida 1 "ha", 0 "yo'q") nomzod kabinetida (`employerOk`) va kanal postida.
- DO'ST TAKLIFI: nomzod kodi `Candidate.refCode` (`/api/cand/me` yaratadi), havola
  `?start=f_<kod>` -> anketa `channel:'ref'`, `SurveyResponse.refBy` -> faqat YANGI nomzodga
  `referredBy`. Do'sti 30 kun ishlasa (`placements.tick` -> `rewardReferrer`, bir marta) — taklif
  qilganga xabar, agentlikka "N so'm to'lang" (`REFERRAL_REWARD`, standart 50 000; QO'LDA to'lanadi).
- BIRINCHI KUN PAKETI `services/onboard.js`: `placements.create` da xodimga `Client.onboard`
  (manzil — bo'sh bo'lsa suhbat/restoran manzili, vaqt, kim kutib oladi, kiyim, hujjatlar) va
  5 savollik standartlar testi (`data/onboardQuiz.js`, zal/oshxona; `ob:s|a`, javob atomik
  `quizStep`), natija mijozga. Mini App: Hisob -> "Birinchi ish kuni" (`GET/PUT /api/ma/onboard`).
- SMENA BOZORI (beta, BEPUL — kredit yechilmaydi) `services/shifts.js`, model `Shift`: Mini App
  Hisob -> "Smena bozori" -> e'lon (lavozim, sana, vaqt Toshkent, tungi smena ertasiga, 50k+ to'lov,
  1–10 kishi) -> mos nomzodlarga bot (shu tumandagi oldin, ko'pi 40, nomzodga 6 soatda bitta taklif,
  hired/not_looking/`shiftOptOut`/sinov yo'q; restoran nomi band qilguncha ko'rinmaydi) -> "✅ Olaman"
  atomik (`bookedN < slots`) -> mijozga ism+telefon, nomzodga manzil+telefon -> nomzod 2 soatgacha
  bekor qila oladi -> 2 soat oldin eslatma -> tugagach mijozdan "keldi/kelmadi" (bot yoki Mini App,
  `mark`), kelmadi — agentlikka 🚩. Natija `reliability` ga qo'shiladi ("N/M suhbat va smenaga kelgan").
  Nomzod kabinetida smenalar ro'yxati YO'Q — faqat bot.
`test/growth.test.js`. **Telegramda HALI SINALMAGAN.**

**NOMZOD KABINETIDA ISH TAJRIBASI VA FOTO TAHRIRI — DEPLOY QILINDI** (2026-11-13,
`ff898b5`, CI 143/143):
anketani eski shaklda to'ldirganlar va hh nomzodlarida ish tarixini kabinetdan
to'ldirib bo'lmasdi — filtr uchun ma'lumot yo'q edi. Profilim → "Ish tarixi" →
Tahrirlash: anketadagi rezyume kartalari oynasi (joy → lavozim → muddat, uch
qadam BITTA pastki oynada almashadi; Telegram "orqaga" avval qadamni qaytaradi,
keyin oynani yopadi), "Hali tajribam yo'q", qatorni o'chirish. QOIDA YAGONA —
`services/survey.js`: `cleanWork` (tekshirish) → `workSet` (maydonlar) →
`workToHistory`; anketa savoli ham shu yo'ldan o'tadi. Tajriba yillari
ro'yxatdan qayta hisoblanadi, lekin KAMAYMAYDI (rezyumedagi qiymat saqlanadi),
oylar — oraliqlarning pastki chegarasi. Nomzod O'ZI yozgan "o'zim haqimda"
matni ustidan yozilmaydi (`isAutoSummary`); bu qoida endi faqat serverda —
javobdagi `aboutAuto` (kabinetdagi nusxa `source==='anketa'` ga bog'liq edi,
hh nomzodida xato ishlardi). Rezyumedan kelgan vazifalar matni va asl muddat
("2019-2021") tahrirda yo'qolmaydi (`workRaw.desc/periodText`; muddat o'zgarsa
standart yozuv). hh qatorlari oynaga `historyToWork` bilan tiklanadi (lavozim —
`guessRole`, muddat — `durFromPeriod`: "2019-2021", "2 yil", "8 месяцев");
tanib bo'lmasa kartada "Muddatni tanlang" va Saqlash o'chiq turadi. Xom javob
(`Candidate.workRaw`, `workNone`) faqat JORIY ish tarixini bergan bo'lsa
ishlatiladi — agentlik paneldan tarixni o'zgartirsa oyna yangisidan tiklanadi
(`survey.workRows`). Rezyumeda 3 tadan ko'p ish joyi bo'lsa tahrirda
yo'qolmaydi (`cleanWork {max}`). Foto: kartadagi kamera tugmasi → tanlash /
o'chirish (brauzerda 800px, JPEG 80%; server `cleanPhoto` — anketa savoli bilan
bitta qoida); `Candidate.photoAt` rasm havolasida `?v=` bo'lib ketadi, aks holda
soatlik kesh eski rasmni ko'rsatardi. To'ldirilganlik ko'rsatkichiga ish tajribasi
(14) va foto (9) qo'shildi. Anketada "Tajribam yo'q" endi eski ish tarixini ham
tozalaydi (ilgari kartada "Tajribasiz" yozuvi ostida ish joylari qolardi).
Lug'atda yetishmagan `ank.w.none` qo'shildi (panelda "ank.w.none" matni chiqardi).
`test/candprofile.test.js`. Brauzerda (Chromium, soxta API bilan — avval lokal,
keyin JONLI sahifada) oqimlar tekshirildi: qo'shish, tahrir, o'chirish, "tajribam
yo'q", muddatsiz hh qatori (Saqlash o'chiq turadi), uz/ru, kunduz/tun, orqaga
zanjiri. Jonli: /ping ff898b5, lug'at kalitlari, uchala yangi endpoint initData'siz
401. **Telegramda nomzod sifatida HALI SINALMAGAN.**

**ANDROID SHRIFTI — DEPLOY QILINDI** (2026-11-14, Anas: "Android'da shriftlar
xunuk va bachkana"). Sabab: sarlavhalarda `font-weight:800`. iOS'da SF Pro'ning
haqiqiy 800 qalinligi bor, Android'da (Roboto, Samsung One UI) va Windows'da
(Segoe UI) yo'q — brauzer 700'ni SUN'IY qalinlashtiradi (faux bold), ustiga
manfiy `letter-spacing` qo'shilib harflar yopishadi. Yechim — th.css'da ikki
token: `--th-fw-h` (800 / Apple'da, 700 boshqasida) va `--th-lsk` (manfiy
zichlik koeffitsienti: 1 / .35). Uchala Mini App sahifasidagi 40 ta
`font-weight:800` va 30 ta manfiy `letter-spacing` shu tokenlarga o'tkazildi;
`body` shrifti ham `var(--th-font)` (Android'da Roboto aniq ko'rsatiladi —
Samsung shrifti qalin holatda yomon chiqadi). Platformani `applyOs()` aniqlaydi
(`html[data-os="ios"|"droid"]`, applyTheme yonida, birinchi chizishdan oldin).
Ochiq `maosh.html` th.css'siz — u yerda shunchaki 700. Yangi sarlavha
qo'shsangiz: `font-weight:var(--th-fw-h)`, `letter-spacing:calc(-.4px * var(--th-lsk))`.
Brauzerda ikki UA bilan tekshirildi: Android 700 / -0.245px / Roboto, iOS 800 /
-0.7px / SF — tartib buzilmadi.
**2-qadam (o'sha kuni): INTER — O'Z SERVERIMIZDAN.** Anas iOS va Android ekranini
yonma-yon qo'yib "baribir farq qilmoqda" dedi — tizim shriftlari (SF Pro / Roboto /
Segoe) hech qachon bir xil ko'rinmaydi. Inter qo'shildi (SF Pro'ga eng yaqin UI
shrifti, HAQIQIY 800 qalinlik bor, RestoOne ham Inter'da): `public/fonts/inter-*.woff2`
(lotin 48 KB, kirill 19 KB, +ext'lar; brauzer faqat keragini oladi), `@font-face`
th.css'da, `server.js` woff2'ni bir yil keshlaydi. FAQAT `html[data-os="droid"]` da —
iOS'da Inter umuman yuklanmaydi, SF Pro qoladi; Android/Windows'da `--th-fw-h: 800`,
`--th-lsk: .9`. Google Fonts'ga bog'lanmaydi (qo'shimcha DNS/TLS va kechikish).
Jonli tekshirish: Android UA — Inter yuklandi, qalinlik 800; iPhone UA — bitta ham
woff2 so'ralmadi. iOS'ni ham Inter'ga o'tkazish kerak bo'lsa: `--th-font` ni
`:root` da almashtirish kifoya. **Anas Android'da ko'rib tasdiqlaydi.**

**BOTGA BIRINCHI KIRISH — IKKALA TOMON (hook)** (2026-11-14, CI 151/151).
Anas: "botga birinchi kirganda funksiyalarimiz bilan ushlab qolish kerak".
Muammo: ikkala tomonda ham birinchi xabar SO'RARDI (nomzoddan 2 daqiqalik
anketa, restorandan "ovozda kim kerakligini ayting"), odam esa hali hech narsa
ko'rmagan; restoranning hisobi "kutilmoqda" bo'lib, yozgani AI qidiruviga ham
tushmasdi — menejer qo'ng'iroq qilgunicha bot jim turardi.
Qoida YAGONA — `services/firstTouch.js` (tugmalar `ft:`, boshqa servislar
bilan bir xil `handleCallback` shakli; bitta xabar `editMessageText` bilan
o'zgarib boradi, chat to'lib ketmaydi).
- NOMZOD: `/start` da (vakansiya havolasisiz) avval LAVOZIM tugmalari ->
  tanlagan lavozimidagi ochiq ishlar (joy + maosh, restoran nomisiz) -> shundan
  keyin "Anketani boshlash · 2 daqiqa". Anketa shu lavozimniki bo'lsa o'sha
  ochiladi (lavozim savoli so'ralmaydi), javoblar bitta `SurveyResponse` da
  qoladi. Vakansiya havolasi bilan kelgan — avvalgidek to'g'ridan-to'g'ri.
- RESTORAN: `employerStart` endi quruq salom emas — va'dalar + BAZADAGI
  haqiqiy raqamlar ("8 ta nomzod: ofitsiant 3 · xostess 2") + "Kim kerak?"
  tugmalari -> lavozim bosilsa: nechta nomzod, bozor maoshi (`market.stats`,
  5 tadan kam yozuvda ko'rsatilmaydi) va 3 ta ANONIM karta (kod/lavozim,
  tajriba, hudud, maosh, ishonch belgilari). Ism/telefon/foto yo'q.
- NAMOYISH QIDIRUVI: tasdiqlanmagan ("kutilmoqda") restoran yozsa yoki OVOZ
  yuborsa — endi jim qolmaydi, AI qidiruvi ishlaydi, lekin natija anonim va
  kontakt ochadigan tugmalar berilmaydi (ular `status:'active'` talab qiladi).
  Soni cheklangan: `Client.demoSearches` <= 3 (`firstTouch.DEMO_LIMIT`) —
  raqobatchi restoran niqobida bazani ko'chirib olmasin.
- BEPUL SINOV tugmasi agentlikka so'rov yuboradi (`Client.trialAskedAt`,
  admin chatiga xabar, ikkinchi bosishda takrorlanmaydi). Kreditni Anas
  beradi — AVTOMATIK EMAS (qaror: begona bazani ko'rmasin). Avtomatga
  o'tkazish kerak bo'lsa: `handleCallback` dagi `ft:t` shoxi.
- OVOZ ikkala tomonda ham ko'rinadi: nomzodga tugma + "gapiring, AI anketani
  o'zi to'ldiradi", restoranga birinchi xabarda misol bilan taklif va
  "🎤 Ovozda aytaman" tugmasi.
JONLI TOPILGAN VA TUZATILGAN (o'sha kuni, Anas Telegramda bosdi):
  1) Tahrirlangan xabarda `parse_mode` yo'q edi — mijoz "<b>Официант</b>"
     matnini ko'rdi. Endi servis `html: true` qaytaradi, dispatcher HTML qo'yadi.
  2) Ovoz tugmasi bosilganda hech narsa bo'lmadi (deploy paytiga to'g'ri kelgan
     bo'lishi mumkin) — `voiceIntake` endi yozuv topilmasa jim qolmaydi: shu
     odamning oxirgi ochiq anketasi bilan davom etadi.
Yangi lug'at kalitlari `ft.*` (uz/ru). `test/firsttouch.test.js` (9 ta):
anonim kartada ism/telefon yo'qligi, sinov va "ish qidirmayapti" yozuvlari
hisoblanmasligi, yopiq/sinov vakansiyalari chiqmasligi, takroriy
`SurveyResponse` ochilmasligi, sinov so'rovi bir marta ketishi.
**Telegramda HALI BOSILMAGAN** — Anas uchta akkaunt bilan sinaydi.

**BOT MATN VA TUGMALARI — HR AUDITI** (2026-11-14, Anas: ovoz tanlagandan keyin
ekranda yagona tugma «Заполнить анкету» chiqdi — "bu ko'pchilikni chalg'itib
qo'yadi"). Xatolar sinfi BITTA: ekranda nomzod tanlagan yo'lga QARAMA-QARSHI
harakat turibdi yoki chiqish yo'li yo'q. Tuzatildi:
1. **Ovoz ekranidagi raqib tugma.** «📝 Anketa bilan to'ldirish» asosiy
   harakatdek ko'rinardi — endi «Ovozim chiqmayapti — yozib to'ldiraman»
   (zaxira ekani matndan ko'rinadi). Kirish tugmasi ham taklifkorroq:
   «🎤 Gapirib beraman · 1 daqiqa».
2. **9 savol bitta ovozli xabarda.** Ko'k yoqa nomzod 9 bandni eslay olmaydi,
   devor-matn qo'rqitadi. Endi 5 ta asosiy band + «Hammasini eslay olmasangiz —
   qolganini keyin o'zim so'rayman» (chase bosqichi allaqachon bor edi, lekin
   aytilmasdi). Namuna 2 jumla. AI ovozi (templateSay) ham shu 5 band.
3. **«Mikrofon tugmasini bosib turing 👇»** — 👇 inline tugmani ko'rsatardi
   (aynan chalg'ituvchi). Endi: «🎙 Mikrofon tugmasi — pastda, o'ng tomonda».
4. **Vaqt nomuvofiqligi**: tugmada «1 daqiqa», shablonda «1–2 daqiqa» — bir xil.
5. **/start da uchta raqib harakat** (7 lavozim tugmasi + Anketa + Ovoz).
   Endi birinchi ekran BITTA savol: faqat lavozimlar + bitta zaxira
   («Lavozimim ro'yxatda yo'q — anketa»). Anketa va ovoz — lavozim
   tanlangandan keyingi ekranda, kontekst aniq bo'lganda.
6. **Ketma-ket savollarda oxiri ko'rinmasdi** — endi «Yana N ta savol»,
   LEKIN faqat 4 tagacha qolganda: «yana 12 ta savol» ovozni tanlagan odamni
   qochiradi (jonli sinovda aynan shu chiqdi).
7. **Rasm bosqichi boshi berk edi** (tugma ham, izoh ham yo'q): rasmi
   bo'lmagan odam shu yerda tashlab ketardi. Endi «Hozir rasm topolmasangiz —
   keyinroq shu yerga yuborsangiz ham bo'ladi, javoblaringiz saqlanadi».
8. **Ochiq ish yo'q bo'lsa ham «Ariza berish uchun anketa»** deyilardi — ariza
   beradigan vakansiya yo'q. Endi alohida matn: anketa kelajakdagi ish uchun.
9. **Va'da/natija nomuvofiqligi (mijoz tomoni)**: «🎁 3 ta kontakt bepul»
   tugmasi aslida faqat SO'ROV yuborardi — endi «🎁 3 ta bepul kontakt so'rash».
Tekshirish: ovozli oqim boshidan oxirigacha lokal bazada "bosib" ko'rildi
(har bir bot xabari o'qib chiqildi), CI 152/152.

**BOTDA TIL — BIR BOSISHDA** (2026-11-15, Anas: "Telegramim rus interfeysida,
botda faqat rus tili chiqyapti"). Muammo: nomzodning tili FAQAT Telegram
interfeysidan olinardi (`I18N.fromTelegram`), botda almashtirish yo'li yo'q edi —
O'zbekistonda ko'p telefon ruscha sozlangan holda sotiladi, egasi esa o'zbekcha
gapiradi. Anketa (Mini App) tilni so'rardi, bot esa yo'q — ya'ni odam ruscha
tugmalarni bosib, formada "Tilni tanlang" degan savolga tushardi.
Yechim — ALOHIDA TIL EKRANI EMAS (u hammaga ortiqcha qadam qo'shadi va "avval
ber, keyin so'ra" qoidasini buzadi), balki birinchi ekranning pastida BITTA
tugma: faqat IKKINCHI til, o'z tilida yozilgan («🇺🇿 O'zbekcha» / «🇷🇺 Русский»).
Bosilganda o'sha xabarning o'zi tanlangan tilda qayta chiziladi (`firstScreen`
alohida funksiyaga ajratildi), tanlov `SurveyResponse.lang` ga yoziladi —
ANKETA endi tilni qayta so'ramaydi (`anketa.html`: `if (S.lang)`), nomzod
bo'lsa `Candidate.lang` ham yangilanadi. Til ustunligi: botda tanlangan >
profil > Telegram interfeysi (`firstTouch.handleCallback`; aks holda lavozim
bosilganda ruschaga qaytib ketardi — jonli sinovda topildi). Nomzod uchun
`/til` buyrug'i ham qo'shildi (ilgari faqat mijozda edi; `lg:` tugmalari endi
nomzodni ham taniydi). `test/firsttouch.test.js` (10 ta), CI 153/153.

**NOMZOD MATNI MIJOZ MATNIDAN AJRATILDI** (2026-11-15, `49fa9da`.., Anas
ekranni ko'rsatib: "bu tekst nomzod uchun emas, ko'proq mijoz uchun mos
tushadi"). Rost edi: nomzodning `/start` ekrani agentlikning o'zi haqida
yozilgan edi — "TalentHub — xodim tanlash xizmati… restoranlar bizga
so'raydi… biz mos nomzodni tanlab tavsiya qilamiz" + 4 ta ✅. Bu investorga
yoki restoranga aytiladigan gap; ish qidirayotgan odamga emas.
**Miya — `docs/auditoriya.md`** (yangi, CLAUDE.md 7-qoidadan havola): nomzod
kim, nimadan qo'rqadi, nima so'raydi (qancha → qayerda → qachondan → men
nima qilaman), unga AYTILMAYDIGAN so'zlar jadvali (nomzod, xizmat, platforma,
tavsiya qilamiz, vakansiya), birinchi ekran formulasi; mijoz uchun shu
narsalarning teskarisi. Matn endi shu hujjatdan yoziladi.
Nomzod ekranlari qayta yozildi (uz/ru): birinchi ekran — salom + HOZIR nechta
ochiq ish va lavozimlar bo'yicha taqsimot (`ft.cPick`, bazadan) + "Maoshi va
tumani bilan ko'rsataman — qaysi ish kerak?"; agentlik haqida bitta so'z yo'q.
Ish bo'lmasa raqam to'qilmaydi — uch foyda (`ft.cPick0`: bepul · rezyume
yozmaysiz · HR o'zi qo'ng'iroq qiladi). Lavozim ekrani: ishlar ro'yxati +
"Avval bir necha savolga javob bering — 2 daqiqa, rezyume shart emas, bepul.
Tugagach shu ishlarga ariza berasiz" (`ft.cAsk`). Vakansiya havolasi bilan
kelganga: e'lonning O'ZI (lavozim, tuman, maosh) va "arizangiz shu ishga
DARHOL yuboriladi" (`ft.cAskVac`, tugma `ft.cApply` — "Ariza berish", chunki
bu yo'lda ariza rostdan yuboriladi). O'chirildi: `ank.hookLead`, `hookAbout`,
`hookPoints`, `hookCta`, `hookJobs`, `ft.cPickLine`.
QOIDA YAGONA: birinchi ekranni endi faqat `firstTouch.candidatePick` chizadi
— `/start` ham, "⬅️ Orqaga" ham AYNAN shu (ilgari ikki joyda edi va Orqaga'da
til tugmasi ham, "Lavozimim ro'yxatda yo'q" zaxira yo'li ham yo'qolardi).
`langSwitchBtn` ham shu yerga ko'chdi. `telegram.js hookText` o'rnida
`firstScreen` (test shuni chaqiradi).
**ILDIZ SABAB — MATN EMAS, MA'LUMOT:** Anas yuborgan ekranda ish soni umuman
yo'q edi, chunki jonli bazada ochiq ish **0** ta. 22.10 da import qilingan 33
vakansiyaning `confirmedAt` 14 kundan oshgan (`vac.STALE_DAYS`) — 5-noyabrdan
beri ular nomzodga KO'RINMAYDI: botdagi son ham, nomzod kabinetidagi ro'yxat
ham, anketadan keyingi "sizga mos N ta ish" ham nol. Hech qanday matn bo'sh
ro'yxatni qoplay olmaydi. Endi bu ko'rinadi: `/api/agency/today` → `openJobs`,
`staleJobs`; "Bugun" sahifasida qizil/sariq qator ("Nomzod hozir N ta ish
ko'ryapti"), yon menyuda Vakansiyalar yonida tasdiqlanmaganlar soni.
**Anas qiladigan ish:** panel → Vakansiyalar → eskirganlarni tasdiqlash yoki
yopish. Tasdiqlanmaguncha nomzod tomoni bo'sh turadi.
`test/applications.test.js` (birinchi ekran: agentlik tavsifi yo'qligi,
tugmalar, ish yo'q holati), `test/firsttouch.test.js` (Orqaga = /start),
`test/sections.test.js` (openJobs/staleJobs). CI 155/155. Oqim lokal bazada
webhook darajasida bosib chiqildi (7 ekran, uz/ru, har xabar o'qildi).

**TAKLIF NAVBATI (hh bazasiga SMS) + RESTORAN NOMI OCHIQ** (2026-11-15,
Anas: "742 nomzodning telefoniga tayyor havola qilib ber, matnni o'zim
shaxsiy nomerimdan yuboraman").
- `services/outreach.js` — qoida YAGONA. Navbatga tushadi: manba anketa
  EMAS, Telegramga ulanmagan, `smsSentAt` bo'sh, telefoni haqiqiy
  (`phoneKey`), `not_looking` emas, bosqichi hired/rejected emas, sinov
  emas. Eng yangi rezyume oldin. Panel `/taklif.html` (yon menyu "Taklif
  navbati") — TELEFON uchun: lavozim chiplari, tahrirlanadigan matn
  ({ism} · {lavozim} · {havola}), tirik ko'rinish, har qatorda bitta katta
  "SMS" tugmasi. Tugma — `sms:` havolasi: iOS'da `&body=`, boshqasida
  `?body=` (ikkisi har xil o'qiydi). WhatsApp — kichik zaxira tugma.
  SERVER HECH KIMGA SMS YUBORMAYDI (Eskiz shartnomasi yo'q, operator
  ommaviy yuborishni bloklaydi) — sahifada kuniga 30–50 ogohlantirishi.
- SMS BITTA bo'lishi uchun matn GSM-7 da: bitta "—" yoki "’" butun
  xabarni UCS-2 ga o'tkazadi (160 o'rniga 70 belgi, 1 SMS o'rniga 3).
  `smsInfo()` serverda ham, sahifada ham bir xil — yomon belgini
  qizil qilib ko'rsatadi. Standart matn 145 belgi, 1 SMS, ASCII.
- Havola `t.me/<bot>?start=a_<kod>_sms` — yangi manba kaliti `sms`
  (`survey.CHANNELS`), shu bo'yicha konversiyani o'lchaymiz.
- Bosilgan zahoti "yuborildi" (`Candidate.smsSentAt` + `firstContactAt`)
  — sahifa yuborilganini bila olmaydi; "Qaytarish" bor va u faqat SHU
  amal qo'ygan `firstContactAt` ni oladi (oldingi qo'ng'iroq qolaveradi).
- **RESTORAN NOMI**: `Client.showName` (standart — yopiq). Yoqilsa
  `vac.forCandidate.employer` to'ladi: nomzod kabinetida karta va
  vakansiya sahifasida, kanal postida nom ko'rinadi. Panel: Mijozlar →
  Tahrirlash → belgi. Anas qarori 2026-11-15: **Tarnov uchun ochiq**
  (o'z brendimiz; begona restoranda yopiq qoladi — aks holda nomzod
  to'g'ridan-to'g'ri o'ziga boradi).
`test/outreach.test.js` (6 ta), CI 161/161. Sahifa brauzerda telefon va
kompyuter ko'rinishida tekshirildi (soxta API, iOS va Android UA).

**VERIFIX API — ULANDI, REKRUTING FORMALARIGA RUXSAT KUTILMOQDA** (2026-11-15).
Tarnovning Verifix hisobi (OOO "MARVELOUS", company_code `tarnov`, filial
`154049` "Tarnov", loyiha `vhr`). OAuth2 mijozi "Анас CLAUDE" (Client
credentials, Read/Write) — Verifix → Настройки → Клиенты OAuth2 сервера.
KALIT REPODA YO'Q va bo'lmasin (repo ochiq) — Render env'ga
`VERIFIX_CLIENT_ID`/`VERIFIX_CLIENT_SECRET` bo'lib kiradi.
- Host `app.verifix.com` (NE `verifix.uz` — u reklama sayti; NE
  `id.verifix.com` — u boshqa OAuth server, bizning kalitga `invalid_client`).
- Token: `POST https://app.verifix.com/security/oauth/token`, body **JSON**
  `{"grant_type":"client_credentials","client_id":..,"client_secret":..}`.
  Form-urlencoded va Basic auth — `400 Bad request` (sinab ko'rildi).
  Javob: bearer, 64 belgi, `expires_in` 10800 (3 soat).
- Ma'lumot: Biruni freymvork — `POST https://app.verifix.com/b/<forma>:<amal>`,
  sarlavhalar `Authorization: Bearer ..`, `project_code: vhr`,
  `filial_id: 154049`, `Content-Type: application/json`. `:model` — forma
  meta + birinchi ma'lumot (`/vhr/href/employee/employee_list:model` 200).
  `b/biruni/m:session` — kim ekanimiz va filiallar.
- Rekruting formalari: `/vhr/hrec/vacancy_list` (Вакансии),
  `/vhr/hrec/candidate/candidate_list` (Кандидаты),
  `/vhr/hrec/application_list` (Заявки на вакансии) — hammasi
  **403 "Нет доступа к форме"**: OAuth mijozining foydalanuvchisiga
  ("CLIENT: Анас CLAUDE", user_id 572215) rekruting ruxsati berilmagan.
  Anas Verifix'da shu foydalanuvchiga "Вакансии" ga (o'qish) ruxsat berishi kerak.
  Nomzodlar (2171) TARNOVNIKI — roziliksiz TalentHub'ga olinmaydi; faqat vakansiyalar.
- Cloud sessiya tarmog'iga `app.verifix.com` (va verifix.uz/com) qo'shilgan.

**TARNOV — BIRINCHI HAQIQIY MIJOZ, 5 VAKANSIYA JONLI** (2026-11-15, `3f73b3a`).
Anas qarori: Verifix'dagi ~100 vakansiya filial bo'yicha EMAS, LAVOZIM bo'yicha —
bitta lavozim = bitta vakansiya (aks holda bir xil karta 15 marta, 22.10 dagi
"soxtaga o'xshaydi" muammosi). Joy bo'sh emas: `location` = filiallar ro'yxati
"Sebzor, Drujba, Chorsu, Keles, Istirohat" ("Drujba" — "Do'stlik" EMAS, shu nom
bilan mashhur), `venue` = "5 ta filial — uyingizga yaqinini tanlaysiz".
Ma'lumot Anas yuborgan rasmiy shartlardan (Verifix'dagi umumiy matn emas):
Ofitsiant (savdodan 6%, 2-oydan 7%; o'qish haftasida 60 000/kun; 1-kun kuzatish
to'lanmaydi — jalb qatorida OCHIQ yozilgan, aks holda nomzod 7,5 mln deb kelib
aldangandek bo'ladi), Xostess 225 000/kun, Ranner 215 000/kun (tajribasiz),
Salatchi 220 000 dan/kun (forma), Buyurtma yig'uvchi 225 000/kun. Hammasi
3 mahal ovqat (yig'uvchidan tashqari), har 10 kunda maosh, 5 kunda 30% avans.
Ranner va Buyurtma yig'uvchi — `ofitsiant` rolida (bizda alohida rol yo'q;
sarlavhada aniq nomi). Yig'uvchining to'lov davri yozilmagan — bo'sh qoldirildi.
Yangi to'lov davri `tenday` ("Har 10 kunda", `vac.PAYOUTS`, panel va Mini App
formalari, uz/ru) — ilgari yo'q edi va `clean()` uni jimgina o'chirardi.
Prod: Tarnov mijozi (faol, `showName`, 35 kredit), 5 vakansiya `verifiedAt` bilan,
22.10 importidan qolgan 34 eskirgan vakansiya (19 "kutilmoqda" restoran + 1 SINOV)
YOPILDI. "Bugun": nomzod 0 → **5** ta ish ko'radi, tasdiqlanmagan 0. Saqlangan
maydonlar jonli o'qib, haqiqiy `forCandidate` bilan tekshirildi.
Bu vakansiyalar kanal ulanishidan OLDIN yaratilgan — kanal ulansa o'zi chiqmaydi
(`jobChannelSince`), panelda har biriga "Kanalga joylash" bosish kerak.

**NOMZOD YO'LI ANALITIKASI — DEPLOY QILINDI** (2026-11-15). Anas: "nomzod botga
kirib anketani to'ldirmay chiqib ketishi mumkin; vakansiyani kim, qachon ko'rdi —
har qadamni analitika qilishimiz kerak". Qoida YAGONA — `services/track.js`, jurnal
`Event` (faqat qo'shiladi; 180 kunda TTL bilan o'chadi). `track(kind, {...})` —
kutilmaydi, xato yutiladi (asosiy oqim HECH QACHON to'xtamaydi). Hodisalar va
yoziladigan JOYI (yangisini qo'shsangiz — shu ro'yxatga):
`start` (telegram.js startSurvey; kanal bilan, vakansiya havolasida `ref`) ·
`lang` (ft:lang tugmasi) · `role` (firstTouch.candidateRole) · `voice`
(voiceIntake 'go') · `open` (anketa GET /:rid) · `done` (survey.finalize — anketa
ham, ovoz ham) · `view` (vakansiya havolasi bilan /start + nomzod kabineti
`POST /api/cand/vacancies/:id/view`, profil.html showJob chaqiradi) · `apply`
(applications.submit; Telegramsiz nomzodda kalit `cand:<id>`). `view`/`open`
30 daqiqada bir marta (`QUIET`). Sinov rejimi (`isTest`) sanalmaydi.
Anketa ICHIDA qaysi savolda to'xtagani — `SurveyResponse.step` dan (takrorlanmaydi).
VORONKA KOHORTA bo'yicha: davrda `start` qilganlar keyin qaysi bosqichga yetgan
(davrdagi barcha "tugatdi" ni sanash foizni 100% dan oshirardi). Bosqichlar:
kirdi -> ochdi (open|voice) -> tugatdi -> ariza.
Panel `/analitika.html` (yon menyu "Analitika"; `GET /api/agency/analytics?days=1|7|30|90`,
`GET /api/agency/analytics/user/:tg`): voronka + "eng ko'p yo'qotish" xulosasi
(qaysi o'tishda va nima uchun bo'lishi mumkin), anketada qayerda to'xtadi (savol
nomi — `CATALOG.field`), qaysi lavozimni qidirishadi, manba bo'yicha (SMS / IG /
kanal / bot — tugatish %), vakansiyalar (ko'rdi · ariza · % · oxirgi ko'rganlar),
so'nggi harakatlar -> bosilsa odamning butun yo'li. Ma'lumot 15-noyabrdan
yig'iladi (oldingisi yo'q). `test/analytics.test.js` (6), CI 168/168. Webhook
darajasida bosib tekshirildi: start/lang/role, vakansiya havolasida start+view.
Shu ishda: `--th-bg-2` tokeni th.css'da YO'Q — taklif.html'da fonlar shaffof edi
(`--th-surface`/`--th-fill` ga almashtirildi). Taklif navbatida SMS matni har
lavozimga alohida saqlanadi va SMS soni eng uzun ism bo'yicha hisoblanadi.
Xato tushunilgan va qaytarilgan: "20 ta xostess, 15 ta ofitsiant" — bu SMS soni
edi, vakansiyadagi kerakli odam soni EMAS (bir necha daqiqa "20 ta o'rin"
deb turdi, qaytarildi).

**hh NOMZODIGA SHAXSIY HAVOLA — ANKETASIZ, BIR TUGMALI ARIZA** (2026-11-15, Anas:
"SMS juda tushunarsiz; hh'dan kelgan nomzod anketa to'ldirmaydi-ku, profili allaqachon
bor"). Ikkala gapning ildizi BITTA edi: SMS havolasi UMUMIY anketaga olib borardi —
matn anketani tushuntirishga majbur bo'lib siqilib ketgan, rezyumesi bizda bor odam
esa hamma narsani qaytadan yozishi kerak edi.
- Har qatorda SHAXSIY havola: `t.me/<bot>?start=<token>` (10 belgi [A-Za-z0-9],
  pastki chiziqsiz — a_/v_/ref_/emp_/f_ bilan aralashmaydi; umumiy havola bilan bir
  xil uzunlik). `outreach.ensureTokens` navbat ochilganda yaratadi, `markSent`
  `tgInviteSentAt` yozadi. Eski 22 belgili taklif tokenlari ham ishlayveradi.
- Bosilganda (telegram.js eski taklif tarmog'i — profil kartasi "Hammasi to'g'rimi?"
  O'RNIGA) `firstTouch.candidateInvite`: "hh.uz'dagi rezyumengiz bizda bor — anketa
  shart emas" + o'z LAVOZIMIDAGI ochiq ishlar (bo'lmasa — boshqalari) restoran nomi
  bilan (`showName`) + har ish = tugma `ft:ap:<vakansiya>` -> `inviteApply`: kabinet
  bilan BIR XIL shartlar (ochiq, ism, telefon `validPhone`, takror 11000) ->
  `applications.submit` (prescreen o'zi boshlanadi). Chiqish yo'li: "Rezyumemni
  ko'rish" (profil.html), "Hozir ish qidirmayapman" (`ft:no`), til (`ft:il:<lang>`).
  Yuborilgan ish tugmada "✓ Yuborilgan". Analitika: `start` (kanal sms) va `apply`.
- Boshi berk joy yopildi: token bir martalik — havolani IKKINCHI bosgan o'sha odam
  o'z ekranini ko'radi, begona odam oddiy birinchi ekranni (ilgari "Havola eskirgan").
- SMS matni — REKRUTER OVOZI (Anas namunasi: "Salom, Nilufar! Men talenthub
  agentligi rekruteriman, rezyumengizni ko'rgan edim va ish taklif qilmoqchi edim"):
  "Salom, {ism}! Men TalentHub agentligi rekruteriman. hh.uz'dagi rezyumengizni
  ko'rib, sizga ish taklif qilmoqchi edim: Tarnov restoraniga xostess kerak. Qiziq
  bo'lsa, platformamiz orqali batafsil ma'lumot oling: {havola}". Maosh, to'lov
  muddati va "ariza" so'zi SMS'da YO'Q (Anas qarori) — javobni botning birinchi
  ekrani beradi. SMS shaxsiy raqamdan — "men" rost. 2 ta SMS (~255 belgi, GSM-7
  chegarasi 306) — telefonda bitta xabar; sahifa faqat 3+ ni qizil qiladi. Rad etilgan variantlar: "Hurmatli…, hh.uz'dagi rezyumengiz bo'yicha:
  … TalentHub: havola" (siqilgan, "tushunarsiz") va 1 SMS'ga sig'dirilgan
  qisqa variant ("juda galati") — 1 SMS chegarasi uchun ohangni qurbon qilmang.
- JONLI SINOVDA TOPILDI: hh ismlari ko'pincha KIRILLCHA — bitta kirill harfi SMS'ni
  UCS-2 ga o'tkazib 3 taga bo'lardi. `outreach.latin` (o'zbek kirill -> lotin,
  "Е" so'z boshida "Ye", ў/қ/ғ/ҳ) — SMS'da ism lotinda, botda asl yozuvi.
  Ruscha `ft.cJobs` ko'plik shakllari yo'q edi ("2 открытых вакансий") — massiv.
`test/outreach.test.js` (9). Webhook darajasida bosib o'qildi: SMS -> havola (rus
Telegram) -> ekran -> tugma -> tasdiq + prescreen -> qayta bosish -> begona odam.

**hh SMS VA HAVOLA EKRANI — 3-VERSIYA** (2026-11-16, Anas: "rezyumengiz tayyor,
hech narsa to'ldirish shart emas — bunaqa gaplar umuman kerak emas; havolada TalentHub
haqida qisqacha ma'lumot bo'lsin"). SMS (`outreach.DEFAULT_TPL`) — YAKUNIY, ANAS O'ZI
TANLAGAN (4-versiya): UMUMIY (lavozim, restoran, "Toshkent" yo'q — maqsad platformaga olib
kirish; 510 kishiga shaxsiy va'da bermaslik), IKKI TILDA: o'zbekcha, havola ALOHIDA
qatorda (bosish qulay), bo'sh qator, ruscha KIRILLDA ("по ссылке выше"). Ruscha kirill —
butun xabar UCS-2, ~5 SMS (lotindagi ruscha 2 SMS edi, Anas kirillni tanladi). Sahifa
kirill bo'lsa harflarni "yomon belgi" demaydi, 6+ SMS qizil. `tidy`/`fill` qator
tashlashni SAQLAYDI (faqat probel qisqaradi). Oldingi variantlar (rad etilgan): "Tarnov
restoraniga {lavozim} kerak, sizni taklif qilmoqchimiz" (va'da), "Toshkent restoranlariga
{lavozim}lar kerak" ("Toshkent" kerak emas), hook'li (bepul/24 soat/10 kunda).
Ism: `outreach.nameWord` — "ФИО скрыто соискателем" -> ismsiz salom, "САИДА" -> "Saida"
(SMS va bot ekrani bir qoida). Havola ekrani (`firstTouch.candidateInvite`):
salom -> `ft.iAbout` (TalentHub kimligi: restoranlar bilan to'g'ridan-to'g'ri, vakansiyani
o'zimiz tekshiramiz, nomzodga bepul — VA'DA, yangi restoranda ham bajarilsin) -> o'z
lavozimidagi ishlar (maosh + to'lov davri) -> `ft.iPick`. "Rezyume bizda bor / anketa shart
emas" matnda YO'Q. NAVBAT FAQAT OCHIQ VAKANSIYASI BOR LAVOZIM (`outreach.openRoles`):
menejer/kassir/barmenga SMS ketsa havolada ranner chiqardi; vakansiya ochilsa o'zi
qo'shiladi. `{lavozim}` = haqiqiy vakansiya nomi (oshpaz roli -> "salatchi", qavsdagi izoh olinadi; lavozim nomi
bilan boshlanadigan vakansiya bo'lsa — lavozim nomi). Sahifa matni `th_sms_tpl4:` kalitida, FAQAT odam tahrirlaganda saqlanadi
(telefonda saqlangan eski matn yangisini yopmasin). Shu ishda: `/api/telegram/status`
2e51ec9 dan beri 500 berardi (`outreach.available()` yo'q edi) — tuzatildi.

**OVOZDAN KEYIN MINI APP + BOT ISH RO'YXATI** (2026-11-16, `1939019`, Anas skrinshotlari):
- Ovozli rezyumedan keyin yetishmaganlar (ism, telefon, rasm...) bot chatda BITTALAB
  so'ralmaydi: tasdiq tugmasi `vi.fillBtn` — web_app `anketa.html?r=<id>&fill=1`
  (`voiceIntake.fillUrl`). Fill rejimi: faqat bo'sh majburiy savollar (`answeredQ` =
  server submit qoidasi) + javob o'zgarib yangi chiqqani; kirish ekrani `ank.fill*`.
  Yuborilganda `routes/anketa` submit `r.mode==='voice'` bo'lsa `voiceIntake.applyVoice`
  (ovoz yozuvi, tavsif, prefersVoice) va agentlikka "🎤". Chatda bittalab — faqat
  zaxira (appBase yo'q). Anketa endi oxirgi KO'RINADIGAN savoldan keyin yuboradi
  (ilgari faqat `Q.length-1` — yashirin oxirgi savolda jim qolardi).
- Bot ish ro'yxati (`firstTouch.jobBlocks` — lavozim ekrani va SMS havola ekrani bitta):
  har ish blok: "1. <b>Nom</b> · Restoran" / <i>qavsdagi izoh</i> / "💰 maosh · to'lov
  davri"; filiallar hammasida bir xil bo'lsa ostida BIR MARTA; lavozimning o'zi birinchi;
  boshqa nomli ish bo'lsa sarlavha `ft.cJobsMix` ("Ofitsiant va shunga yaqin ishlar —
  3 ta"; ilgari "Ofitsiant — 3 ta", ofitsiant esa bitta edi). Restoran nomi — `showName`.
  Telegramda HALI bosib ko'rilmagan.

**SMS BIRINCHI KUNI + PANEL VA BOT** (2026-11-16): 68 SMS, real 6 kirish, 3 ariza (Parizod,
Nigora, Xusenov). Anas o'z SMS havolalarini tekshirib bosganda Telegrami hh nomzodlariga
ulanib qoldi -> `outreach.inviteClaim`: admin chati — faqat ko'rinish, boshqa telefonli
nomzodga ulangan chat — o'z ekrani, token kuymaydi (3 nomzodning havolasi kuygan).
Paneldagi "Havola yaratish" (`botRelay.invite`) buzuq edi (outreach.send yo'q) — endi faqat
havola, SMS tokeni bo'lsa o'shani qaytaradi. Taklif navbati: rasm (bosilsa kattalashadi),
Toshkentdan tashqari chiqmaydi (`outreach.TASHKENT_RE`, hudud bo'sh/metro/Keles qoladi).
REZYUME ISTALGAN OYNADA — `public/js/th-resume.js` (th-shell hamma panel sahifasiga ulaydi):
elementga `data-resume="<id>"` kifoya. TELEGRAM TUGMASI (username bo'lsa t.me/<u>, aks holda
t.me/+998...) — Arizalar, Nomzodlar bazasi, kanban, rezyume oynasi, Taklif navbati (matn
nusxalanadi). BOT PROFILI — `services/botProfile.js` server ishga tushganda (nom "TalentHub",
qisqa tavsif FAQAT agentlik kimligi — Anas: "rasmiy" yo'q, restoran/maosh yo'q); avatar
`docs/talenthub-bot-avatar.png` (BotFather /setuserpic — Bot API o'rnatmaydi).
TEST REJIMI "📄 hh nomzod" (`tm:hh`): `TestMode.hhCandidateId` — har bosishda arizalari
o'chadi, yangi token, botga SMS matni; havola admin chatiga bog'lanadi (sinov yozuvi). Rezyume
tanlash: panel to'liq karta "🧪 Test rejimida sinash" yoki yuklashda `testHh=1` (takror
tekshiruvisiz). Anasning o'z rezyumesi yuklandi (HR-menejer, isTest). Sinov arizasi haqiqiy
mijozga bormaydi va Mini App'da ko'rinmaydi (`noTestApps`). Kunduzi deploy — bepul Render
"waking up" sahifasini ko'rsatadi: mayda o'zgarishlarni kechqurun chiqaring.

**STORY USLUBI (SINOV), $ MAOSH, hh API, BIRINCHI XABAR BRENDI** (2026-11-16..17,
`6c17b34`..`61f3238`):
- STORY RASM — panel Vakansiyalar → "Story rasm" (`public/js/th-story.js`, canvas 1080×1920,
  uz/ru): mijozning ochiq vakansiyalaridan, maosh/filial bazadan, sarlavha tahrirlanadi;
  standart tanlov — eng ko'p to'lanadigani oldin, har xil roldan. Analitikada Telegram
  story — eng kuchli kanal (2026-11-16).
- STORY USLUBI — SINOV (Anas: "yoqmasa ortga qaytaramiz"): to'q ko'k gradient, oltin doira
  `#FFC53D`, Inter. Qo'llangan: nomzod vakansiya sahifasi tepasi (profil.html), anketa
  kirish/yakun ekranlari (`.st*` — `.sh*` pastki oyna bilan to'qnashardi), `maosh.html`.
  Nomzod ishlar ro'yxati ixcham (`fbe7560`): birinchi ish katta karta, qolgani bir qator;
  tartib: mos → eng ko'p ariza → yangi.
- MAOSH DOLLARDA (`a1781bc`): `Vacancy.salaryCurrency` uzs|usd ("1 000 $ dan"); usd vakansiya
  so'mli hisoblarga (moslik bali, oylik oralig'i, qidiruv) KIRMAYDI. Top lavozimlar: Servis
  menejeri, Shef-povar (milliy, Chorsu), Konditer (yevropa desertlari, Sebzor) — afzalliklarsiz.
- Arizalar: yopilgan vakansiyaning arizasi "Yakunlangan"ga o'tadi, sanoqlarga kirmaydi.
- hh.uz RASMIY API — ULANGAN (`bd0c1f4`..`a18b54d`): dev.hh.ru "RestoOne HR" ilovasi ISH
  BERUVCHI akkauntida tasdiqlangan (nomzod akkauntida ko'rinmaydi — "tasdiqlanmagan" deb
  adashmang). `services/hh.js`, `/api/hh/*` (status, connect → callback, resumes,
  resumes/:id, import, dictionaries); tokenlar `Restaurant.hh` (`select:false` — o'qishda
  `.select('+hh.accessToken +hh.refreshToken')`), muddati o'tsa refresh; `host=hh.uz`,
  `area=2759`, `HH-User-Agent`. Qidiruv, rezyume ko'rish va import KVOTA YEMAYDI;
  "Открыть контакты" — yeydi, faqat Anas qarori bilan. Import `hhResumeId` bo'yicha takrorsiz,
  `hhUrl` (rezyume oynasida "hh.uz'da ochish"). Env (faqat Render): `HH_CLIENT_ID`,
  `HH_CLIENT_SECRET`, `HH_REDIRECT_URI`, `HH_USER_AGENT`.
- SMS HAVOLA EKRANI — BREND RASMI (`61f3238`; Anas: "g'alati, jalb qilmaydi, eng ko'p
  yo'qotish shu yerda — professional agentlik sifatida ko'rinishimiz kerak"). SHIOR (Anas
  ko'p variantdan tanladi): **"Talab bormi? Talant bor!"** / «Есть запрос? Есть таланты!» —
  ikki tomonlama (restoranga ham, nomzodga ham), qisqa. `firstTouch.candidateInvite` →
  `{text, keyboard, photo}`: rasm `public/img/bot-welcome-<uz|ru>.jpg` (1280×640, ~70 KB:
  shior, "Toshkent restoranlari uchun ishga joylash agentligi", 3 va'da); izoh 4 qator —
  salom, `ft.iIntro`, qalin `ft.iLead2` ("Hozir N ta ochiq ish · oyiga 6–13 mln so'm" —
  bazadan, kunlik×26, smena×15), `ft.iPick`. Tugmalar: Ishlarni ko'rish (web_app) / ikkinchi
  til / Hozir ish qidirmayapman. Yuborish — `routes/telegram.js sendScreen` (rasm o'tmasa —
  matn).
- RASMNI URL BILAN BERMANG: Telegram uni bepul Render'dan yuklay olmay qoldi (jonli: "failed to
  get HTTP URL content", 6–11 s, ruscha tugma rasm o'rniga yangi matnli xabar yubordi). `photo` —
  public/ ichidagi yo'l (`img/...`); `tg.sendLocalPhoto` / `tg.editLocalPhoto` faylni o'zi
  yuklaydi (multipart, `attach://photo`), keyin xotiradagi file_id (deploy'da yangilanadi).
  `test/tgphoto.test.js`.
- TUGMALAR JIM QOLMAYDI (`5a2eb07`..): RASMLI XABARDA `editMessageText` ISHLAMAYDI — dispatcher
  `cq.message.photo` bo'lsa navbat bilan: rasm+izoh (`editLocalPhoto`) -> faqat izoh; matnli
  xabarda `editMessageText`. "not modified" va "canceled by new edit" (tez-tez bosildi) — xato
  emas; boshqa xatoda yangi xabar. Servis bo'sh javob qaytarsa — `bot.stale` ogohlantirishi;
  har bosish Render logida `[CB] <teg> Nms`. JONLI: Anas Telegramda sinadi (2026-11-17, `e8180e0`) —
  rasm, UZ/RU almashishi va tugmalar ISHLADI.
- ANKETA YOZUVI — BITTA ODAMGA BITTA (2026-11-18; Anas: story'dan kelganlar «Botni o'zi topgan»).
  Sabab: lavozim tanlanganda `candidateRole` YANGI yozuv ochib kanalga 'bot' yozardi — nomzod
  kartasi, hodisalar, anketa statistikasi shu bo'yicha; /start dagi (kanalli) yozuv bo'sh qolib
  "boshladi, tugatmadi" va analitikadagi "Birinchi savolgacha"ni sun'iy oshirardi. Qoida YAGONA —
  `survey.openResponse` (startSurvey vakansiyasiz + candidateRole): shu anketaning ochiq yozuvi →
  javobsiz yozuv shu anketaga o'tadi → (umumiy havola, `resume`) chala anketa davom etadi → yangi
  (kanal va tavsiya meros). «Lavozimim ro'yxatda yo'q» — `anketa.html?r=..&g=1` (javobsiz yozuv
  umumiy anketaga qaytadi). Eski ma'lumot — `migrations.mergeShells` (server ishga tushganda,
  takror xavfsiz): javobsiz takrorlar `status:'merged'` + `mergedInto` (O'CHIRILMAYDI; statistikaga
  kirmaydi, eslatma ketmaydi, eski tugma asosiysini ochadi); kanal faqat asosiysida 'bot'/bo'sh
  bo'lsa va undan OLDIN ochilgan yozuvda aniq kanal bo'lsa o'tadi (nomzod va hodisalarga ham).
  SurveyResponse sanog'ini yozsangiz — `status: { $ne: 'merged' }`. `test/openresponse.test.js`.
  JONLI (`58c3f28`): 13 ta takror birlashtirildi, 9 tasida kanal tuzatildi.
- ARIZALARIM — QAYTA QURILDI, JONLI (2026-11-18, `38a8a97`, Anas namunani tasdiqladi): kartada
  nomzod tilidagi sarlavha (`vac.titleFor` — sarlavha lavozimning o'zi bo'lsa tarjima), restoran
  nomi (showName), to'lov tartibi; BITTA holat bloki — `stateLabel` + `next` (`al.next.<stage>`);
  botdagi tekshiruv kutsa sariq qator (`screen` — `screenPending`); faol suhbat (vaqt, joy,
  xarita, Boraman / Bora olmayman → boshqa vaqt | umuman yo'q) — `POST /api/cand/interviews/:id/:op`
  (y|r|x|p) botdagi `interviews.handleCallback` ning O'ZI; "HR'ga yozish" — qadalgan chat;
  qaytarib olish `POST /api/cand/applications/:id/withdraw` — faqat qaror qilinmagan, `state:
  'rejected', reason:'withdrawn'` (bot savollari `screen.step:'stopped'`, agentlikka ↩️; panel va
  mijoz Mini App'ida "qaytarib oldi"); tarix bir qatorda; Faol / Yakunlangan; O'xshash ishlar.
  CSS: `.ab` band (ariza tugmasi) — kartadagi qator `.apb`. `test/candapps.test.js`. Telegramda
  HALI SINALMAGAN.
- VAKANSIYANING RUSCHA MATNI — JONLI (2026-11-18, `dc1c67f`): `Vacancy.ru` {title, venue, landmark,
  hook, schedule, conditions, duties, requirements}. Qoida YAGONA — `vac.tx(v, maydon, lang)`: rus
  tilidagi o'quvchiga ruscha nusxa, bo'sh bo'lsa o'zbekcha; `titleFor` ham `ru.title` ni oladi (bot ish
  ro'yxati, Arizalarim, bildirishnomalar — hammasi shundan). `forCandidate`, prescreen shartlar qatori,
  mijoz botidagi vakansiya kartasi tx orqali; `full()` XOM qaytaradi (+`ru`, `hasRu`) — formalar tahrir
  manbai, u yerda tarjima qilinmaydi. Tuman (`location`) ATAYLAB yo'q — qidiruv filtri. Kanal posti
  o'zbekcha qoladi. Panel formasida "Ruscha" bo'limi + "Ruschaga tarjima (AI)" (`POST
  /api/vacancies/translate` — faqat formani to'ldiradi, SAQLAMAYDI; asl matni bo'sh maydon bo'sh qoladi);
  ro'yxatda ochiq vakansiyada "RU yo'q". Ruschasiz forma (mijoz Mini App'i) o'zbekcha maydonni
  o'zgartirsa — shu maydonning ruschasi o'chadi (`clean`, eskirgan grafik ruscha qolmasin). Tarnovning
  9 vakansiyasiga ruscha qo'lda yozildi ("Salatchi" — "Повар холодного цеха (салаты)", jinssiz).
  `test/vacru.test.js`. Mijoz Mini App formasida ruscha maydon YO'Q.
- ARIZALARIM IXCHAM KARTA — JONLI (2026-11-18, `18a5858`, Anas: "ma'lumot ko'p, siqilgan"): nom + ⋯,
  "restoran · maosh", 4 qadamli chiziq (`appProg`, `P_STEP`), bitta holat bloki (vaqt sarlavhada, bosilsa
  tarix), "HR'ga yozish" havolasi. KO'K TUGMA FAQAT NOMZOD ISH QILISHI KERAK BO'LGANDA (bot savollari
  "Ответить", suhbat "Приду"). Qaytarib olish va vakansiya — ⋯ (TG.showPopup); karta bosilsa vakansiya.
- NOMZODGA YAKUNIY XABAR — JONLI (2026-11-18, `708eab6`, `db00b5b`, Anas qarori). Vakansiya yopilsa
  (panel PATCH yoki mijoz Mini App PATCH, status -> closed) `appLife.closeForVacancy`: qaror qilinmagan
  (new/seen) arizalar `state:'rejected', reason:'vac_closed'`, bot savollari 'stopped', nomzodga
  `al.nVacClosed` + ochiq ishlar soni (bazadan, 0 bo'lsa aytilmaydi) + "Ish o'rinlari". Kabinetda
  "O'rin yopildi" (`stage:'vacClosed'`) — "boshqa nomzod tanlandi" EMAS (yolg'on edi). Tanlovga o'tganlar
  (shortlisted) tegilmaydi. Suhbatdan keyingi "mos kelmadi" (`shortlist.setClientState` not_fit — Mini
  App, panel natijasi, botdagi "Ishga olasizmi?") endi nomzodga `al.nClosed` yuboradi; `no_show` — yo'q.
  Bir martalik tozalash `POST /api/vacancies/closed-sweep` (apply:false — ko'rish) — har odamga BITTA
  xabar ro'yxat bilan (`al.nVacClosedMany`). Bajarildi (Anas tasdig'i): 29 ariza / 12 kishi, 9 tasiga
  ketdi (3 tasi Telegramga ulanmagan). Anas Tarnov mijoz rolidan (Mini App) ham status beradi.
  `test/appclose.test.js`.
- TEST REJIMI — HAQIQIY MIJOZ (2026-11-18, `1b74781`): `/test` → "👔 <mijoz nomi>" (`tm:real`, `TestMode.
  realClientId`) — admin akkaunti HAQIQIY mijozga (Tarnov) ulanadi: kredit to'ldirilmaydi, isTest yo'q, kontakt
  ochilsa haqiqiy kredit yechiladi. Bir nechta faol haqiqiy mijoz bo'lsa — tanlash (`tm:rc:<id>`), keyin eslab
  qoladi. Boshqa Telegramga ulangan mijoz uzilmaydi (409). "🧪 Sinov mijoz" (`tm:client`) — eskicha.
  `test/testmode-real.test.js`. Prod'da "Sinov 2" va "SINOV Chaykhana Navruz" faol va isTest EMAS — ro'yxatga
  tushadi (tozalash kerak). Telegramda HALI BOSILMAGAN.
- STORY VIDEO — JONLI (2026-11-18, `1e18ccf`): panel Vakansiyalar → Story rasm → "🎬 Video (9 s)". Bitta
  `thStory.paint(ctx, d, t)` — `t=Infinity` PNG (eski bilan pikselma-piksel bir xil, o'lchandi), `t` soniya —
  video kadri. `renderVideo`: brauzer `MediaRecorder` (Chrome 126+/Safari — MP4 H.264, aks holda WebM ogohlantirish),
  real vaqtda ~10 s, taymer `setTimeout` (rAF yashirin varaqda to'xtaydi — video qotardi). Yozuvchi ~0.5 s kech
  boshlaydi — brend birinchi kadrdanoq turadi. Jonli: Tarnov 9 vakansiya → 1080×1920, 10.4 s, 3.3 MB.
  Skill: `.claude/skills/story-video` (lokal). Deploy skill birinchi haqiqiy ishida ishladi (208/208).

**Eskiz SMS — QOLDIRILDI** (2026-10-20, Anas): yuridik shaxs shartnomasi,
ERI bilan Didox'da imzo, kamida 300 ming so'm — hozircha kerak emas.
O'z nomzodlari Telegram orqali; hh nomzodlariga — o'z SIM'dan qo'lda
"Taklif navbati" (qurilmagan, avval telefonli nomzodlar sonini o'lchash).

**Ma'lumot tozalash** — `boshqa` rollar, tahlil qilinmaganlar va
dublikatlar bajarildi (yuqoriga qarang). Qolgani: 3 ta `SINOV` test yozuvi.

**Render Starter ($7/oy)** — haqiqiy mijozlar kelishidan oldin. Bepul
tarifda 50 soniya sovuq start bor.

**Inline tugmalar** — `allowed_updates` ga `callback_query` qo'shilgandan
keyin jonli tekshirilmagan.

**Ochilib ketgan kalitlarni bekor qilish** — GitHub token `ghp_VBxW...`,
Telegram bot tokeni, `admin@tarnov.uz` paroli (eski skriptlarda qattiq
yozilgan edi, endi so'raydigan qilib o'zgartirilgan). Superadmin paroli
endi Render'dagi `SUPERADMIN_PASSWORD` orqali almashtiriladi (eski
boshlang'ich parol git tarixida qoladi — env qo'yilmaguncha u amal qiladi).


**MIJOZ MINI APP v3 — BUGUN · NOMZODLAR · NOMZOD SAHIFASI** (2026-11-19, `7305ab4`, Anas: "nomzod
tomoni zo'r, mijoz tomoni sodda, ma'lumot tiqilib qolgan"). Avval `.preview/mijoz-v3.html` prototipi
(v3 -> v3.1 "yengilroq") ko'rsatildi, Anas tasdiqladi. Tablar: **Bugun** (`tTD/vTD`, bosh ekran) ·
**Nomzodlar** (`tAP`, arizalar + tanlovlar BITTA ro'yxatda) · Vakansiya · Aloqa · Hisob. "Tanlovlar"
(`vSL`) menyuda yo'q — yashirin, `SL_ROWS` ma'lumoti uchun yuklanadi.
- Ma'lumot: `loadPeople()` = `/api/ma/applications` + `/api/ma/shortlists`; `candRows()` ularni bitta
  qator modeliga yig'adi (`k:'ap'|'sl'`, `seg: new|work|hired|arch`). `shortlisted` ariza tashlanadi —
  u tanlov elementi bo'lib turibdi. `renderCab()` — ochiq bo'limni qayta chizadi (`loadApps`,
  `loadShortlists` ham chaqiradi).
- Bugun (`renderToday`): javob kutayotgan arizalar (ball bo'yicha 3 tasi + "Hammasini ko'rish"), faol
  suhbatlar (vaqt chapda; o'tgan suhbatda Keldi/Kelmadi — `data-ivo`), kontakt ochilgan-u suhbat yo'q
  ("Qo'ng'iroq kutmoqda"), 30 kun ichidagi yangi xodimlar, balans + tarif (`ME_PLAN` /me dan).
  Ariza yo'q bo'lsa — "Mos nomzodlarni ko'rish" -> Vakansiya.
- Qator (`rowHtml3`): 2 satr — "Lavozim · tajriba" (ochiq bo'lsa ism) va BITTA fakt (yosh·hudud yoki
  holat: 36 soatdan ko'p javobsiz — sariq, kontakt ochildi — ko'k). O'ngda vaqt va % (75+ yashil,
  aks holda kulrang matn). Vakansiya bo'yicha guruh sarlavhasi kichik kulrang.
- Nomzod sahifasi (`showCand`, `#cx`, `.vp` uslubi, z 65): bosh qism, holat (tanlovda `stepsHtml` —
  `.cd` ichida, `wireCards` ishlashi uchun), moslik halqasi, ishonch qatorlari, ovozli tanishuv,
  rezyume (`/api/ma/candidates/:id`). Pastda: qaror qilinmagan ariza — Rad etish / Ochish · 1 kredit
  (+ "Suhbatga kelmasa — kredit qaytariladi") yoki Tanlash; ochiq kontakt — Yozish / Qo'ng'iroq.
  Amallar `wireApps`/`wireCards` orqali (mantiq takrorlanmaydi). Telegram Orqaga: sheet -> cx -> vx.
- CSS tuzoq: miniapp.html'da global `.w`, `.b` klasslari bor — modifikatorlar `is-w`, `is-b`, `ib`,
  `ia`, `cw-y`, `cw-n` deb nomlandi.
- Lokal sinov: `.preview/miniapp.html` = public nusxasi + `/__p/mock.js` + `/__p/mock-v3.js`,
  telegram-web-app.js olib tashlangan (aks holda mock ishlamaydi).
Hali: Vakansiya va Hisob bo'limlari eski ko'rinishda; arizaning 14 yosh / 15 yil tajriba nomuvofiqligi
(anketa yosh ≥14 va tajriba yig'indisini tekshirmaydi) tuzatilmagan.
**v3.2** (2026-11-19, `8af5441`): nomzod sahifasida ovozli tanishuv bosh qism ostida (`cx-voice`; ariza
ovozi — `data-voice`, rezyume ovozi — `/candidates/:id/voice`), "Bir qarashda" plitkalari (qachon chiqadi,
smena, kutgan maosh, tillar — `cx-gl`), ish tajribasi soni bilan. Vakansiya ro'yxati — ixcham qator
(`vr`: maosh·grafik, ko'pi bilan 3 fakt, yangi ariza -> Nomzodlar shu vakansiya filtri bilan; "Mos
nomzodlar" va ⋯ — vakansiya sahifasida). Hisob: tariflar `plansSheet()` pastki oynasida (`showPlans`
ham shuni ochadi), qatorlar Xizmatlar / Ma'lumot guruhlarida.

**OVOZ SAHIFADA + "KIM KERAK?" QIDIRUVI — JONLI** (2026-11-19, `b82c427`, Anas: "nega ovoz chatga ketadi?
bazadan qidiruvni Mini App ichida professionalroq qiling").
- OVOZ: Telegram ovozi OGG/Opus — iPhone Mini App'da ishonchsiz, shuning uchun chatga yuborilardi. Endi
  `services/voiceAudio.js`: getFile -> ffmpeg-static AAC (m4a, faststart) -> xotirada 40 ta kesh, bir vaqtdagi
  so'rov bitta o'giriladi; `send()` Range qo'llaydi (iOS <audio> 206 talab qiladi). Endpoint'lar
  `GET /api/ma/candidates/:id/voice.m4a`, `/applications/:id/voice.m4a` — `?t=photoToken` (audio sarlavha
  yubora olmaydi), ruxsat POST .../voice bilan bir xil. Frontend `mountVoice(box, src, dur, sendPath)` —
  nomzod sahifasi va rezyume oynasida; o'ynamasa — eskicha chatga (`sendPath`). `stopVoice()` sahifa/oyna
  yopilganda. `test/voiceaudio.test.js`.
- QIDIRUV: `POST /api/ma/search` — `{text}` -> `candidateSearch.parseQuery` (bot bilan BITTA AI parser; yiqilsa
  `guessRole`) yoki `{criteria}` (chiplar, `cleanCriteria` — faqat ma'lum maydonlar) -> `search()` yumshatish
  bilan, 30 ta -> `countRelaxed` jami, `facets` (toraytirish + son), `market.stats` (median/p25/p75, 5 tadan
  kam bo'lsa yo'q) -> `SearchSession` (tanlov eski `POST /shortlist`, foto `/photo/:key/:id`). `vacancyId`
  berilsa (vakansiyadan) tanlov shu vakansiyaga. Kartalar `sessionCards()` — bot seansi bilan bitta;
  `picked` — allaqachon tanlangan. `clientKnows` endi 24 soatlik qidiruv seansini ham oladi (anonim
  rezyume, foto, ovoz — qidiruv kartasi darajasida).
- Mini App `#sx` (`openSx`, `runSx`, `drawSx`): matn (Enter), "Ovozda aytish" (botga yo'naltiradi — Mini App
  mikrofoni iOS Telegram'da ishonchsiz), lavozim plitkalari, chiplar (× — olib tashlab qayta qidiradi),
  "+ variant · N", natija kartochkasi (jami, bozor maoshi, nima hisobga olinmadi), qatorlar + belgilash,
  "Tanlash (N)" -> Nomzodlar "Jarayonda". Qatorni bosish — nomzod sahifasi (`k:'sx'`, pastda Tanlash).
  "Kim kerak?" qatori Bugun va Nomzodlar tepasida. Botdagi qidiruv (`?s=`) va vakansiyaning "Mos
  nomzodlar" tugmasi ham shu sahifani ochadi; eski `openSearch` (qidiruv rejimi) endi chaqirilmaydi.
- CSS tuzoq: global `.mk`, `.rx` ham bor ekan — `sx-mk`, `sx-rx`.
Telegramda HALI SINALMAGAN: haqiqiy ovozning iPhone'da o'ynashi, AI qidiruvning haqiqiy bazada natijasi.
**Ovoz bilan qidirish Mini App ichida + "AI band"** (2026-11-19, `3cb2283`): "Сказать голосом" endi botga
yubormaydi — `sxRecStart` MediaRecorder (iOS mp4/AAC, Android webm/Opus; 30 s; Bekor/Tayyor), base64
`POST /api/ma/search {audio}` -> `voiceAudio.toOgg` (ffmpeg, 16 kHz Opus) -> `parseQuery({audio})` ->
`transcript` matn maydoniga yoziladi. Mikrofonga ruxsat yo'q — `sx.micNo` (matn yoki bot). `ai.isBusy(err)`
(timeout, kvota, 429/503): bot xom "Gemini 45 s ichida javob bermadi" o'rniga `bot.aiBusy` + "🔎 Ilovada
qidirish" (`miniapp.html?sx=1` — qidiruv sahifasi, lavozim plitkalari AI'siz); Mini App qidiruvi 503 +
`sx.aiBusy`. Sabab (Anas, 2026-11-19): Gemini bepul kunlik limiti tugagan payt. Mini App mikrofoni
Telegram iOS'da HALI SINALMAGAN — ruxsat oynasi chiqmasa zaxira yo'l ishlaydi.

**NOMZOD YO'LI TAHLILI VA TUZATISHLAR — JONLI** (2026-11-19, `145cde1`..`b289adc`, 217/217). Anas: "botni o'zi
topgan odamning anketa yo'lini 7-qoida bo'yicha tahlil qil". Topilganlar: bot "tugagach ariza berasiz" desa-da ariza
o'zi ketmasdi (kabinetda qo'lda), "2 daqiqa" va'dasi real 2,5–3,5 daqiqa, barmen/kassir/menejer/operator
lavozimni ikki marta tanlardi, rasm majburiy va chiqish yo'lisiz, "1 / 12" boshidan, sana g'ildiragi bugundan,
14 yoshga ruxsat, lavozim tugmalarida son yo'q. Tuzatildi:
- `SurveyResponse.role` + `offerIds` (firstTouch.candidateRole yozadi). `survey.presetRoleOf(r, s, v)` — YAGONA:
  vakansiya -> lavozim anketasi -> botdagi lavozim (routes/anketa, voiceIntake, finalize). "Lavozimim ro'yxatda
  yo'q" (g=1) ikkalasini tozalaydi.
- `finalize`: vakansiyasiz va `offerIds` bo'lsa — hali ochiq/ko'rinadigan ishlarga botdagi tartibda ariza;
  `applications.submit({prescreen})` — bot savollari faqat birinchisiga. Javobda `appliedTo`; anketa
  `appliedN`, Rahmat ekrani "Arizangiz N ta ishga yuborildi", bot xabari `ank.botApplied` + "📋 Arizalarim".
  `ft.cAsk`: "arizangiz shu ishlarga o'zi yuboriladi" (va'da = natija).
- Rasm: `answer {q:'photo', value:'later'}` -> `answers.photoLater`; submit majburiylikni o'tkazadi; rahmat
  xabarida `ank.botNoPhoto`. Rasm baribir so'raladi (Anas qarori saqlandi — faqat keyinroq yuborish yo'li).
- Sana: kun/oy/yil `<select>` (MONTHS uz/ru), 16–70 yosh, 31-fevral rad (server: UTC tushlikda solishtiriladi —
  Toshkent yarim tuni UTC'da oldingi kun, birinchi variant HAMMA sanani rad etdi, CI ushladi).
- Hisoblagich: oxirgi 3 savolda "Yana N ta savol" / "Oxirgi savol". Kirishda "javoblar saqlanadi".
- Vaqt matnlari "3 daqiqa" (ovoz "2 daqiqa") — 12 kalit uz/ru.
- Lavozim tugmalarida ochiq ishlar soni ("🍽 Ofitsiant · 3"), ishi bor lavozim oldin (`roleRows(counts)`).
`test/anketaflow.test.js`. Telegramda HALI bosib o'tilmagan. Qolgan: "HR 24 soatda qo'ng'iroq qiladi" va'dasi
uchun HR'ga ogohlantirish yo'q; real vaqtni analitikada (open -> done mediani) o'lchash.
**HR 24 SOAT VA'DASI NAZORATI — JONLI** (2026-11-19, `b3d874c`, 219/219): `services/slaAlert.js`, server
2 daqiqalik taymerida. Qaror qilinmagan (new/seen), `contactedAt` yo'q, ariza tushgach nomzod bilan aloqa
(`Candidate.firstContactAt`) bo'lmagan arizalar: 18 soatda "⏳ 6 soat qoldi", 24 soatda "⏰ 24 soatdan beri
qo'ng'iroq qilinmadi" — agentlik admin chatiga yig'ma xabar (ism, vakansiya, soat, telefon, "📨 Arizalarni
ochish" -> /arizalar.html). Har bosqich bir marta (`Application.slaWarnAt/slaLateAt`, atomik), kunduzi 09–21,
sinov / yopilgan vakansiya / 7 kundan eski yo'q. Ro'yxatdan chiqarish — panelda "Bog'landim".
Birinchi kunduzgi tickda oxirgi 7 kunda "Bog'landim" bosilmagan arizalar bitta xabarda keladi.
`test/sla.test.js`.

**TO'LIQ TEKSHIRUV VA TUZATISHLAR** (2026-11-20, Anas: "platformani yakuniy holatga keltir — xato, bag,
nomuvofiqlik, vaqt oladiganlar — hammasi"). 5 yo'nalish parallel o'qib chiqildi (pul, mijoz Mini App, nomzod
boti/anketa, panel+xavfsizlik, taymerlar) — 68 topilma; batafsil ro'yxat ATAYLAB repoda EMAS (ochiq repo).
Lokal testlar endi ishlaydi (`npm install --no-package-lock` + `npm i --no-save mongodb-memory-server@10`).
Tuzatildi (249/249):
- **Pul.** Bir vaqtdagi ikki ochish bir-birining TO'LANMAGAN bandligini ko'rib bepul ochardi — `reveal`
  oldingi ochilishni faqat jurnaldagi 'reveal' bilan hisoblaydi; Mini App `/applications/:id/open|pick|reject`
  arizani ATOMIK band qiladi, ochish yiqilsa ariza avvalgi holatiga qaytadi (osilib qolmaydi). Pullik ochilish
  qaytarilsa boshqa tanlovdagi bepul nusxa ham `refunded`. Payme Perform / Uzum confirm: buyurtma boshqa yo'l
  bilan to'langan bo'lsa pul yechilmaydi (-31008); ochiq tranzaksiyali buyurtmani mijoz bekor qila olmaydi.
  `billing.activate` (buyurtma+kredit+tarif) — BITTA tranzaksiya (`credits.withTxn`). `billing.tick`: muddat
  tugashi, kafolat uzaytirish, eslatma — atomik shart bilan (shu orada to'lov yangi tarif yozgan bo'lsa tegmaydi);
  sinov tugaganda faqat sinov kreditlari yonadi. Max "Cheksiz/∞" -> "100 ta kontakt" (oferta "cheksiz*, texnik
  100" — matni yuristda, tegilmadi); Max'ga ham kam balans ogohlantirishi. Haqiqiy mijozga sinov nomzodi
  ochilmaydi. Suhbatdagi "kelmadi"/"bordim" ziddiyatida admin xabari kredit qaytgan-qaytmaganini to'g'ri aytadi;
  yiqilgan qaytarish 3 martagacha qayta urinadi (`Interview.refundTries`).
- **Taymerlar.** server.js tick: qadamlar ro'yxati, har xato `alert.report`ga, 10 daqiqalik qo'riqchi (osilgan
  so'rov hamma taymerni to'xtatmaydi), Mongo `socketTimeoutMS`. jobPost: post kanalga chiqqach keyingi xato
  takror post qilmaydi; kanal buzilsa 6 soat kutadi va agentlikka bir marta xabar (`channelPost.failedAt/error`).
  403 (bot bloklangan) — `services/telegram` YAGONA joyda nomzodni `blocked` qiladi; qaytib yozsa `linked`.
  Cron: bir vaqtda bitta (curl qayta urinishi), eslatma avval egallanadi, 400 ham to'xtatadi, sinov yozuvlariga
  yo'q. `mergeShells` endi faqat 2026-11-19 gacha bo'lgan yozuvlarga (har deployda jonli anketani buzardi).
  SLA: kutilmaydigan arizalarga ham bayroq (qayta o'qilmaydi, limitni to'smaydi), indekslar. Suhbatdan keyingi
  "keldimi?" kunduzi.
- **Mijoz Mini App.** Suhbat vaqtini o'zgartirish: yangi vaqt AVVAL tekshiriladi (noto'g'ri vaqt eski suhbatni
  jimgina bekor qilardi); sana maydonida `min`, bo'sh — xabar. `confirm()` -> `askConfirm` (Ishga olindi, suhbat
  bekor, vakansiya yopish); Rad etish — tasdiq bilan. Vakansiya sahifasi bo'lim almashganda yopiladi (chat ostida
  qolardi); tahrir/yopishdan keyin sahifa yangilanadi. "Ko'rildi" endi nomzod sahifasi ochilganda (`POST
  /applications/:id/seen`), ro'yxat yuklanganda emas. `fitScore/fitReason` mijozga chiqmaydi. "N mos" sanoqlari
  parallel. Vakansiya yopilganda arizachilarga xabar fonda. `noCredits` -> tariflar. To'langan rezyumeda tajriba
  oylari va "qachondan"; tanlovda ishonch belgilari. `/topup` o'chirildi. Chatda Telegram "Orqaga". Chat havolasi
  `?tab=chat`. `?apps=` shu vakansiya filtri. Ishlatilmaydigan funksiyalar olib tashlandi.
- **Nomzod.** Ovozli anketa yarim qolsa admin/mijoz xabarlarini yutardi — mijoz va admin chati o'tkazib
  yuboriladi. `survey.finalize` atomik (`finalizingAt`) — ikki bosish ikki nomzod yaratmaydi; 409 `ank.err.already`.
  Profili tayyor nomzod kanal havolasini bossa — anketa emas, bir bosishda ariza (`ft:ap:`). Telegram tili TAXMIN
  yozuvga saqlanmaydi (`chosenLang`) — anketa til ekranini ko'rsatadi. Rahmat xabari ariza bo'lsa "Arizalarim" ga
  mos (`ank.botThanksA`). `handleCallback` qobig'i — xatoda tugma aylanib qolmaydi. Menyu tugmasi va bot javoblari
  nomzod tilida. Qaytarib olingan ariza qayta topshiriladi. Yosh Toshkent kalendari bo'yicha. auditoriya.md:
  ft.cPick0 dan agentlik tavsifi, "rezyume/anketa" so'zlari olib tashlandi. Ruscha "от 21 года".
- **Panel va xavfsizlik.** Login faqat satr (NoSQL operator), PIN tanlashga restoran bo'yicha chegara, so'rov
  satri `simple` parser, o'chirilgan akkaunt 1 daqiqada chiqariladi, rezyume fayli PDF/matn + `CSP: sandbox`,
  rasm faqat raster, tokenlar `/recruitment/:id` javobidan olindi, multer 8 MB x 15. Ildizdagi 7 ta eski
  RestoOne skriptidan ochiq parol olindi (`TARNOV_ADMIN_PASSWORD`). Sanoq indekslari (`isTest` bilan).
  Suhbatlar backfill bitta so'rov. Nomzodlar ro'yxati 1000 chegarasisiz (500 talik bo'laklar, `X-Has-More`).
  Arizalar sahifasi 1000 ta.
- **Ochiq ishlar (CLAUDE.md).** `Client.tgChatId` noyob (bitta Telegram — bitta mijoz; ulashda boshqasidan
  uziladi), `'ca'` suhbat noyob — `migrations.uniqueIndexes` takror bo'lsa indeks qurmaydi va xabar beradi.
  Arizalar sahifasida moslik bali va "Eng moslari oldin". Mijoz Mini App'da saqlangan vakansiyaning bo'sh ruscha
  maydonlari fonda AI bilan (`vac.fillRu`, qo'lda yozilgan ruscha ustidan yozilmaydi). Maosh filtri:
  `Candidate.salaryMin` (pre-save + migratsiya), qidiruvda +15%, noma'lum tashlanmaydi, yumshatishda "maosh".
  Sinov mijozlari: Mijozlar -> "Sinov mijozlari" (avval ro'yxat, keyin tanlanganlarga `isTest` — o'chirilmaydi).
- **CI.** `test/htmlsyntax.test.js` — har sahifa ichki skriptini kompilyatsiya qiladi ("Mini App oq ekran"
  tuzog'i deploydan oldin ushlanadi). `test/fixes1120.test.js` — yuqoridagi asosiy tuzatishlar.
Qolgan (kod): Candidate'da `fileData`/`photo` (Atlas 512 MB, og'ir hujjat) — alohida kolleksiyaga ko'chirish
(katta ish, migratsiya); eski `#searchMode` kodi (BackButton bilan bog'liq, qurilmada sinab olib tashlash).
Anas: ochiq git tarixidagi Mongo paroli va `JWT_SECRET` ni almashtirish.

**JONLI RAQAMLAR VA NOMZOD YO'LI AUDITI** (2026-11-23). Panel (o'qish): 30 kunda botga 29 kirdi, 17 anketa
tugadi, 10 ariza (Telegram kanali eng samarali: 12 -> 7 ariza; vakansiya.uz 6 -> 0). Tarnovga haftada 13
ariza, 10 tasi qo'ng'iroqsiz (8 tasi 6–7 kun — "HR 24 soat" va'dasi buzilgan), bu oy ochilgan kontakt 0,
ishga olingan 0; faol mijoz faqat Tarnov, 19 potensial restoran 22-oktabrdan beri faollashmagan.
Xulosa: tor joy — qo'ng'iroq bosqichi (inson halqasi), kod emas. Anas tekshiruv mantiqi xotirada
(`anas-tekshiruv-mantiqi`, 17 band). Yo'l haqiqiy kod bilan lokal bazada bosib o'qildi (`.preview/flow-audit.js`
— webhook + anketa API, Telegram yozib olinadi; git'da emas). Tuzatildi:
- Ariza tushgach bot savollari (prescreen) rahmat xabaridan OLDIN ketib, uning ostida ko'milardi —
  endi `finalize` boshlamaydi (`prescreenFor`), `anketaDone.afterFinalize` rahmatdan KEYIN boshlaydi
  (faol savol chatning eng pastida). Ovozli yo'l ham shu orqali.
- Til tanlanmagan holatda rahmat ruscha, savollar o'zbekcha chiqardi — submit'da va ovozli yo'lda til
  yozuvga avval yoziladi. Anketa kirish ekranida doimiy til tugmasi (botda tanlangan bo'lsa ham).
- `outreach.nameWord` doim 2-so'zni ism derdi ("Zuhra Tolibxonova" -> "Tolibxonova!") — familiya qo'shimchasi
  bo'yicha tartib aniqlanadi, kichik harf bosh harfga.
- Agentlikka "Yangi ariza" xabarida "Ofitsiant — Ofitsiant / Ofitsiant" takrori — profil lavozimi faqat
  farq qilsa ("Profili: ...").
- auditoriya.md: eslatma va tugmalarda "anketa" (`rem.*`, `ank.botOpen`, `ft.cOther`), "Oxirgi eslatma 🙂",
  ruscha "вакансий" -> "работ"; kanal postida avval 💰 keyin 📍, chaqiruv "3 daqiqa, rezyume shart emas,
  bepul" (avval "3 daqiqalik anketa").
- Panelda yaratilgan/tahrirlangan vakansiyaning bo'sh ruscha maydonlari ham fonda (`vac.fillRu`) —
  kabinetda tillar aralashmasin. SMS matniga TEGILMADI (Anas tanlagan yakuniy 4-versiya).

**EKRANLAR AUDITI — 17 BAND** (2026-11-23, Anas: "xato topa olmasligimga kafolat berasanmi?" — kafolat
berilmadi, qolgan ekranlar tekshirildi). Mijoz Mini App (Nomzodlar, Vakansiya, forma, Hisob), nomzod kabineti
(Profilim, Ish o'rinlari, Arizalarim), anketa, jonli panel (Bugun, Arizalar, Vakansiyalar, Anketadan
kelganlar, Mijozlar) skrinshotda; lug'at skript bilan (nomzod kalitlarida taqiqlangan so'zlar, ruscha ko'plik).
- Panel "Bugun": bosh kartochka "Ko'rilmagan arizalar: 2" edi, holbuki 10 ta arizaga va 38 ta anketa nomzodiga
  qo'ng'iroq qilinmagan (hammasi 24 soatdan oshgan) — endi "Qo'ng'iroq kutmoqda" (ariza + anketa,
  `callWaiting/callLate/ankWaiting/ankLate`, 24 soatdan oshgani qizil). Kutish navbatidan sinov mijozlari olindi.
- Nomzodga "vakansiya" -> "ish" (13 kalit: cb.*, ank.*, ivx.k*, jp.closedNote), "rezyume" -> "profil"
  (hh ekrani "Mening rezyumem", ank.fillH, vi.consent — Anas 2026-11-16 qarori), sarlavhada "anketa" yo'q
  (ank.doneH, ank.botClosed). Mijozga ruscha ko'plik: "Осталось бесплатных поисков: {n}", "кандидатам: {n}".
- Anketa kirish ekranidagi til tugmasi sariq bezak ustida o'qilmasdi — to'q fon.
Ko'rilib, nuqson topilmadi: Mini App ro'yxatlari, forma, tariflar; kabinet Arizalarim (bosqich chizig'i);
panel Arizalar (moslik bali), Mijozlar (ma'lumot sifati bloki). Telegramda haqiqiy akkaunt bilan sinalmagan.

**hh VAKANSIYA QORALAMASI (API)** (2026-11-23, Anas: "HeadHunter'ga API orqali vakansiya ochib to'ldir, joylashdan
oldin menga ko'rsat"). `services/hh.js` — `request()` endi `{method, body}` qabul qiladi; `drafts` (list/create/get/
update/remove/publish) va `publications` (`/employers/{id}/services/available_publications` — tarif paketlari).
Route'lar `/api/hh/vacancy-drafts*`, `/api/hh/publications` (agentlik guard'i). Qoralama hh'da E'LON QILINMAYDI —
kabinetdagi "Черновики" da turadi. Nashr `POST /api/hh/vacancy-drafts/:id/publish` faqat `{apply:true}` bilan;
busiz qoralamaning o'zi qaytadi (prod qoidasi: avval ko'rsat). Ruxsat etilmagan maydonlar hh'ga uzatilmaydi
(`DRAFT_KEYS`). Test savollarini (hh "тест к вакансии") API yaratmaydi — kabinetda qo'lda, qoralamaga `test.id`
bilan ulanadi. Birinchi qoralama — Tarnov rekruteri (6–8 mln, 6/1 10:00–20:00).
Arizalar: `hh.applicants` + `GET /api/hh/vacancies/:vid/applicants` (`?collection=response&page=`) — to'plamlar
sanog'i va arizalar rezyume bilan (ixcham), faqat o'qish: holat o'zgartirilmaydi. Birinchi vakansiya — Tarnov
rekruteri, hh vacancy 139742433 (2026-11-23, Anas qarori bilan testsiz, "Стандарт" paketi).
Asl PDF: `hh.resumePdf` + `GET /api/hh/resumes/:id/pdf` — hh'ning o'z PDF rezyumesi (token bilan; havola faqat
`api.hh.ru/resumes/.../download/`, javob `%PDF` bilan tekshiriladi). Kontakt ochilmagan bo'lsa anonim — kvota yemaydi.
Kontakt ochish: `hh.openContacts` + `POST /api/hh/resumes/:id/contacts` — FAQAT `{apply:true}` bilan (kvotadan 1 ta;
hh bergan `actions.get_with_contact` havolasi, boshqa xost rad etiladi). Ism-telefonli PDF — `.../pdf?contact=1`
(faqat kontakt ochilgandan keyin). Birinchi ochilgan: rekruter nomzodi K28 (2026-11-23, Anas qarori).

**QO'NG'IROQ RO'YXATI + "HALI ISH QIDIRYAPSIZMI?" + HAFTALIK HISOBOT** (2026-11-26, Anas: "barchasini qil").
Sabab: 2026-11-23 da 50 nomzod qo'ng'iroq kutardi (46 tasi 24 soatdan oshgan) — tor joy inson halqasi, kod emas.
- **Qo'ng'iroqlar** (`services/callQueue.js`, panel `/qongiroq.html`, menyuda birinchi, sanoq `callsDue`):
  ariza (qaror yo'q, "Bog'landim" yo'q, vakansiya ochiq) + anketa (`contactLog.WAITING`) BITTA ro'yxatda, bir
  odam bir qator. Natija bir bosishda: "Gaplashdik" (arizalar `contactedAt`, nomzod `firstContactAt`; arizasi
  bo'lsa kartada "Ish beruvchiga taklif"), "Javob bermadi" (ertaga 10:00 Toshkent qayta, 3-marta — "Ulanmadi";
  yangi ariza bersa qaytadi; urinish aloqa EMAS — nomzod "HR bog'landi" ko'rmaydi), "Mos emas" (ikki bosqich;
  arizalar rad — nomzodga yumshoq xabar, arizasiz anketa nomzodi `status:'rejected'`). Tartib: bugun kelganlar ->
  qayta qo'ng'iroq vaqti kelganlar -> kechikkanlar. Nomzodda `callTries/callLast/callLastAt/callNextAt`.
  "Bugun" bosh kartochkasi va SLA xabari shu ro'yxatga (ikki ta'rif bo'lmasin; eski `callWaiting/ankWaiting` olindi).
  Rad etish qoidasi bitta joyda — `applications.agencyReject` (Arizalar sahifasi ham, atomik: ikki bosish ikki xabar emas).
  Topilgan nomuvofiqlik: Arizalar'dagi "Bog'landim" nomzodning `firstContactAt`'ini yozmasdi — anketa nomzodi
  "Anketadan" bo'limida va ro'yxatda kutayotgandek qolardi. Endi `contactLog.contacted`; eski yozuvlar uchun
  `build` arizasi bo'yicha bog'lanilganlarni anketa sifatida sanamaydi.
- **"Hali ish qidiryapsizmi?"** (`services/lookCheck.js`, taymer `LK`): botdagi `cp`/`cn` tugmalari va `jobStatus`
  bor edi, savolni hech kim yubormasdi. Endi Telegramga ulangan, 14 kundan beri tasdiqlamagan (`jobStatusAt`),
  14 kunda ariza bermagan va so'ralmagan nomzodga, kunduzi 10–20, tick'da 20 ta; suhbat/sinov/ishga olingan/rad
  etilgan — yo'q. "Ha" — `active` + ochiq ishlar soni va "Ishlarni ko'rish" (`profil.html#jobs`); "Yo'q" —
  `not_looking` (mijoz qidiruvi va applyReveal allaqachon hisobga oladi). Javob matnlari endi nomzod tilida
  (`lk.*`), admin chatiga birma-bir yuborilmaydi. Indeks `{tgState, lookAskedAt}` — PDF'li hujjatlar skanerlanmasin.
- **Haftalik hisobot** (`services/weekly.js`, taymer `WR`): dushanba 09–13 Toshkent, o'tgan dush–yak, admin chatiga:
  yangi nomzodlar (manba), arizalar va 24 soatda qo'ng'iroq qilingani, hozir kutayotganlar, qo'ng'iroq natijalari,
  taklif/kontakt/ishga olindi, so'rov javoblari, faol baza lavozim bo'yicha (30 kun). `Restaurant.weeklyReportAt`
  atomik — haftada bir marta.
- **Baza hajmi** `GET /api/agency/storage` (faqat o'qish): Atlas 512 MB'dan qanchasi band va nomzod `fileData`/`photo`
  qancha egallaydi — ko'chirish migratsiyasi kerakmi, shu raqamdan keyin qaror.
- **Toast hamma panel sahifasida o'qilmasdi** (Arizalar, To'lovlar, Nomzodlar): `th-app.css` fonni oq shishaga
  almashtirgan, sahifalar yozuvni oq qilgan — `color:var(--th-ink)` bitta joyda.
- **`#searchMode` olib TASHLANMADI**: eski kod emas — mijoz botdagi qidiruv natijasida "Ko'rish" (`?s=`) shu ekranni
  ochadi. Olib tashlash uchun avval `?s=` ni `#sx` ga ko'chirish kerak (qurilmada sinab). Nomzodlar ro'yxati/kanban
  birlashtirish — dizayn qarori, Anas bilan kelishilmagan.
Testlar `test/calls.test.js` (11). Lokal ko'rishda (`.preview/qongiroq.html`, soxta API) bosib ko'rildi, telefon
kengligi ham. Telegramda HALI SINALMAGAN: "Ha/Yo'q" tugmalari, haftalik xabar.

**STORY OYNASI: TEZ LAVOZIM, MAVZULAR, FON RASMLARI** (2026-11-27, Anas: "shashlikchi kerak, lekin vakansiya
yaratmoqchi emasman; nomini o'zim kiritsam, dizaynni o'zim tanlasam").
- **Rad etilgan variant — story'ga qo'lda matn va maosh.** Rasm "Shashlikchi — 300 000" deydi, nomzod botga
  kiradi — bunday ish yo'q (va'da beruvchi tugma qoidasi, 7-qoida). Qo'lda maosh vakansiyadagidan ajralib ketadi.
- **"+ Yangi lavozim"** (Vakansiyalar -> Story rasm): nomi, maosh ("300 000", "250 000–350 000", "3 mln"; ostida
  qanday tushunilgani ko'rinadi), davr. "Qo'shish" — shu mijozga HAQIQIY ochiq vakansiya (`POST /api/vacancies`,
  `listed:true` -> tasdiqlangan, botda ko'rinadi); filiallar va maosh berish tartibi mijozning boshqa
  vakansiyalaridan, afzalliklar KO'CHIRILMAYDI. Story'da faqat yangisi belgilanadi.
- **Bitta lavozim kompozitsiyasi** (`th-story.js oneBlock`): "Tarnovga / *shashlikchi* / kerak" (ru: "Tarnov: /
  требуется / *…*" — kelishik yasalmaydi), to'liq kenglikdagi katta maosh, shu vakansiyaning afzalliklari (bazadan).
- **4 ta mavzu** (`THEMES`): Tungi (oltin doira kichraytirildi — "bachkana"), Oq, Issiq, Rasm. Erkin rang tanlash
  YO'Q — brend bir xil qolsin. Tanlov brauzerda eslab qolinadi.
- **Fon rasmlari kutubxonasi** `public/images/story/` — Anas fikri "AI o'zi topib joylasin" o'rniga: har safar
  qidirish = litsenziya, sifat lotereyasi, "bu bizning oshxona" degan yolg'on taassurot. Bir marta tanlangan 17 ta
  Pexels rasmi (tijoriy, imzosiz litsenziya), lavozimga qarab o'zi tanlanadi (`photoGroup`: bitta lavozim — o'z
  guruhi, bir nechta — zal), "Boshqa rasm" navbatma-navbat, "O'z rasmingiz" — faqat brauzerda. Repo OCHIQ va Pexels
  asl nusxani tarqatishni taqiqlaydi — 540×960, ffmpeg `gblur=sigma=7` nusxa (~20 KB; yuz tanilmasin). Manba ID:
  shashlik 36606987, 31459983, 36543113 · oshpaz 4253133, 24357593 · ofitsiant 3769740, 9198288 · xostess 4254255,
  4254257 · barmen 8941708, 4485364 · kassir 31777070, 4921159 · konditer 31040962, 37888518 · zal 16754448, 4784165.
  Tarnovning o'z rasmlari kelsa — shu papkaga, `LIB` sonini oshirish.
- `roles.js`: shashlikchi/mangalchi/kabobchi (kasb shakli) -> oshpaz; restoran NOMIdagi "Shashlik House" — yo'q.
  Test `test/roles.test.js`.
Lokal ko'rishda (`.preview/vakansiyalar.html`, soxta API) bosildi: qo'shish so'rovi, 4 mavzu bitta va 4 lavozim
bilan, ruscha, rasm almashishi, rasmli MP4 (4,3 MB). Jonli serverda haqiqiy vakansiya ochilishi HALI SINALMAGAN.

**ANKETA: TAHLIL VA "AQLLI QOIDALAR", ISH TAJRIBASI EKRANI** (2026-11-27, Anas: "nimaga oxirigacha
tugatilmagan anketalar"; "platforma umumiy bo'lishi kerak, hamma narsani restoranga moslagansan").
- **Tahlil (jonli, 90 kun):** botga 39 kirdi, 28 anketa ochdi, 23 tugatdi, 15 ariza. Umumiy anketa: 53 boshlangan,
  35 yuborilgan; 18 chaladan 13 tasi birorta savolga javob bermagan, 3 tasi faqat lavozimni tanlagan — ya'ni 16/18
  "Qayerda ishlagansiz?" ekranida (lavozim ma'lum bo'lsa u BIRINCHI savol edi) yoki kirish ekranida to'xtagan.
  Asosiy tugma darhol "Restoran yoki kafe nomi"ni yozdirardi, "Hali tajribam yo'q" — kichik havola. 2026-11-27
  ertalab operator postidan kelgan 3 kishi anketani ochib, hech narsa yozmay chiqib ketgan.
  Tugatib ariza bermaganlar (8): tanlagan lavozimiga vakansiya yo'q (kassir, operator, menejer) — kod emas, talab.
- **Aqlli qoidalar** (`survey.js`: `ruleHides`, `arrange`, `visibleQuestions`; anketa.html `shownAll` — flag'lar
  savolda keladi). BAZADAGI anketaga tegilmaydi, har agentlik anketasiga ko'rsatishda qo'llanadi:
  ish tajribasi bir bosishli savollardan (qachon, o'qish, maosh) keyin, "Siz haqingizda"dan oldin; "Hali
  ishlamaganman" deganga tajriba savollari (`EXP_ONLY`: stol, kassa dasturi, bron, oshxona, sex) yo'q; sanitar
  kitobcha faqat ofitsiant/oshpaz/barmen/xostess/kassirga; ro'yxatdan tashqari lavozimli vakansiyada
  (HR-rekruter) `presetRoleOf` = 'boshqa' — "Qaysi lavozimda?" (restoran ro'yxati) so'ralmaydi; eski restoranga
  xos izohlar (o'zgartirilmagan bo'lsa) umumiy matn bilan. Konstruktor (panel) bazadagi tartibni ko'rsatadi.
- **Ish tajribasi ekrani:** bo'sh holatda sarlavha "Ish tajribangiz bormi?" va ikki teng karta (SVG ikonka,
  izoh): "Ha, ishlaganman" / "Hali ishlamaganman" (bir bosishda keyingi savol). Lavozim qadami — o'zi yozadi
  ("sotuvchi-konsultant") yoki kapsuladan tanlaydi; emoji ro'yxati olib tashlandi; yozilgani ro'yxatdagi nomga
  mos kelsa — o'sha kalit, aks holda 'boshqa' + matn. Ish joyi so'rovi: "Kompaniya, do'kon, restoran...".
- Botdagi nomzod matnlari umumiy: "Toshkentda hozir N ta ochiq ish", "Ish beruvchilar bilan...".
- Analitika: kirish ekranidagi "Boshlash" — yangi hodisa `begin` ("Anketani boshladi") — kirish ekranida
  to'xtash va birinchi savolda to'xtash endi ajraladi.
- Yo'lda: C disk to'lgan edi (24 MB) — test bazasi ishga tushmasdi; Anas ruxsati bilan video loyihasidagi
  `work/qaytgan/OF1/vid` (9,9 GB) o'chirildi.
Testlar: `test/unit.test.js` (aqlli qoidalar). Lokal ko'rishda (`.preview/anketa-new.html`, serverning haqiqiy
savollari) bosildi. Mijoz tomonidagi matnlar (bot.empHello, ft.eHi — "restoranlar uchun") va nomzod kabinetidagi
ish tarixi tahriri (profil.html) HALI restoran uslubida.

**BOT /start: FAQAT ISHI BOR LAVOZIMLAR** (2026-11-27, Anas: "birinchi xabar juda ma'lumot ko'p, tushunarsiz,
aji-buji lavozimlar qo'yib chiqishi shartmi?"). Bazaga qarab o'lchandi: 12 ta ochiq ish, lekin ekranda 7 ta
lavozim tugmasi — Barmen va Kassirda ish 0 (bosilsa bo'sh ekran), HR-rekruter (role `boshqa`) esa tugmasiz edi;
matndagi "oshpaz 5 · ofitsiant 3 · call-markaz operatori 1 · ..." qatori tugmalarni takrorlardi.
Endi (`firstTouch.candidatePick` -> `pickRows`): salom + "Hozir N ta ochiq ish bor. Qaysi biri sizga kerak?" +
FAQAT ishi bor lavozimlar, soni tugmada; ro'yxatdan tashqari ishlar `ft:c:boshqa` (bitta bo'lsa o'z nomi —
"HR-rekruter · 1", ko'p bo'lsa "Boshqa ishlar"); uzun nom alohida qatorda; 🔥 olib tashlandi; zaxira tugma
"Mosi yo'q — anketa qoldiraman". `openJobs('boshqa')` = ro'yxatdan tashqari HAR QANDAY lavozim (`$nin ROLE_KEYS`).
Ish umuman yo'q bo'lsa — eski to'liq ro'yxat (anketa kelajakdagi ish uchun). `docs/auditoriya.md` formulasi
yangilandi. Testlar: `test/anketaflow.test.js`, `test/applications.test.js`.
Salomdan keyin kimligimiz va ilmoq qatori (`ft.cIntro`, /start ham, vakansiya havolasi ham): "Bu TalentHub —
rezyumesiz va bepul ishga ariza berasiz" — nomzodning ikki qo'rquviga javob (pul so'rashadi, rezyume yozolmayman).
"Platforma" so'zi va "ish topasiz" va'dasi ataylab yo'q (kafolat bera olmaymiz).
/start BREND RASMI BILAN (Anas: "Talab bormi, talant bor rasmimiz bor edi — birinchi start bosganda chiqsin;
o'zingizga mos ishni toping degan marketing gap"). `candidatePick` -> `photo` (SMS ekrani bilan BITTA rasm,
`welcomePhoto`), `/start` endi `sendScreen` (rasm o'tmasa — matn). Rasm qayta yasaldi: ostidagi "Toshkent
restoranlari uchun ishga joylash agentligi" (restoranga bog'langan) -> "O'zingizga mos ishni toping" / «Найдите
работу, которая вам подходит»; manba `docs/brand/bot-welcome-<uz|ru>.html` (headless Chrome 1280x640 -> ffmpeg jpg).
Rasmli xabarda: til tugmasi (`ft:lang`) rasmni ham almashtiradi (`editLocalPhoto`), "Orqaga" (`ft:cb`) `photo`
qaytaradi, lavozim ekrani izohga yoziladi (eng uzuni ~750 belgi < 1024). Lavozim tugmalari QOLDI: ular ekrandagi
yagona harakat — olib tashlansa bitta ortiqcha bosish yoki chatda 12 ta ishning devor ro'yxati.
Webhook darajasida bosib chiqildi (/start ru -> uz -> Ofitsiant -> Orqaga -> HR-rekruter), har xabar o'qildi.
Ilmoq qatori Anas so'rovi bilan almashtirildi (2026-11-27): "Bu TalentHub — orzuingizdagi ishni biz bilan toping" /
«Это TalentHub — найдите работу мечты вместе с нами». Eslatma: rasm ostidagi "O'zingizga mos ishni toping" bilan
ma'nosi yaqin; "rezyumesiz" ilmog'i endi ekranda yo'q ("bepul" rasm chipida qoldi).

ANKETA: BOTDA TANLANGAN "BOSHQA" ISH LAVOZIMI QAYTA SO'RALMAYDI (2026-11-27, Anas: "lavozim tanlangandan keyin
nimaga kerak? 7 ta lavozim bor, boshqasi yo'q"). Sabab: botdagi HR-rekruter tugmasi yozuvga `role: 'boshqa'`
yozadi, `presetRoleOf` esa 'boshqa' ni "lavozim noma'lum" deb qaytarardi -> anketa "Qaysi lavozimda?" ni
restoran ro'yxati bilan so'rardi. Endi `r.role === 'boshqa'` -> preset 'boshqa' (vakansiya havolasidagi qoidaning
o'zi). Lavozim haqiqatan noma'lum bo'lsa ("Mosi yo'q — anketa qoldiraman") savol qoladi, lekin ro'yxat oxirida
"Boshqa ish" / «Другая работа» (`ROLE_OTHER`; bazadagi eski anketalarga `visibleQuestions` qo'shadi — baza
o'zgarmaydi). Lokal bosib chiqildi: boshqa/operator/ofitsiant — savol yo'q; tanlanmagan — 8 variant.

**STORY: 4 YANGI USLUB VA MAOSHNI YASHIRISH** (2026-11-27, Anas: "kuchsiz, yuzaki; o'zgarish faqat ranglarda
bo'lmasin, uslubda ham — professional dizayner"; "oylikni bekitish ham bo'lsin, lekin rasm bo'sh qolmasin").
- **Muammo (o'lchandi, 8 ko'rinish chizildi):** 4 ta "dizayn" — bitta maket, faqat rang; pastki chorak bo'sh;
  maosh yagona mazmun.
- **Uslublar** (`th-story.js STYLES`, `STYLE_FN`; panel — "Uslub", tugmada shu lavozimlar bilan haqiqiy kichik
  ko'rinish): **Klassik** (eski maket, "Rang" — Tungi/Oq/Issiq/Rasm faqat shunda), **Afisha** (och qog'oz, qora
  shrift, raqamlangan qatorlar, chiziqlar), **Chipta** ("Ishga chipta": oq bilet, teshik chiziq, dumida bazadagi
  faktlar — to'lov, filiallar, tajriba — va shtrix-kod), **Blok** (oltin tepa, to'q varaq, ajratilgan so'z to'q
  plashkada), **Chat** (Telegram suhbati: "Ish bormi?" -> "Bor! Tarnovga kerak:" + ro'yxat -> "Rezyume kerakmi?"
  -> "Yo'q" + "Ariza berish"; videoda "yozmoqda..." nuqtalari). Hammasi bitta `paint(ctx, d, t)` — PNG va video bir xil.
  Sig'masa qatorlar zichlashadi / Chat'da 3-4-pufak tushadi; mazmun stiker zonasidan (pastki 236 px) yuqorida.
- **"Maoshni ko'rsatish"** o'chirilsa: maosh o'rnida shu vakansiyaning BAZADAGI faktlari (`factsOf`: to'lov tartibi,
  smena, qisqa jadval, afzalliklar); plitkada — eng kam uchraydigan, boshqa plitkada ishlatilmagan fakt; hech narsa
  bo'lmasa "Maosh — suhbatda". Maoshsiz vakansiya ham tanlanadigan bo'ladi. To'qima matn yo'q.
- Lokal: 5 uslub x (4 lavozim / 1 lavozim) x (maosh bor / yashirin) x uz/ru headless Chrome'da 432 px kenglikda
  ko'rildi; Chat va Blok video — MP4, ~10 s, 1.0–1.4 MB. Jonli serverda HALI KO'RILMAGAN.

**VAKANSIYALAR AUDITI VA TO'LDIRISH** (2026-11-28, Anas: "e'lon qo'yyapman — har vakansiyani sinchiklab tekshir,
bo'sh katak qolmasin, rus va o'zbek, har tugma mustaqil ishlasin").
- **Jonli baza (panel API, Chrome sessiyasi):** 14 ochiq, 12 tasi botda (2 tasi sinov mijozlariniki, `listed:false` — tegilmadi).
- **To'ldirildi (PATCH /api/vacancies/:id, uz+ru):** Call operator — majburiyat, talab, jalb qatori, shartlar, joy tavsifi,
  grafik formati, ruscha hammasi (sarlavha "Оператор call-центра", mo'ljal); Shashlikchi — majburiyat, talab, jalb, shartlar,
  joy; HR-rekruter — jalb, shartlar, joy; Buyurtma yig'uvchi — 3-talab. Faqat bazadagi faktlar (maosh, to'lov kuni, perks) —
  grafik/ovqat to'qilmadi. Ruscha xato "выберете" -> "выберите" (5 vakansiya).
- **Anas aytishi kerak (bo'sh, fakt):** Shashlikchi grafigi; Konditer va Shef-povar — maosh kuni, grafik, shartlar;
  Servis menejeri — maosh kuni.
- **Kod nuqsonlari (bot bosib chiqilganda topildi):** (1) ruscha botda joy lotincha ("📍 Sebzor, Drujba...") —
  `I18N.place` (th-i18n, YAGONA): bot ro'yxati, vakansiya havolasi, kabinet (`forCandidate.where`); (2) lavozim ekrani
  3 ta ish ko'rsatardi — Oshpaz'da Salatchi va Shef-povar ko'rinmas va arizasiz (offerIds = ko'rsatilganlar) edi;
  `openJobs` limit 5 (eng uzun ekran ~790 belgi < 1024); (3) tajriba maydoni bo'sh (null) kabinetda "shart emas" deb
  chiqardi — Salatchi talabi "6 oydan" bilan zid; endi faqat 0 = "shart emas", null — qator yo'q (`profil.html expTxt`);
  (4) story/postda "6 ta filial" — shahar nomi "Toshkent" filial sanalgan (`th-story.js`), aslida 5.
- Tekshiruv: jonli 12 vakansiya nusxasi bilan webhook simulyatsiyasi (`/start`, 6 lavozim tugmasi, til, ovoz, "Orqaga",
  12 havola) uz va ru — jim tugma 0, server xatosi 0, til aralashuvi 0. Test `test/place.test.js`.

**ANALITIKA: ISM — TELEGRAM AKKAUNTIGA HAVOLA** (2026-11-28, Anas: "so'nggi qadamlardagi ismni bossam, shu odamning
Telegram akkauntiga o'tsin"). `Event.username` (start, lang, role hodisalarida `from.username`, faqat `[A-Za-z0-9_]{4,32}`).
API (`agency.js usernames`) har odam uchun username'ni istalgan hodisasidan, bo'lmasa `Candidate.tgUsername` dan oladi.
Panel: ism — `https://t.me/<username>` (hamma joyda ochiladi), username yo'q / eski yozuv — `tg://user?id=<id>` (Telegram
ilovasini ochadi; akkaunt maxfiy bo'lsa Telegram o'zi ochmasligi mumkin — cheklov Telegramniki). Qatorning qolgan qismi
avvalgidek odamning yo'lini ochadi; oynada "Telegramda yozish" tugmasi. Eski hodisalarda username yo'q — faqat yangi
kirishlardan keyin t.me bo'ladi. Test `test/analytics.test.js`.
- **Tuzatish (o'sha kun, jonli sinovdan keyin):** `tg://user?id=` ISHLAMAYDI — Anas bosdi: Telegram ochildi, profil
  ochilmadi (Telegram faqat "tanish" akkauntni ID bilan ochadi; nomzod bot bilan yozishgan, agentlik bilan emas).
  Endi: username -> `t.me/<u>`; username yo'q — telefon (nomzod profili yoki anketa yozuvi) -> `t.me/+998...`;
  ikkalasi yo'q — havola YO'Q, ustida sababi ("username yo'q, telefon hali kiritilmagan"). `agency.js tgContacts`.

**ANKETA: RASM MAJBURIY, SELFI TUGMASI** (2026-11-28, Anas: "rasm joylashni majburiy qilish kerak; selfi olish bilan
galereyadan qo'yish ham bo'lsin"). Jonli o'lchov: anketa tugatgan 54 nomzoddan 49 tasida rasm; 5 tasi "Keyinroq
qo'shaman" bosgan — birortasi keyin qo'shmagan (keyinroq = hech qachon). 90 kunda rasm qadamida to'xtagan yo'q.
- `anketa.html`: "Keyinroq" olib tashlandi; "🖼 Galereyadan tanlash" (asosiy) + "🤳 Hozir selfi olish" (ikkinchi darajali,
  `capture="user"` — kamera darhol); chiqish yo'li — izoh "anketani yopib, keyinroq davom ettiring — javoblar saqlanadi".
- `routes/anketa.js`: `value:'later'` -> 400 `required`; yuborishda faqat `r.photo` (eski `photoLater` o'tkazmaydi).
- Ovozli yo'lda rasm avvaldan majburiy (o'zgarmadi). Test `test/photoreq.test.js`.
YOZMA vs OVOZ (o'sha o'lchov): tugatganlar 52 yozma (96%), 2 ovoz (4%) — ikkalasi noyabrda.
- **"Ish tajribangiz bormi?" soddalashtirildi** (Anas: "tushunarsiz"): javoblar "Ha, bor" / "Yo'q, tajribasizman"
  (ru "Да, есть" / "Нет, без опыта"); izoh faqat "Ha" ostida ("Qayerda ishlaganingizni yozasiz"), sarlavha osti izohi va
  "Yo'q" osti izohi olib tashlandi (bo'sh kalit — element chizilmaydi). Lokal bosildi: "Yo'q" -> `lastJob:none`, keyingi savol.

## Kabinet "Javob berish" — bot savoli qayta yuboriladi (2026-11-28)
Nomzod (Muborak, 3 ta ariza) panel chatiga yozdi: "HR da 2 ta savol bor deb yozilgan. Javob berishni bossam kirmayapti".
Sabab: kartadagi tugma `TG.openTelegramLink('t.me/TalentHubUzBot')` qilardi — Mini App shu botning o'zidan ochilgan,
ko'p qurilmada bu hech narsa qilmaydi; ochilsa ham savol xabari chat tarixida yuqorida ko'milgan.
Endi: `POST /api/cand/applications/:id/screen` -> `prescreen.resend` joriy savolni (step bo'yicha, tugmalari bilan)
chatning ENG PASTIGA qayta yuboradi (`screen.resentAt`, 20 s da bir marta), kabinet `TG.close()` bilan yopiladi.
Eski xabar tugmalari ham ishlaydi (handleCallback step'ni tekshiradi). Test: `prescreen.test.js` (9/9).

## Mini App: iPhone'da ekran kattalashib siljishi (2026-11-28)
Anas skrinshoti: mijoz Mini App chatida xabarlar o'ng chetdan kesilgan, "hamma yerda shunaqa". Sahifa kengligi to'g'ri
(375px da scrollWidth = 375) — sabab joylashuv emas: chat maydoni `font-size:14.5px` (`.cd-box input` 15px). iOS 16px dan
kichik maydon fokusida sahifani kattalashtiradi va kattalik qoladi, shuning uchun boshqa ekranlarda ham siljigan ko'rinadi.
Tuzatish: chat maydoni miniapp.html va profil.html'da 16px, `.cd-box input` 16px; miniapp/profil/anketa viewport'iga
`maximum-scale=1` (Telegram tavsiyasi). Commit 4bb894d. iPhone'da jonli sinash kerak.

## Mijoz Mini App: Nomzodlar, Bugun, Suhbat oynasi tartiblandi (2026-11-28)
Anas: "tartibsiz, tushunarsiz, bardak". 3 tuzilma va 3 uslub varianti chizildi (`.preview/m12`) — Anas: "eskisi chiroyli,
uslubni o'zgartirmay tartibini to'g'irla". Dunyo tajribasi (Workable — bitta "keyingi qadam", Instawork/Workstream —
nomzod o'zi vaqt tanlaydi + eslatma, Fountain — vazifa ko'rinishidagi bosh ekran) shu uslubda qo'llandi:
- Nomzodlar: anonim qator sarlavhasi endi "1 yil tajriba, 25 yosh" (oldin guruh ostida 6 ta bir xil "Call-markaz operatori · T…"),
  2-satr — tuman ("Toshkent, " olib tashlanadi, `placeShort`); vakansiya filtri ramkali qator.
- Pastki tugmadagi son = "Yangi" bo'limi (oldin 45 — faqat ko'rilmagan, bo'limda 63). `/api/ma/unread` apps — qaror kutayotganlar.
- Bugun: "Qo'ng'iroq qiling" qatorida qo'ng'iroq tugmasi (`callRow3`), "kontakt ochildi: 17:26"; suhbat holati "Tasdiqlamadi".
- Suhbat oynasi: "Nomzod tanlasin / Aniq vaqt" tanlovi o'rniga 7 kunlik sana tugmalari + 09–20 soat tugmalari (`ivPicker`).
  Bitta soat — `mode:'fixed'`, bir nechta — `mode:'pick', slots:[...]` (`interviews.offer` aniq soatlarni qabul qiladi: ≥30 daq,
  ≤14 kun, band ±30 daq va takror chiqariladi, 8 tagacha). Band soat o'chiq + "12:00 band: Sadulloyev bilan suhbat"
  (`/interview-prefs` -> `busy`). Nomzod oladigan xabar oynaning o'zida. iOS'dagi bo'sh datetime-local muammosi yo'q.
Test: `interviews.test.js` (aniq soatlar), jami 277/277. Telegramda haqiqiy akkaunt bilan sinalmagan.

## Mini App: qidiruv, rezyume, arizalar; ixcham o'lchamlar (2026-11-28, kechqurun)
Anas: "hamma narsa katta — qariyalar telefonidek"; qidiruvda 30 tadan keyin davomi yo'q, rasm chiqmaydi; rezyume eskicha
pastdan oynada; vakansiya arizalari kartasida "ma'lumot bitta joyga tiqilgan".
- Ixcham: miniapp.html va profil.html oxirida "IXCHAM" bloki (sarlavha 26px, qidiruv bir qator, qator 38px avatar, menyu
  21px). Chegara: ikkinchi matn 12.5–13px dan, input 16px (iPhone zoom). Nomzodlar ekraniga 4 o'rniga 7 nomzod.
- Qidiruvda rasm/yosh chiqmasdi: `candidateSearch.FIELDS` da `hasPhoto age shift publicCode ...` yo'q edi (bot ham shu ro'yxat).
- "Yana ko'rsatish": `POST /api/ma/search/:key/more` — `candidateSearch.page` seansdagi `relaxFields` bilan, yangi id'lar
  seansga qo'shiladi (rasm va tanlov shu ro'yxatdan). "30 / 184 ko'rsatildi" + "Rasmlilar" filtri. Test `searchmore.test.js`.
- Rezyume: `showResume` endi nomzod ro'yxatlarda bo'lsa to'liq nomzod sahifasini (`showCand`) ochadi; bo'lmasa eski oyna.
  Kontakt ochilgach ma'lumot avval yuklanadi (ochiq kontakt bilan ochilsin).
- Vakansiya "Arizalarni ko'rish" (`showApps`) — eski kartali oyna o'rniga Nomzodlar ro'yxati shu vakansiya filtri bilan.

## "Yana ko'rsatish" xatosi va yangi vakansiya formasi (2026-11-28, tun)
- Jonlida "Yana ko'rsatish" -> "Server xatosi" (lokal testda ishlagan; Render logiga kirish yo'q, sabab aniqlanmadi).
  Endpoint `candidateSearch.page`+skip o'rniga `candidateSearch.search` + `excludeIds` (ko'rsatilganlar) — /search va bot bilan
  bitta yo'l. Har qadam (`crit/search/save/cards`) alohida, xato bo'lsa alertda `[more:<qadam>]` ko'rinadi, mijozga
  "Keyingi nomzodlar yuklanmadi" (`sx.moreFail`). Agar yana chiqsa — Anasdagi "⚠️ Server xatosi" alertidan qadamni oling.
- Vakansiya formasi (`vacForm`) — 3 qadam: Kim kerak (lavozim plitkalari + "Boshqa", sarlavha avtomatik, nechta odam
  stepper, tajriba va smena chiplari) · Maosh va sharoit (davr chiplari, "4 500 000" ko'rinishidagi maosh, bozor maslahati,
  to'lov chiplari, grafik 5/2·6/1·2/2·3/3, afzalliklar) · Tavsif (joy, mo'ljal, afzallik, vazifalar, talablar + nomzod
  ko'radigan karta). Tahrirda qadam nomini bosib o'tiladi, "Saqlash" har qadamda. Maydon id'lari va server so'rovi o'zgarmagan.

## HR yordamchi — Mini App ichidagi AI HR, 1-bosqich (2026-11-29)
Anas: mijoz o'zi ishlamasin — "Mini App ichida AI HR bo'lsin, Siri/Alisa kabi gaplashsa, og'rig'ini aytsa, odam topsin".
- Miya — botdagi HR agenti (`agent.handleClient`), Mini App xotirasi alohida: `Conversation.chatId = 'ma:<mijoz id>'`.
  Agent endi `reply/total/pool/relaxed` ham qaytaradi (Telegram matni o'zgarmagan).
- `GET /api/ma/hr/hello` — salomlashish, holat bazadan (javobsiz arizalar, yaqin suhbatlar, qo'ng'iroq kutayotganlar) + 3 misol.
  `POST /api/ma/hr` {text | audio(base64), speak} — ovoz `voiceAudio.toOgg` -> agent -> javob + 5 ta karta (`sessionCards`,
  kontaktgacha anonim) + kalit (`openSx({key})` — to'liq ro'yxat). `speak` — `tts.synth` (Aisha/VoiceLab), yiqilsa matn qoladi.
  `POST /api/ma/hr/reset`.
- Mini App: `#hx` oynasi (sx'dan OLDIN — "Hammasini ko'rish" ustida ochiladi), "bosib gapirish" (30 s), karnay tugmasi
  (localStorage `th.hrVoice`), iOS ovozi uchun bosishda Audio uyg'otiladi. Bugun/Nomzodlardagi "Kim kerak?" kartasi -> HR yordamchi.
- Test `hrassistant.test.js` (AI soxta, qidiruv haqiqiy). Haqiqiy AI va ovozli javob — faqat jonlida sinaladi.
- Keyingi: chat ichida "Suhbatga chaqir", "vakansiya yarat"; AI o'zi tavsiya bilan boshlashi.

## HR yordamchi — tuzatish va jonli ohang (2026-11-29)
Anas skrinshoti: ikki marta "Load failed", AI har safar "Qanday xodim kerak?" deb qayta so'raydi; "odamdek gaplashsin".
- "Load failed": javob matn + TTS birga qaytardi; VoiceLab navbatda 25 s gacha kutadi -> iPhone so'rovni uzardi.
  Endi matn darhol (`POST /hr`), ovoz alohida (`POST /hr/tts`, mijozda 40 s chegarasi, yiqilsa jim). Tarmoq xatosi -> `hr.net`.
- Xotira: ovozli xabarda tarixga "[ovozli xabar]" yozilardi -> AI oldingi gapni bilmasdi. Agent sxemasida `transcript`,
  xotiraga aytilgan so'zlar; mijoz pufagida ham aytgan gapi ko'rinadi.
- Ohang: `SYSTEM_MA` (persona 'ma') — tirik HR menejer: ehtiyojni aniqlaydi, maslahat beradi, agentlik ishini tushuntiradi,
  1–3 jumla, ro'yxat/emoji yo'q (ovozda o'qiladi). Xotira 16 qadam (bot 6). Mini App ovozi 'fast' modelda (tezlik).

## HR yordamchi amallari — vakansiya yaratish, o'zgartirish, yozib berish (2026-11-29)
Anas: "AI'ga buyruq bersa, Mini App ichida bajarsin — vakansiya ochish, o'zgartirish, to'liq yozish".
- Agent (`SYSTEM_MA`): yangi intent `vacancy` ("vakansiya och", "maoshini o'zgartir", "yop", "vazifalarini yozib ber").
  "Ofitsiant kerak" — hali ham qidiruv.
- `services/hrActions.draft` — alohida AI so'rovi: mijozning o'z vakansiyalari ro'yxati bilan op (create/update), target
  (faqat ro'yxatdagi id), faqat aytilgan maydonlar; create'da vazifa (4–6) va talab (3–5) AI yozadi (shablon: 3–9 so'z).
  `vac.clean` bilan tekshiriladi, afzallik — faqat `PERK_KEYS`. SAQLAMAYDI: `Conversation.pending` ga qo'yiladi.
- Chatda karta: maydonlar (o'zgarishda eski qiymat chizilgan), "Joylash"/"Saqlash", "Formada tahrirlash" (`vacForm(v, preset)`),
  "Bekor qilish". `POST /hr/action` — faqat oxirgi qoralama, 30 daqiqa, bir marta. Yozish — `createVacancyFor` /
  `updateVacancyFor` (POST/PATCH /vacancies bilan BITTA yo'l: agentlikka xabar, ruscha, yopilganda arizachilarga xabar).
- Test `hrassistant.test.js` (tasdiqsiz yozilmaydi, takror yo'q, bekor — o'zgarmaydi, begona id — qoralama yo'q). 281/281.
- Keyingi: suhbatga chaqirish va holatni so'rash amallari.

## Tugmali e'lon — "📝 Anketa" tugmasi bilan post (2026-11-29)
Anas: "Telegramga e'lon berganimda pastda Anketa degan tugma bo'lsin, bossa botga kirsin."
Telegram qoidasi: post ostidagi tugma faqat BOT yuborgan xabarda bo'ladi — odam yozgan postga qo'shib bo'lmaydi.
- `services/announce.js` + `models/Announcement.js`. Agentlik admini (test rejimida emas) botga yuboradi: rasm/video/GIF
  izohi bilan, forward qilingan post, yoki `/elon` dan keyin matn. Oddiy matn — avvalgidek nomzod qidiruvi.
- Bot `copyMessage` bilan o'sha xabarni ostida "📝 Anketa" tugmasi bilan qaytaradi (formatlash saqlanadi). Tugma:
  `a_<kod>_tg` (umumiy anketa) yoki vakansiya tanlansa `v_<id>_tg` — ariza shu vakansiyaga.
- Boshqaruv xabari: ochiq vakansiyalar (5 ta) tanlovi, "Kanalga joylash" (`jobChannel`, manba `vakuz`, bir marta —
  atomik band), "Boshqa chatga yuborish" — inline rejim (`switch_inline_query`, `answerInlineQuery`: faqat admin o'z
  e'lonlarini ko'radi; "via @bot" bilan, forward yozuvisiz). Inline BotFather `/setinline` bilan yoqilmagan bo'lsa
  (`getMe.supports_inline_queries`) — "forward qiling, tugmasi bilan boradi" deyiladi.
- Webhook `allowed_updates` ga `inline_query` qo'shildi; ro'yxat yangilanganda navbat TASHLANMAYDI (`drop` faqat manzil
  o'zgarsa). Albomga Telegram tugma qo'ymaydi — faqat 1-rasm, ogohlantirish bilan.
- Test `announce.test.js` (haqiqiy webhook yo'li). 284/284. Telegramda HALI SINALMAGAN.

## Tashqi vakansiyalar — manbalardan yig'ish, shablon, kontakt bilan qo'shish (2026-11-29)
Anas: "Nomzodlar ko'payib ketdi, vakansiyalar yetarli emas — manbalardan yig', shablon bo'yicha to'liq kirit, yuzaki emas.
Kanalga joylayver. Ish beruvchilarga taklif qilishimiz uchun kontaktlari bizda turishi kerak."
- **Model — 2026-10-22 dagi (Anas tasdiqlagan):** tashqi ish beruvchi "Kutilmoqda" (pending) mijoz, nomi nomzodga
  ko'rinmaydi; ariza kelsa agentlik nomzodga, keyin ish beruvchiga "birinchi 3 nomzod bepul" bilan chiqadi.
- **Manbalar (o'lchangan 2026-11-29, bazasiz/AI'siz):** cloz.uz (Toshkent: restoran, savdo/call, ma'muriy, HR) —
  199 ta yangi, ish beruvchi nomi bor, telefoni kirish tugmasi ortida (AYLANIB O'TILMAYDI); tozaish.uz — 45 ta,
  29 tasida telefon (@toza_ish postidan); Telegram kanallar (@jobsgo, @ishtopuz_rasmiy, @manavakansiya_uz,
  @rabota_uz, @joblinkuz, @ishchi_bormi_ishbor) — 71 ta, 33 noyob telefon. Ikkala sayt schema.org JobPosting beradi
  (validThrough — muddat), robots.txt ruxsat etadi. @headhunter_uz, @clozjobs — kontaktsiz, olinmadi.
- **Filtr:** ish beruvchi noma'lum ("Anonim") — yo'q; lavozim `guessRole` bo'yicha bizdagi 7 ta (restoran bo'limida
  "boshqa" ham); 21 kundan eski / muddati o'tgan — yo'q; Telegramda kontakt va Toshkent so'zi bo'lmasa — yo'q.
- **AI shablon** (`extVacancies.draft`, tier smart): sarlavha, lavozim, maosh/davr/to'lov, grafik, joy (nomsiz),
  jalb qatori, afzallik (faqat PERK_KEYS), vazifa/talab, ish beruvchi nomi/telefoni/Telegram'i (kanal admini emas).
  Maosh/grafik/afzallik o'ylab topilmaydi. Firibgarlik belgisi, Toshkentdan tashqari, jins cheklovi, kontaktsiz
  Telegram posti — "AI rad etgan" (sababi bilan, agentlik baribir qo'sha oladi). Ruscha — `vac.fillRu`.
- **Kutish ro'yxati** (`ExtVacancy`) -> panel `/tashqi.html` (menyuda "Tashqi vakansiyalar"): karta bizning shablonda,
  tahrir, "Kontakti bor / Kontakt kerak" filtri, kontaktsizga telefon/Telegram kiritish. "Qo'shish" — avval apply:false
  (qaysi yangi mijozlar yaratiladi), keyin apply:true. **Kontaktsiz qo'shilmaydi** (Anas sharti).
- **Dublikat:** ish beruvchi nomi yoki telefon (oxirgi 9 raqam) + lavozim — bizdagi ochiq vakansiya yoki boshqa
  kanaldagi nusxa ("bir e'lon bir nechta kanalda").
- **Eskirmaslik** (`refreshTick`, 3 soatda 15 ta): sayt — 404/validThrough/"yopildi" bo'lsa yopiladi (arizachilarga
  `appLife.closeForVacancy`), ochiq bo'lsa `confirmedAt` yangilanadi; Telegram posti — o'chirilsa yoki 30 kundan oshsa yopiladi.
  22.10 importi 14 kunda eskirib, nomzodga ko'rinmay qolgan edi — endi bunday bo'lmaydi.
- **Kanal:** qo'shilganlar `jobPost` orqali kanalga navbat bilan chiqadi (kunduzi, 3 tadan) — kanal ulangan bo'lsa.
- `roles.js`: "sotuv/savdo menejeri", "import bo'yicha" — restoran menejeri emas (88 "menejer"ning ko'pi savdo edi).
- Test `extvacancies.test.js` (4). 289/289. Jonli yig'ish va AI sifati — serverda (lokalda AI kaliti yo'q).
- **Avtomatik joylash** (2026-11-29, Anas: "tayyor bo'lganlarni avtomat joylayversin", keyin "267 ta juda ko'p — 50 tacha
  muhim, xostess va ofitsiant majburiy, qolganini o'zing tanla"): `Restaurant.extAuto` (panel tugmasi "Avtomatik joylash N / 50").
  Faqat xavfsiz qoralama (kontakti bor, AI rad etmagan, dublikat emas) va platformada bir vaqtda OCHIQ tashqi vakansiya
  `EXT_AUTO_MAX` (50) tagacha. Ustuvorlik (`priority`): xostess/ofitsiant -> barmen/oshpaz -> kassir -> operator/menejer ->
  boshqa; ichida kontakti ochiq va yangi birinchi. Lavozim ulushi (ROLE_CAP): oshpaz 12, operator 10, kassir/menejer 8,
  barmen 6, boshqa 5; xostess/ofitsiant cheklovsiz (birinchi yig'ishda tayyor 29 tadan 25 tasi operator edi). AI navbati ham shu tartibda. Har kuni ertalab (06–09) yangilar yig'iladi
  va yopilganlar o'rniga keyingisi qo'shiladi (`autoTick`). Kontaktsiz xostess/ofitsiant (cloz) — kontakt kiritilgach qo'shiladi.
- **AI kvotasi:** ommaviy tayyorlash bot/Mini App bilan Gemini daqiqalik limitini bo'lishadi — har qoralamadan keyin 7 s
  tanaffus, 429 da 65 s kutib davom etadi (ketma-ket 3 ta — to'xtaydi). Jonli: 5 ta qoralamadan keyin 429 bo'lgan, bir
  daqiqada tiklangan. AI xatolari tuzatildi: haftalik maoshni oylikka ko'paytirgan, fiksa+bonusni qo'shgan, "sotuv
  menejeri"ni restoran menejeri qilgan, "tuman yo'q" deb rad etgan.
- **Jonli natija (2026-11-29, 10:23–12:30):** yig'ish — 283 e'lon (Telegram 72, tozaish 31, cloz ~180). Avtomatik joylash
  yoqildi (Anas buyrug'i), 50 talik chegara. Xostess/ofitsiant e'lonlarining hammasi kontaktsiz edi (cloz/tozaish) — 24
  restorandan 12 tasining ochiq telefoni topildi (goldenpages, Yandex, ish beruvchining @toza_ish posti) va kiritildi.
  **Nuqson:** parallel AI tayyorlash partiya boshida o'qilgan eski nusxani saqlab, kiritilgan telefonlarni o'chirdi va
  eski qoida bilan rad etdi (74 rad) — `eddf5b1`: har e'lon oldidan va AI javobidan keyin bazadan yangi holat o'qiladi.
  AI kontakt qoidasini sayt e'lonlariga ham qo'llagan va "bir nechta lavozim" deb sarlavhasi aniq e'lonlarni rad etgan —
  tuzatildi (`2cdeb36`). 12:30 da platformada 22 ta tashqi vakansiya (operator 10, ofitsiant 5, oshpaz 3, menejer 3,
  kassir 1), nomzod ko'radigan ochiq ish 12 -> 34; tayyorlash davom etmoqda. Kanalga chiqish — kanal ulanmagan.

## Vakansiyalar tartibi: to'liqlik qoidasi va nomzod filtrlari (2026-11-29)
Anas: "To'liq bo'lmagan vakansiyalar juda ko'p — ish soati, maoshi, vazifalari. Olib tashlash yoki tahrirlash kerak.
Nomzodning vakansiyalar bo'limi chalkash — tartiblab, filtrlash oson bo'lsin."
- **O'lchov (jonli):** 46 ochiq vakansiyadan 24 tasi to'liq; tashqi 34 tadan 19 tasi chala (maosh 11, grafik 8, tuman 9);
  Tarnovning 3 tasida grafik yo'q (Shashlikchi, Konditer, Shef-povar — Anas to'ldiradi).
- **Qoida YAGONA** `vac.missing(v)`: maosh, grafik yoki smena, vazifalar. Tashqi vakansiya shularsiz avtomatik chiqmaydi
  (`autoReady`); panelda "To'liq emas: ..." belgisi, "Tahrirlash"da to'ldirilsa — avtomatik chiqadi (PATCH -> autoImport).
  Chala ochiqlari — `POST /api/ext/cleanup` (apply:false ro'yxat; apply:true yopadi, kutish ro'yxatiga qaytaradi,
  o'rniga to'liqlari bilan to'ldiradi). O'ylab to'ldirilmaydi — ish beruvchiga qo'ng'iroqsiz fakt yo'q.
- **Nomzod kabineti** (profil.html "Ish o'rinlari"): lavozim tugmalari ostida Tuman / Smena / Saralash (pastki oynada,
  har variant yonida soni; "Kunduzgi va kechki" ikkala smenaga kiradi), saralash — mos (server tartibi), yangi, maosh
  (taxminiy oylik — faqat tartib uchun). Natija soni + "Tozalash". Kartada vaqt qatori (grafik yoki smena).
  `forCandidate` endi `district`, `salaryFrom/To/Period/Currency` beradi. Lokalda 375 px kenglikda bosib ko'rildi.
- Tuzoq qaytdi: `tmOf` nomi profil.html'da band edi (chat vaqti) — sahifa oq ekran bo'ldi; `jobTime` ga o'zgartirildi.
- **Jonli (b233ea0):** cleanup apply:false — 20 ta chala tashqi vakansiya (maosh 17, grafik 7, vazifa 2); Anas tasdig'i bilan
  apply:true — 20 yopildi, o'rniga 4 ta to'liq qo'shildi. Ochiq: 36, to'liq 33; qolgan 3 tasi Tarnovniki (grafik yo'q —
  Anas aytadi). Nomzod kabinetidagi filtrlar fayli jonli (`jfSheet`, i18n v31) — Telegramda HALI SINALMAGAN.

## "Sizga mos" — moslik bali bilan; Tarnov vakansiyalari alohida (2026-11-29)
Anas: "Mos logikasini mustahkam, professional qil. Tarnov vakansiyalarini ajratib qo'y — ko'proq ariza yig'aylik, u
hozir yagona haqiqiy mijoz."
- **Qoida YAGONA** `matchScore.forCandidate(c, v)` (kabinet `/api/cand/vacancies`): ilgari "lavozim teng va tajriba
  yetsa". Endi: lavozim — asosiy YOKI ish tarixidagi (`workHistory.position` -> `guessRole`); ball (`score`: lavozim,
  tajriba, maosh, tuman, smena) >= 60; jiddiy ziddiyat yo'q (tajriba talabning yarmidan kam, smena boshqa, oylik maosh
  talabi taklifdan 25%+ yuqori; kunlik maosh solishtirilmaydi). `why` — 2 ta sabab, kartada yashil qator:
  "Tumaningizda · Smenangizga mos", "Ilgari shu ishda ishlagansiz" (`cm.*`, uz/ru).
- **Asosiy mijoz** `vac.isPrimary(client)` = faol va sinov emas (hozir Tarnov). Kabinet: ro'yxat boshida, "Avval mos"
  tartibida "Tasdiqlangan ish o'rinlari" / "Boshqa ish o'rinlari" sarlavhalari. Bot (`firstTouch.openJobs`): asosiy
  mijoz ishlari birinchi — tashqi vakansiyalar har kuni `confirmedAt` yangilangani uchun Tarnovni pastga surardi.
- Test `candmatch.test.js`. Lokalda 375 px kenglikda ko'rildi. Telegramda HALI SINALMAGAN.

## Ish bo'limi ichma-ich: lavozim kartalari; Administrator va Sotuvchi alohida lavozim (2026-11-29)
Anas: "Vakansiyalarga kirganda lavozim kartalari tursin — ofitsiantni bossa hamma ofitsiant vakansiyalari, ichma-ich".
Keyin: "savdo vakillari ham, administratorlar ham menejerga kirib ketgan — alohida bo'lishi kerak".
- **Nomzod kabineti (profil.html):** 1-qavat — qidiruv, "Sizga mos" bloki (3 tagacha, bosmasdan ko'rinadi; mos yo'q
  bo'lsa — tasdiqlanganlar), lavozim kartalari 2 ustunli to'r (ikonka, nechta ish, maosh oralig'i, "N ta mos"; nomzodning
  o'z lavozimi birinchi va ko'k chiziqli), "Hammasini ko'rish". 2-qavat — "‹ Lavozimlar", nomi, soni, Tuman/Smena/
  Saralash, ro'yxat (asosiy mijoz tepada). 3-qavat — vakansiya sahifasi. Telegram "Orqaga" har qavatda bir qadam
  (`syncBack`/`onBack`). Lavozim chiplari olib tashlandi (kartalar o'rnini egalladi); eski `JC2=false` karta kodi o'chirildi.
  Rad etilgan variant: 3 qavatdan chuqur — Telegram ichida yo'qolib qolinadi; "Sizga mos"ni ichkariga yashirish — ariza kamayadi.
- **Lavozimlar (data/roles.js, YAGONA):** + `administrator` (administr|админ|resepshn), + `sotuvchi` (sotuvchi, продав,
  savdo vakili/agenti, sotuv/savdo menejeri); menejer — faqat boshqaruvchi. Telefon orqali sotuv ("Call-center") —
  operator. Bot, anketa, qidiruv, AI ro'yxatlari ROLES'dan o'zi oladi; qo'lda yozilganlar yangilandi (miniapp, vakansiyalar,
  arizalar, qo'ng'iroqlar, rekruting, tashqi, rezyume, anketa/profil emoji). Tashqi vakansiyalar ulushi: administrator 6,
  menejer 6, sotuvchi 4.
- **Mavjud ma'lumot:** `POST /api/agency/roles-split` (apply:false — ro'yxat; apply:true — menejer/boshqa/operator dan
  administrator/sotuvchi ga, faqat guessRole topsa). Testlar `rolesplit.test.js`.
- **Jonli (07477a8):** roles-split apply:false — 41 nomzod (menejer→administrator 37, menejer→sotuvchi 2,
  operator→administrator 2), 7 vakansiya (6 ochiq); Anas tasdig'i bilan apply:true — hammasi ko'chdi, qayta tekshiruvda 0.
  Ochiq ishlar lavozim bo'yicha: operator 10, oshpaz 7, ofitsiant 6, administrator 4, kassir 4, sotuvchi 2, menejer 1,
  xostess 1, boshqa 1. Nomzod kabinetidagi yangi ish bo'limi Telegramda HALI SINALMAGAN.

## Urg'u xostessga: buyurtma yig'uvchi va savdo vakili to'xtatildi, xostess manbasi (2026-11-29)
Anas: "Buyurtma yig'uvchi va sotuv vakili vakansiyasini o'chirib tur. Urg'uni xostessga beramiz — 5 tacha yaxshi
tasdiqlangan xostess vakansiyasi top."
- To'xtatildi (status `paused`, nomzodga ko'rinmaydi, qayta yoqsa bo'ladi): Tarnov "Buyurtma yig'uvchi (saboy, dostavka)",
  REMAX "Savdo vakili". Tashqi vakansiyalar ulushi `sotuvchi: 0` — avtomatik qayta qo'shilmasin.
- cloz.uz xostess kasb sahifasi (`/professions/xostess`, 3 sahifa) manba qilib qo'shildi (`CLOZ_PROFS`, faqat
  "Toshkent shahri"; `POST /api/ext/collect {sources:['clozprof']}`). Lokal o'lchov: 47 e'lon, Toshkentda yangi 27;
  maosh va grafigi to'liq, jins cheklovisiz: EFENDI, TETTO Lounge, SHOSH ART, Kohna Chig'atoy, Beshbarmoq house,
  Sezam Garden. Kontakt cloz'da yopiq — ochiq manbadan qidirildi.
- `roles.js`: "хостел/hostel" xostess emas (tg'dagi "администратор в новый хостел" xostess bo'lib tushgan edi).
- **AI bo'sh javob (jonli, 14:15):** clozprof yig'ish 17 xostess e'loni qo'shdi; EFENDI va boshqalarda AI faqat sarlavha
  qaytardi (manbada maosh 250–400 ming/kun, 6/1, 10:00–23:00 aniq yozilgan). Endi `draft()` bunday javobni saqlamaydi
  (`AI_EMPTY`), `tries` oshadi, qayta urinishda boshqa model (smart/fast navbat bilan), 3 tadan keyin navbatdan chiqadi.
  Xatoda faqat `error`/`tries` yoziladi (butun hujjat emas). 9 restoran telefoni ochiq manbadan (2GIS, Yandex, goldenpages,
  Ribambelle — saytidagi HR raqami) kiritildi.
- **Haqiqiy sabab (14:40):** AI sayt (cloz) e'lonlarini ham "ish beruvchi kontakti yo'q" deb rad etib, maydonlarni
  to'ldirmagan; kod bu rad etishni bekor qilib (`contactOnly`), bo'sh qoralamani saqlagan — himoya esa faqat rad etilmagan
  javobni tekshirgan. Endi kontakt bo'yicha qarorni AI emas, server qiladi: prompt'dan qoida olindi ("kontakt yo'qligi —
  rad sababi emas, maydonlarni baribir to'ldir"), Telegram postida kontakt bo'lmasa — server rad etadi; bo'sh javob
  himoyasi yakuniy `ok` ga qaraydi.
- **Jonli natija (20:10):** AI kvotasi yana tugadi (429) — 5 ta xostess qo'lda, faqat manba matnidagi faktlar bilan
  to'ldirildi (panel PATCH, avtomatik joylash): EFENDI (250–400 ming/kun, 6/1 10:00–23:00), TETTO Lounge (300–350 ming/kun,
  15:00–03:00, 3 kun stajirovka 200 ming), Sezam Garden (200–400 ming/kun, "to'liq stavka, grafik suhbatda"), SHOSH ART
  (250–300 ming/smena, 6/1, har hafta), Kohna Chig'atoy (250–280 ming/smena, 10:00–22:00). Manbada maosh davri yozilmagan
  joyda — "smena" va shartlarda "maosh davri murojaatda aniqlashtiriladi". Beshbarmoq: AI "haftalik 250 mingdan"ni kunlik
  deb yozgan — maosh olib tashlandi, jalb qatorida haftalik. Ochiq xostess: 1 -> 7. Hech biri agentlik qo'ng'irog'i bilan
  tasdiqlanmagan (`verifiedAt` yo'q).

## Nomzodlarga "lavozimingiz bo'yicha yangi ishlar" xabari; nomzodlar ro'yxati 500 xatosi (2026-11-29)
Anas: "Botda nechta aktiv foydalanuvchi bor? Vakansiyalar qo'shildi — har biriga o'z lavozimiga qarab xabar, ko'rish tugmasi".
- **Topilgan nuqson:** `GET /api/recruitment` (panel "hh.uz bazasi", "Anketadan") 100 dan ortiq yozuvda 500 berardi —
  nomzod hujjati ichida rezyume fayli va rasm (o'rtacha ~300 KB, 894 nomzod = 266 MB), MongoDB sort bosqichi proyeksiyadan
  oldin to'liq hujjatni xotirada ushlaydi: 101 x 300 KB > 32 MB. Endi tartib va sahifalash serverda (yengil maydonlar ->
  id'lar -> faqat sahifa hujjatlari). Test `reclist.test.js`. Uzoq muddatli yechim — fayl/rasmni alohida kolleksiyaga (ochiq ish).
- **`jobPost.digest`** (`POST /api/agency/job-digest` apply:false/true, `GET` — holat): oxirgi 3 kunda qo'shilgan ochiq
  ishlar nomzod lavozimi bo'yicha, bitta xabar: "💼 Xostess lavozimi bo'yicha yangi ishlar qo'shildi — 4 ta" + 3 tasi
  (eng mosi birinchi, matchScore) + "…va yana N ta"; tugmalar "Ish o'rinlarini ko'rish" (kabinet `profil.html#r=<lavozim>`
  — lavozim ro'yxati ochiladi) va "🔕 Bunday xabarlar kerak emas". Kimga YO'Q: botni bloklagan/to'xtatgan, xabar o'chirgan,
  ish qidirmayotgan, sinov, 20 soat ichida xabar olgan (alertCandidates bilan umumiy `jobAlertAt`), ariza bergan ishi
  ro'yxatdan chiqariladi. 403 (bloklagan) — `tgState: blocked`. Yuborish fonda, 60 ms oraliq. Test `digest.test.js`.
- **Jonli (d5357df):** `GET /api/recruitment?limit=1000` — 200, 885 nomzod (ilgari 500). Botga ulangan: 134 (linked 130,
  bloklagan 4); faol 130, ish qidirmayotgan 2, ish qidirayotgan va xabarga ochiq 128 (ofitsiant 52, xostess 26,
  operator 17, menejer 11, boshqa 10, oshpaz 7, kassir 4, barmen 1); 7 kunda ulangan 84, 30 kunda 110.
  job-digest apply:false — 37 yangi ish, 107 nomzodga xabar (ofitsiant 52, xostess 26, operator 17, oshpaz 7, kassir 5).
- **Yuborildi (Anas tasdig'i bilan, 2026-11-29 20:24):** 107 dan 106 tasiga yetdi, 1 tasi yetmadi (ehtimol botni
  bloklagan — 403 bo'lsa `tgState: blocked`). Arizalar soni va "Ish o'rinlarini ko'rish" bosilishi — analitikada kuzatiladi.

## Potensial mijozlar: taklif havolasi, mijoz faqat qaror qiladi; "kredit" -> "nomzod" (2026-11-29)
Anas: "Potensial mijozga qisqa xabar: arizachilar va agentlik haqida, «Nomzodlarni ko'rish» tugmasi -> bot, panel. Birinchi
kirgani uchun 3 ta. Mijoz o'zi harakat qilmasin, faqat qaror qiladi — HR gaplashib, suhbat vaqtini o'zi belgilaydi.
Kredit deb odamni qo'rqitmaylik."
- **Rad etilgan/tuzatilgan:** bot ish beruvchiga birinchi yoza olmaydi (Telegram qoidasi) — taklif matnini agentlik o'z
  Telegrami/SMS'idan yuboradi, panel tayyorlaydi. "3 kun ishlagan nomzod uchun to'lov" tarixda qaror sifatida yo'q;
  kontakt (endi "nomzod") modeli qoldi — natija uchun to'lovni nazorat qilib bo'lmaydi.
- **Kredit -> nomzod** (mijozga ko'rinadigan 75 matn, uz/ru: balans, tariflar, bot, xatolar; ichki jurnal va agentlik
  xabarlari — o'zgarmadi). Xato matni `Balansda nomzod qolmadi`.
- **`Client.managed`** (+ `vac.isManaged` — eski yozuvlar "Tashqi manba" izohi bo'yicha): tashqi manbadan kelgan ish beruvchi.
  Mini App arizada faqat "Suhbatga chaqirish" (= mavjud `pick`: agentlikka kontakt va "Rozi — ochish / Yo'q") va "Kerak emas";
  `open` serverda rad etiladi. Asosiy mijoz (`isPrimary`) hisobiga kirmaydi.
- **Panel `/tashqi.html` "Potensial mijozlar"** (`GET /api/ext/leads`, `POST /api/ext/leads/:id/invite`): arizasi bor
  ish beruvchilar (kutayotgan arizalar bo'yicha), holat (yuborilmagan / tayyorlangan / havolani ochdi), taklif matni uz/ru
  (nomzodlar ism-telefonsiz: lavozim, tajriba, yosh, tuman; agentlik haqida 1 jumla; "dastlabki 3 ta bepul"; havola),
  Nusxalash / Telegram'da ulashish / SMS.
- **Havola** (`/start client_<token>`, managed): faol, `billing.startTrial` (3 ta, 7 kun), xabar + "Nomzodlarni ko'rish"
  (Mini App `?apps=<vakansiya>`), agentlikka "🎯 Potensial mijoz havolani ochdi". Test `leads.test.js`.
- **2-bosqich QURILDI (2026-11-29):** `interviews.agencySchedule` — HR nomzodga qo'ng'iroq qilib, panelda vaqtni kiritadi.
  Tartib: vaqt tekshiruvi (30 daqiqadan keyin, 30 kun ichida) kontakt ochilishidan OLDIN -> kontakt ochiladi
  (`shortlist.reveal({quiet:true})`: alohida "kontakt ochildi" xabarlari va "tarifni yangilang" (`lowBalance`) YO'Q —
  bepul 3 tadan birinchisidayoq tarif taklifi mijozni qo'rqitardi; balans tugasa panel xato ko'rsatadi, tarifni HR gaplashadi)
  -> nomzod botda bo'lsa `offer(mode:'fixed')` (✅/❌, eslatmalar, keldimi?, kelmasa qaytarish — mavjud zanjir), botda
  bo'lmasa darhol `confirmed` (telefonda kelishilgan) -> mijozga BITTA xabar `ivx.cAgHead/cAgBody`: ism, lavozim, telefon,
  vaqt, manzil, balans. Vaqtni o'zgartirish qayta yechmaydi (eski suhbat bekor).
  "Rozi emas" (`POST /api/ext/leads/:id/decline`, sabab `CAND_REASONS`): `candidate_no`, yechilmaydi, mijozga ismsiz
  `ivx.cAgNo` ("boshqa nomzodni tanlashingiz mumkin").
  Panel: har potensial mijoz kartasida "Suhbatga chaqirilganlar" (holat, telefon, botda bor/yo'q, "Suhbat vaqti" /
  "Vaqtni o'zgartirish" / "Rozi emas"), "N tasiga qo'ng'iroq qiling" bo'yicha tepada. Test `leads.test.js` (7).
  **Telegramda HALI SINALMAGAN.**

## Arizalar ish stoli: bitta odam — bitta karta; rad sababi va nomzodga BITTA xabar (2026-11-30)
Anas: "Arizalar chalkashib ketgan, bitta nomzod 5-6 marta ariza tashagan, filtr qilish qiyin. Rad javoblari, boshqa javoblar
nomzodga borishi kerak. Dizayn boyroq, professional — hamma ma'lumot kichkina belgiga tiqilmasin."
- **O'lchov (jonli):** "Yangi"dagi 298 ariza = 108 odam (22 kishi 5+ ariza, bittasi 10 ta); 351 arizadan 3 tasida
  "bog'lanildi". Ildiz sabab — bir ishni qiladigan IKKI sahifa: Arizalar (ariza bo'yicha) va Qo'ng'iroqlar (odam bo'yicha,
  136 kishi, ishlatilmagan).
- **Topilgan nomuvofiqliklar:** (1) "Mos emas" 10 arizali odamga 10 ta xabar yuborardi; (2) agentlik rad etganda nomzodga
  "boshqa nomzod tanlandi" — ish beruvchiga yuborilmagan bo'lsa yolg'on; (3) "Javob bermadi" nomzodga hech narsa demasdi;
  (4) birinchi taklif maketidagi lavozim sanoqlari to'qima edi (endi navbatdan hisoblanadi); (5) 108 va 136 — ikki ta'rif.
- **Server:** `applications.agencyRejectMany` (`REJECT_WHY`: unfit / exp / declined / filled; `Application.rejectWhy`;
  declined -> `reason:'withdrawn'`) -> `appLife.notifyRejected` — bitta xabar, takror nomlar jamlanadi («Ofitsiant» (2 ta
  o'rin)), ish beruvchi nomisiz. `agencyReject` shu ustida. `callQueue.record(unfit, why)`; "Javob bermadi" -> `tellNoAnswer`
  ("qo'ng'iroq qildik, ulana olmadik" + "📞 Hozir gaplasha olaman", `cq:now:<id>`) -> `onCallMe`: `callLast:'callme'`, navbat
  boshida, agentlikka telefon bilan xabar. Hal qilingan anketa nomzodi navbatga anketa bo'lib qaytmaydi (`rejectWhy` touched).
- **Panel `/arizalar.html`** qayta yozildi: chapda navbat (Qo'ng'iroq / Ertaga / Jarayonda / Yakunlangan, qidiruv, Mijozlar /
  Potensial, lavozim bo'yicha odam sanog'i), o'ngda karta: rasm, ism, telefon katta, belgilar (telefon tasdiqlangan, botda /
  botda yo'q, manba, "Hozir gaplasha oladi"), faktlar (kutgan maosh, smena, tajriba, kutish), har ariza alohida (mijoz /
  potensial, moslik bali va sabablari, "Ish beruvchiga yuborish" / "Rad etish" — sabab va nomzodga boradigan matn oldindan
  ko'rinadi), qo'ng'iroq natijasi (Javob bermadi / Gaplashdik / Hammasini rad etish), qaror qilinganlar. Amaldan keyin
  keyingi odam. Telefonda bir ustun. `qongiroq.html` -> arizalar'ga yo'naltiradi; menyuda bitta "Arizalar" (`callsDue`).
  Testlar `desk.test.js` (3), jami 315. Lokal ko'rinishda bosib ko'rildi. **Jonli va Telegramda HALI SINALMAGAN.**

## Arizalar v3: "Qo'ng'iroq rejimi" + "Ro'yxat"; bir nechta arizaga bitta amal (2026-11-30)
Anas jonli skrinshotdan keyin: "o'zing tanqid qil", so'ng "ko'rinishni boshqacha yondashuv bilan qil, UI/UX skill'lar,
hh va shunga o'xshash platformalarni o'rgan, ideya ol".
- **Tanqid (jonli ma'lumot bilan):** 3+ arizali 70 kishidan 48 tasi hammasini 1 daqiqa ichida bergan — bot anketadan keyin
  ko'rsatgan 5 tagacha ishga o'zi yuboradi (`survey.finalize`, `offerIds`, bot va'dasi `ft.cAsk`). Har ariza uchun alohida
  qaror = HR 5 marta bosadi, nomzod 5 xabar oladi. "Bugun kelgan" 24 soat bilan hisoblanardi (kechagi ham "bugun"). Ro'yxat
  qatori hammada bir xil ("Tarnov va yana 4 joy"), moslik 255/314 arizada 70+ — ajratmaydi, vaqt 3 marta takror.
  Ma'lumot xatolari: lavozim mos kelmasa "✗ Lavozimi mos" (`ms.role` + ✗), 6 oy tajriba "1+ yil tajriba".
- **Tadqiqot:** hh "Отклики" (ro'yxat, "по соответствию", "Не ответил на звонок" — bir bosish + xabar, ~25% qaytadi),
  Huntflow/Lever (bir odam — bir profil, har vakansiya alohida blok), Greenhouse App Review / Ashby / Gem (bitta-bitta
  ko'rib chiqish, klaviatura, "Reject from all jobs", sabab -> shablon), Teamtailor (sabab tanlansa matn o'zi), LinkedIn
  (Good fit / Not a fit).
- **Qurildi:** `/arizalar.html` ikki rejim. "Qo'ng'iroq rejimi": chapda nomzod (rasm, belgilar — telefon tasdiqlangan, botda
  / botda yo'q, 18 yoshga to'lmagan, "Bot N ta ishga o'zi yubordi", "Hozir gaplasha olaman"), "Suhbatda aniqlang" (maosh,
  smena, tajriba — ish shartlari bilan solishtirma; ishga chiqishi, yo'l — anketa javobidan, yo'q bo'lsa "So'rang"), ishlar
  ro'yxati belgilanadi; o'ngda to'q pult: telefon katta, Qo'ng'iroq / Telegram / Rezyume, natija 1/2/3, "Ishlar bo'yicha" —
  belgilanganlarni BITTA tugma bilan yuborish, qolganini sabab bilan yopish (matn oldindan, sabab keyingi odamga saqlanadi),
  Oldingi / Keyingi, J/K. "Javob bermadi" va "Mos emas" dan keyin keyingi odam. "Ro'yxat": bo'limlar, qidiruv, kimga,
  tartib (navbat / eng mos / eng uzoq kutgan), lavozim bo'yicha odam sanog'i, jadval (eng mos ish, moslik, arizalar soni).
  Tepada bugun: gaplashildi, ish beruvchiga yuborildi, kutmoqda + chiziq.
- **Server:** `POST /api/vacancies/applications/bulk` {shortlist|reject, appIds, why} — `shortlistOne` (bitta ariza yo'li
  ham shu), `appLife.notifyProposedMany` (bitta xabar), rad — `agencyRejectMany`. Inbox'da `decidedAt`. `matchScore`:
  `roleNo`, `expMo` (uz/ru).
- Testlar `desk.test.js` (5), jami 317. Lokal ko'rinishda bosib ko'rildi. **Jonli va Telegramda HALI SINALMAGAN.**
- **Ochiq savol (Anas qarori):** bot anketadan keyin 5 tagacha ishga o'zi ariza yuboradi — kamaytirish yoki "qiziqish" deb
  belgilash mahsulot qarori; ish stoli hozircha buni bitta amal bilan hal qiladi.

## Potensial mijozga faqat tanlangan nomzodlar — "tavsiya" (2026-11-30)
Anas: "potensial mijozlar vakansiyasini o'rgan, arizachilardan mos kelganlarini ayt, keyin eng moslarini yuboramiz".
Tahlil (30 vakansiya, 77 nomzod, 239 ariza): taklif matni eng YANGI 5 kishini sanardi, Mini App esa mijozga HAMMA
arizani (SHOSH ART — 24 ta) ko'rsatardi — "eng mos"ni yuborishning yo'li yo'q edi.
- **`Application.recommendedAt`** — agentlik tavsiya qilgan vaqt. Qoida YAGONA: `vacancy.clientAppFilter(cl)` — potensial
  (managed) mijoz faqat tavsiya qilinganlarni ko'radi. Mini App: ro'yxat, vakansiya arizalari, sanoqlar (`/hr/hello`,
  tugma soni, `funnelFor`), bitta ariza (ko'rish, pick, ovoz) — `visibleApps`. Asosiy mijozlarga ta'sir yo'q.
- **Qolganlar rad etilMAYDI** — "Arizalar"da kutadi, nomzodga xabar bormaydi.
- Panel `/tashqi.html` -> "Nomzodlarni tanlash": chapda vakansiya talablari (maosh, grafik, joy, talablar), o'ngda
  arizachilar (rus tili, maosh kutishi, o'qishi, ish tarixi, moslik sabablari, "Boshqa joyga ham tanlangan: ...",
  "Botda yo'q"). Saqlash -> mijoz botni ochmagan bo'lsa darhol "Taklif matni".
  `GET /api/ext/leads/:id/apps`, `POST /api/ext/leads/:id/recommend {appIds, on}`.
- Taklif matni (`inv.msgRec`) va bot salomi (`inv.helloRec`) — "ariza qoldirganlar orasidan sizga eng mos N ta
  nomzodni tanladik"; tanlanmagan bo'lsa taklif 400. Botni ochgan mijozga yangi tavsiya — vakansiya bo'yicha BITTA
  xabar (`inv.recNew`). Yangi ariza haqidagi avtomatik xabar potensial mijozga endi bormaydi (`applications.submit`).
- Mijoz "Suhbatga chaqirgan" arizani tanlovdan olib bo'lmaydi.
- Tahlilda topilgan, TUZATILMAGAN: moslik bali vakansiyaning til talabini hisobga olmaydi (rus tilini bilmaydigan
  odam "rus tili mukammal" vakansiyaga 94); bitta nomzodda `experienceYears: 3`, anketada "Tajribasiz" (bali 100);
  SHOSH ART ofitsiant/mangalchi maoshi "oyiga 300–800 ming" (aslida kuniga).
- Test `leads.test.js` (7, yangilandi), jami 317. Lokal ko'rinishda bosildi (kompyuter va telefon). **Jonli: de04b34**
  (/ping, `tashqi.html` yangi tugma, `/api/ext/leads/:id/apps` himoyalangan — 401). Panel sessiyasi tugagan — haqiqiy
  ma'lumot bilan oyna ochib ko'rilmadi. **Telegramda HALI SINALMAGAN.**

## Nomzod tanlash — alohida sahifa `/tanlov.html` (2026-11-30, qayta qurildi)
Anas jonli oynani ko'rib: "tushunarsiz, yuzaki... headhunter, Huntflow'ni ko'r". Sabab: ro'yxat moslik bali bo'yicha
tartiblangan, ball esa vakansiya talablarini o'qimaydi (rus tilini bilmaydigan odam "rus tili mukammal" vakansiyada 94 —
eng tepada); ikki vakansiya bitta ro'yxatda; hamma qatorda bir xil yashil belgilar; talablar alohida ustunda.
- **Sahifa** (Huntflow kabi uch ustun): chapda vakansiya (maosh oylikka keltirilgan, grafik, talablar) va papkalar
  (hh "Отклики": Talablarga mos / Telefonda aniqlang / Bitta talab yetmaydi / Mos emas / Mijozga yuborilgan); o'rtada
  hh kartasi (ism-yosh, o'ngda maosh, lavozimdagi tajriba, oxirgi ish joyi, FAQAT muammo belgilari); o'ngda nomzod
  kartasi — talablar bilan bandma-band solishtiruv, botdagi javoblar, ish tarixi, anketa, boshqa arizalari.
  "Mijozga yuborish" darhol saqlanadi va keyingi nomzodga o'tadi; J/K, Enter. Ball ko'rsatilmaydi.
- **Mantiq — `matchScore.checks/flags`** (yagona joy): rus tili talabi matndan (mukammal/erkin -> 3-daraja), tajriba
  AYNAN shu lavozimda (ish tarixi rol+muddat), `workNone` — profildagi AI yili hisobga olinmaydi, maosh oylikka
  (kunlik x26; "oyiga 300 ming" — kunlik), kunduzgi talaba + kunduzgi ish, tumanlar qo'shnichiligi (yarim tundan keyin
  tugaydigan ishga uzoq tuman — qizil), botdagi javob (30/60/90 daq) ustun, 18 yoshga to'lmagan, bot holati.
  Yosh talabi tekshirilmaydi (kamsitish — `matchScore` boshidagi qoida).
- `tashqi.html`dagi oyna olib tashlandi — tugma `/tanlov.html?c=<mijoz>` ga olib boradi.
- Test `desk.test.js` (+1), jami 319. Lokal ko'rinish TETTO'ning haqiqiy arizachilari shaklida (`.preview/gen-tetto.js`).
- **Jonli: 9b659b5** (/ping, `tanlov.html`, API 401). Panel sessiyasi tugagan — haqiqiy ma'lumot bilan ochib ko'rilmadi.
- **Qayta (2026-11-30, Anas: "tajribasi bor odam tajribasiz chiqdi; vakansiyaning har bandiga nomzod javobi; oylik mos
  emas demang"):** ish tarixi noto'g'ri maydon nomlari bilan o'qilgan edi (anketa — `workRaw {role, place, dur}`, rezyume —
  `workHistory {company, position, period, description}`). `matchScore.compare` — vakansiyaning 7 bandi (lavozim, ish
  vaqti, grafik, maosh, vazifalar, talablar — har biri alohida, manzil) va har bandga rezyumedan javob. Qizil faqat
  haqiqiy to'siq (lavozim / talab qilingan tajriba / talab qilingan tilni bilmaydi). Maosh HECH QACHON qizil emas —
  "kelishiladi" izohi; yo'l va vaqt — "telefonda aniqlang". Eski `checks/needs` olib tashlandi.
- **Jonli: b29d355** (birinchi urinish CI'da yiqildi — `leads.test` tanlanganlar tartibiga bog'langan edi, tuzatildi).
  /ping, `tanlov.html`, API 401 tekshirildi. Panel sessiyasi yo'q — haqiqiy ma'lumot bilan ochib ko'rilmadi.

## Aniq tajriba muddati va vakansiyaning majburiy maydonlari (2026-11-30)
Anas: "anketada xatolik bor... tajribasi aniq muddat bilan, muddatni o'zi kiritadi, osonlashtirib; mijoz vakansiyasida
kompaniya nomi, vakansiya nomi, maoshi, ish grafigi, lokatsiyasi, talablari kerak".
- **Nomzod:** ism, yosh (tug'ilgan sana), talabami, tuman, telefon — anketada allaqachon majburiy edi. Muddat oraliqdan
  ("1–3 yil") **aniqqa**: ish joyi oynasining 3-bosqichi — "Yil 0…10+" va "Oy 0…11" raqamlari, ikki bosish, "1 yil 4 oy".
  `workRaw.mo` (oy); `dur` (oraliq kaliti) serverda `I18N.durOf(mo)` dan — filtr, qidiruv, `DUR_MONTHS` o'zgarmadi.
  `workHistory.period` = "1 yil 4 oy"; `experienceMonths` aniq. Kabinet tahriri (profil.html) ham shunday; rezyumedan
  kelgan aniq matn ("2019–2021", "1 yil 4 oy") tahrirda aniq (`historyToWork` -> `mo`). Ovozli anketa — oraliq, avvalgidek.
  `I18N.moText/workDur/durOf` (brauzer ham, server ham). HR solishtiruvi (`matchScore.jobsOf`) aniq muddatni ko'rsatadi.
  Eski nomzodlarning javobi oraliqligicha qoladi (ular o'zgartirmaguncha).
- **Vakansiya:** `vac.missing(v, company)` — kompaniya nomi, nomi, maosh, grafik, manzil, talablar, vazifalar.
  Panel `POST /api/vacancies` va forma saqlash (`PATCH` nomi bilan) to'liq bo'lmasa 400 "To'ldiring: ..." (holat
  o'zgartirish — tekshirilmaydi). Tashqi qoralama: avtomatik joylash va qo'lda "Qo'shish" ham shu ro'yxat bilan
  (kompaniya nomi — `employer.name`/`raw.org`; Telegram postida nom yo'q — HR kiritadi). DIQQAT: `cleanup apply:true`
  endi manzil/talabsiz ochiq tashqi vakansiyalarni ham yopadi — avval `apply:false` bilan ko'rib, Anas tasdig'i bilan.
- Testlar: `desk.test` (+2), `extvacancies.test` namunalari to'ldirildi; jami 321. Anketa lokal ko'rinishda bosildi
  (telefon). Kabinet tahriri lokal ko'rinishda bosilmagan. **Jonli va Telegramda HALI SINALMAGAN.**
- **Qo'shimcha (Anas):** "Bir vaqtda nechta stolga xizmat qilgansiz?" (`c_stol`) — kerak emas: shablondan olindi, bazadagi
  anketalarda turgan bo'lsa ham `survey.RETIRED` uni ko'rsatmaydi (yozuv va eski javoblar joyida). "Nomzod tushunadimi?" —
  yorliqlar savol bo'ldi ("Necha yil?" / "Necha oy?"), izoh "1 yildan kam bo'lsa — faqat oyni tanlang", pastda "Jami: 8 oy".
- Ish joylari ostida "Boshqa joyda ham ishlaganmisiz? Hammasini qo'shing" (`ank.w.moreQ`) — ikkinchi joy ko'zdan qochmasin.
- **Jonli: b504b6b** (`th-i18n`, `anketa.html`, `profil.html` yangi kod, API 401). Tuzoq: deploy ishlayotganda commit
  qilmang — skript `main`ga yangi HEADni yubordi va "push bo'lmadi" dedi (b504b6b CI'siz chiqdi: faqat matn/CSS, lokal
  sintaksis testi o'tgan). **Telegramda HALI SINALMAGAN:** yangi muddat ekrani, ikki ish joyi, stol savoli yo'qligi.

## Potensial mijozga yuborishdan oldin oqim tekshiruvi (2026-11-30)
Anas: "nomzod yuborish qildim, xatolik bo'lmasin: bot salomi -> Nomzodlarni ko'rish -> Mini App, to'liq rezyume, ikki tugma".
Butun oqim haqiqiy server kodi bilan xotiradagi bazada yurgizildi (`.preview/gen-managed.js` -> `mock-managed.js`), Mini App
shu javoblar bilan bosildi. Topilgan va tuzatilgan:
- **Ikki vakansiyali mijoz (TETTO):** bot salomi faqat eng ko'p arizali vakansiyani aytardi ("«Ofitsiant» ... 3 ta" —
  biri xostess edi), tugma Mini App'ni shu vakansiyaga filtrlab ochardi — qolganlari yashirin. Endi hamma vakansiya
  nomi (`inv.helloRecN`/`inv.msgRecN` — ko'plik), son — ODAMLAR (ariza emas), tugma `?apps=all` (Nomzodlar, filtrsiz).
- Agentlikka xabar: "Tanlangan nomzodlar: N · bepul nomzodlar: N" (ilgari arizalar soni va qattiq "3 ta").
- Mini App "Bugun": "3 ta kontakt qoldi" -> "3 ta nomzod qoldi" (kredit->nomzod nomlanishidan qolib ketgan).
- Tajribasiz nomzod kartasida "Ish tajribasi ko'rsatilmagan" -> "Tajribasiz" (`workNone` anonim kartaga qo'shildi).
- Tekshirildi va to'g'ri: faqat tavsiya qilinganlar ko'rinadi; kartada smena, maosh, tillar, ta'lim, moslik, ish tajribasi
  (aniq muddat); "Suhbatga chaqirish" -> `pick` + "Qabul qilindi. HR..." ; "Kerak emas" — tasdiq bilan.
- Test `leads.test` (+1, ikki vakansiya), jami 322. Haqiqiy mijozlar ro'yxati (kimga yuborilgan) panel sessiyasisiz
  ko'rilmadi.
- **Birinchi xabar (Anas):** "Assalomu alaykum, {mijoz nomi}! Bu — TalentHub, ishga joylash platformasi. Sizning «...»
  e'loningizga platformamizda nomzodlar ariza qoldirgan. Sizga eng mos N tasini tanladik. Ko'rish uchun pastdagi tugmani
  bosing." — "3 tasi bepul" YO'Q (taklif matnida ham). "Suhbatga chaqirish"dan keyin: "Qabul qilindi. Endi biz nomzod
  bilan bog'lanamiz, tafsilotlarni kelishamiz va suhbat vaqtini sizga shu yerda yuboramiz." Bepul 3 ta (trial) o'zi
  qoladi — faqat matnda aytilmaydi. Start tugmasini Telegram avtomatik bosmaydi (anketa havolasida ham shunday).
- **Jonli: d521cad** (birinchi xabar, ikki vakansiya tuzatishi, "nomzod qoldi", "Tajribasiz"). Fayllar tekshirildi.
  **Telegramda HALI SINALMAGAN** — birinchi haqiqiy mijoz TETTO Lounge.

## Qo'shimcha nomzodlar — ilmoq (2026-11-30)
Anas: "nomzodlarni ko'rib bo'lgandan keyin Headhunter'dagi tajribali professional nomzodlarni ilmoq qilib ko'rsatamiz;
hh nomi bilinmasin — bu bizning platforma; chalkash emas, mos tushadiganini o'zim tanlayman (obunam bor)".
- **`Offer`** (yangi kolleksiya, `services/offers.js`): agentlik bazasidan (asosan hh rezyumelari) qo'lda tanlangan, ariza
  BERMAGAN nomzod. Application EMAS — ariza 64 joyda o'qiladi ("Arizalarim", "o'rin yopildi" xabari, SLA, qo'ng'iroq
  navbati): ariza bermagan odamga ular tegmasin. id `of_...`.
- **Panel `/tanlov.html`**: vakansiya ichida "Arizachilar | Bazadan qo'shimcha". Bazadan — shu lavozimdagi, shu mijozga
  ariza bermagan nomzodlar, xuddi o'sha 7 bandli solishtiruv bilan (`GET /api/ext/leads/:id/base`); "Qo'shimcha qilib
  yuborish" (`POST /api/ext/leads/:id/offer {vacancyId, candidateIds, on}`). Ismi ostida "hh.uz bazasi" — faqat HR ko'radi.
- **Mijozga**: botni ochgan bo'lsa — bitta xabar `of.new` ("bazamizdan yana N ta tajribali nomzod"). Mini App
  "Nomzodlar"da arizachilardan KEYIN alohida blok: "Bazamizdagi tajribali nomzodlar — «...» vakansiyangizga qo'shimcha
  tanladik". Kartada "«...» uchun bazamizdan tanlandi" (ariza emas). Tugmalar bir xil; `/applications/:id/:action`
  `of_` id'ni `offers.decide` ga yo'naltiradi: "Suhbatga chaqirish" -> oddiy tanlov (Shortlist 'selected', HR kontakt
  bilan xabar oladi), nomzodga xabar YO'Q (ariza bermagan). Rezyume ochiladi (`clientKnows` + Offer).
- **hh nomi hech qayerda**: `anonymize` oq ro'yxatidan `source` olib tashlandi; test JSON'da "hh" yo'qligini tekshiradi.
- `matchScore.rusOf` rezyumedagi til qatorini ham o'qiydi ("Русский — Родной" -> erkin, "Basic" -> boshlang'ich).
- Test `leads.test` (+1 to'liq oqim), jami 323. Lokal ko'rinish: panel (kompyuter), Mini App (telefon).
  **Jonli va Telegramda HALI SINALMAGAN.** Taklif matni (siz yuboradigan) qo'shimcha nomzodlarni sanamaydi — faqat arizachilar.
- **Jonli: 26d89d7** (`tanlov.html` "Bazadan qo'shimcha", Mini App ilmoq bloki, `/leads/:id/base|offer` himoyalangan — 401).
  **Telegramda HALI SINALMAGAN.**
- **Taklif matni qisqa ilmoq (Anas: "jalb qilmayapti, nomzodlarni ketma-ket yozibsan"):** nomzodlar ro'yxati olib
  tashlandi. Endi: "E'lonlaringizga TalentHub platformasida nomzodlar ariza qoldirdi: «Xostess» — 9 ta, «Ofitsiant» —
  16 ta. Eng mos N tasini saralab qo'ydik — rezyumelari tayyor, suhbatni o'zimiz kelishib beramiz. 👉 Nomzodlarni
  ko'rish: <havola>" (`inv.msgOne`/`inv.msgMany`/`inv.vacLine`; sonlar bazadan — rad etilmagan arizalar). Shaxsiy xabarda
  tugma qo'yib bo'lmaydi — havola oxirida turadi, Telegram uning ostida bot kartasini ("Botni ochish") o'zi chiqaradi.
- **Jonli: 2df736d** (qisqa taklif matni). Telegramda HALI SINALMAGAN.

## "O'zimda sinab ko'rish" — potensial mijoz sinov nusxasi (2026-12-01)
Anas: "buni men sinab ko'rishim kerak — qanaqa? Yo Tarnovga xuddi shunaqa xabar". Tarnovga YO'Q: u asosiy mijoz (hamma
arizachini ko'radi, oqimi boshqa), Anasning Telegrami Tarnovga ulangan bo'lsa havola uni uzardi.
- Panel `/tanlov.html` -> "O'zimda sinab ko'rish" (`POST /api/ext/leads/:id/test`): "🧪 SINOV · <mijoz>" (isTest + managed,
  `note: SINOV_NUSXA:<id>`) — o'sha vakansiyalar nusxasi, tanlangan arizachilar `Offer kind 'app'` (ariza nusxasi haqiqiy
  nomzodning "Arizalarim"iga tushardi — Offer'ni faqat Mini App o'qiydi), qo'shimcha nomzodlar ham. Har bosishda noldan.
- Havolani faqat agentlik admini ochadi: `client_` -> `testMode.setMode('lead')` (yangi rejim) — hozirgi ulanishlar
  eslab qolinadi, `/test` -> Admin qaytaradi. Boshqa odam ochsa — "faqat agentlik admini" (`inv.testOnly`).
- Sinovda "Suhbatga chaqirish/Kerak emas" — `offers.decide`: nomzodga xabar yo'q, ariza o'zgarmaydi; agentlikka "🧪 SINOV".
  `testMode.ensureClient` endi nusxalarni (managed) umumiy sinov mijozi deb olmaydi.
- Test `leadtest.test.js` (to'liq oqim), jami 324. **Telegramda HALI SINALMAGAN.**
- **Jonli: dadeae9** (`tanlov.html` "O'zimda sinab ko'rish", `/leads/:id/test` himoyalangan — 401). Telegramda HALI SINALMAGAN.

## Ilmoq tugma ortida — "Tajribali nomzodlarni ko'rish" (2026-12-01)

- Anas: mijoz "Nomzodlarni ko'rish" ni bosganda AVVAL arizachilar; shu ekranda tugma — bosilganda hh/bazadagi
  tajribali nomzodlar. Ilgari ular arizachilar ostida darhol ko'rinardi (`.gh-of` blok) — ilmoq sezilmasdi.
- miniapp.html: Yangi bo'limida hal qilinmagan qo'shimcha nomzodlar (`r.of`) ro'yxatdan chiqarildi, ostida karta
  `ofCtaHtml` (son bazadan, 3 ta yuz). Bosilsa `CD_OF` -> `renderOffers`: "‹ Arizachilar", sarlavha, izoh, ro'yxat.
  Telegram "Orqaga" ham qaytaradi (`onTgBack`, `syncBack`); pastki "Nomzodlar" tugmasi ham.
- Qo'shimcha nomzodning `vac` — asl vakansiya nomi (`offerVac`): botdagi `?apps=<vid>` filtri ularni endi yashirmaydi.
  "Yangi" soni va Bugun bo'limi faqat arizachilarni sanaydi; tanlangan/rad etilganlar odatdagi bo'limlarga o'tadi.
- Lokal ko'rinish `.preview/ilmoq-1-tugma.jpg`, `ilmoq-2-ochiq.jpg`. Testlar 324. **Telegramda HALI SINALMAGAN.**
- **Tuzatish (2026-12-01):** jonlida "Bazadan qo'shimcha" -> "Server xatosi". Sabab: `/leads/:id/base` da
  `sort({updatedAt})` indekssiz — Atlas hujjatni butunligicha (fileData PDF) xotirada saralab 32 MB dan oshardi
  (lokal takrorlandi: "Sort exceeded memory limit"). Endi `sort({createdAt}).hint({restaurantId, createdAt})`.
  Qoida: Candidate'ni indekssiz maydon bo'yicha SARALAMANG.

## Mijoz Nomzodlar: rezyume kartalari, vakansiya tablari, "Suhbat" bo'limi (2026-12-01)

- Anas jonlida sinadi (TETTO sinov nusxasi): ro'yxat "yuzaki" — "1 yil tajriba, 21 yosh" qatori rezyumeni ko'rsatmaydi.
- `rcHtml`: Yangi bo'limi va tajribali nomzodlar — rezyume kartasi: tajriba (sarlavha), lavozim · yosh · tuman,
  2 ta ish joyi (lavozim — joy · muddat), tillar, kutgan maosh, kunduzi o'qisa — belgi. Boshqa bo'limlar — qatorlar.
- Vakansiya select'i o'rniga tepada tablar `vacTabsHtml` ("Hammasi · Ofitsiant 2 · Xostess"), son — shu bo'limdagi,
  ko'p nomzodli vakansiya birinchi.
- Agentlik boshqaradigan mijozda "Jarayonda" -> **"Suhbat"** (`cd.workM`): "Suhbatga chaqirish" bosilgan nomzod shu
  yerga tushadi, holati "Suhbat vaqtini kelishyapmiz" (`line.hrM`) -> agentlik vaqt kiritsa (tashqi.html "Suhbat
  vaqti", `interviews.agencySchedule`) — suhbat vaqti. Tushuntirish oynasi (`ap.invitedOk`) faqat birinchi marta.
- Qarordan keyin keyingi rezyume avtomatik ochiladi (`CD_ORDER`), ro'yxat tugasa — ro'yxat.
- Lokal: `.preview/rc-1..3`. Testlar 324. **Telegramda HALI SINALMAGAN.**
- **Vakansiya tartibi (2026-12-02, Anas: TETTO'da "birinchi hostess, keyin ofitsiant"):** Mini App tablari va guruhlari
  ballga/songa qarab tartiblanardi — Ofitsiant oldinga chiqardi, bot salomida esa Xostess birinchi. Endi hammasi
  BITTA qoida `vacancy.byOpened` (birinchi ochilgan vakansiya — asosiy e'lon — birinchi): `/api/ma/applications`
  `vacOrder`, bot salomi, taklif matni, sinov nusxasi (createdAt tartibi saqlanadi). "Eng ko'p ariza" rad etildi:
  30-noyabrda TETTO'da Ofitsiantga 14, Xostessga 9 ariza — teskari natija berardi. Test `leadtest` (325).
- **Tablar qisqa (2026-12-02):** "Xostess (lounge, kechki smena)" tabi Ofitsiantni ekrandan chiqarib yubordi (Anas skrinshoti).
  Tabda qisqa nom (qavs, vergul, tire keyingisi olib tashlanadi; to'qnashsa — to'liq), 2 vakansiyagacha tablar teng
  kenglikda (`.vt3.fix`). To'liq nom — guruh sarlavhasida. `.preview/vt-qisqa.png`.

## Nomzod sahifasi: katta rasm, vaqt chizig'i (2026-12-02)

- Anas: "A-8SAC kodlari kerakmi? Rasmni katta qil, tajribani qiziqarliroq ko'rsat — hozir yuzaki".
- `showCand`: bosh qism `.cx-hero` — rasm butun kenglikda (`.xph`, balandligi ~360px, pastida qoraytirilgan qatlam
  ustida lavozim/ism va kontekst), rasm yo'q bo'lsa `.xnp` (yumshoq fon, lavozim belgisi). Nomzod kodi olib tashlandi.
  Ostida `.cx-stats`: tajriba · yosh · yashaydi.
- Ish tajribasi — vaqt chizig'i `.tl` (muddat ko'k, lavozim, joy, vazifalar); vakansiya nomining birinchi so'zi
  lavozimda bo'lsa — "Shu lavozimda ishlagan".
- Tuzoq: `.ph` klassi band (qidiruv kartasidagi rasm, 68px) — hero modifikatorlari `xph`/`xnp`.
- Lokal `.preview/cx-1..3`. Testlar 325. **Telegramda HALI SINALMAGAN.**

## Potensial mijoz qadamlari — analitika (2026-12-02)

- Anas: "TETTO'ga xabar yozamiz — analitikasi qadamlari bo'yicha tayyormi?" Yo'q edi: `track.js` faqat nomzodlarni yozadi.
- `Client.lead` {linkedAt, appAt, appLast, appOpens, ofAt}, `Offer.seenAt`. Yoziladi: botga taklif havolasidan kirdi
  (telegram `client_`), Mini App ochildi (`/me`, 30 daqiqada bitta — /me qarorlardan keyin ham chaqiriladi; birinchi
  ochilishda agentlikka "👀 ... nomzodlarni ko'ryapti"), "Tajribali nomzodlar" bosildi (`POST /api/ma/lead/offers`),
  qo'shimcha nomzod rezyumesi ochildi (`/applications/of_.../seen`).
- `/api/ext/leads` -> `steps` (`leadSteps`): taklif, bot, Mini App (necha marta, oxirgi), rezyumelar N/M, tajribali
  (ochdimi, N/M), qaror (suhbatga / kerak emas). Panel `/tashqi.html` kartasida chiziq (`leadStepsHtml`).
- Yo'lda topildi: `/leads` `credits` ni o'qimasdi — kartada "balans 0" ko'rinardi. Tuzatildi.
- Test `leadtest` (326). **Telegramda HALI SINALMAGAN.**
- **Jonli: 6fe2258** (qadamlar analitikasi; `/api/ma/lead/offers` himoyalangan — 401). Telegramda HALI SINALMAGAN.

## Umumiy story — "lavozimlar devori" (2026-12-02)

- Anas: manba post uchun rasm umumiy bo'lsin — vakansiyalar har xil ish beruvchilardan, oylik har xil, yozmaylik; kreativroq.
- Story oynasida (vakansiyalar.html) "Mijoz" ro'yxatida birinchi va standart: **"Hamma ish beruvchilar"** (`byCl['*']`).
  Bu rejimda uslub/rang/maosh/nom/filial/lavozim qo'shish yashiriladi; `thStory.fromAll` — lavozimlar (nomning asosiy
  qismi, bir xillari birlashadi, soni bazadan), ish beruvchilar va vakansiyalar soni.
- Yangi uslub `umumiy` (th-story.js): to'q ko'k fon, "Toshkentda / *ish bor*", raqamlar qatori, lavozimlar katta harfda
  navbatma-navbat to'liq/konturli (birinchisi oltin), o'ngda har lavozimga nechta vakansiya, "+ yana N ta lavozim",
  klassik CTA. Videoda qatorlar o'ngdan kiradi. `.preview/story-umumiy.jpg`.
- **Qayta (shu kuni, Anas):** sonlar (ish beruvchi/vakansiya) yozilmasin — jalb qiluvchi bo'lsin; lavozimlar xohlagancha;
  bitta umumiy oylik "...dan ...gacha"; **1:1 Telegram post**. `umumiy` endi 1080×1080 (`d.square`, render/renderVideo
  canvas balandligi): "Ish izlayapsizmi? / *Bizda bor*", oltin maosh qatori (`payRange`: oylikka keltirilgan eng kichik
  va eng katta, kunlik × 26, dollar hisobga olinmaydi — "3,9 dan 13 mln gacha" / "от 3,9 до 13 млн"), lavozimlar —
  yorliqlar oqimi, sig'guncha kichrayadi (cheklov yo'q), birinchi 3 tasi oq. Oynada "Lavozimlar" (har qatorda bittasi,
  bazadan to'ldiriladi) va "Oylik maosh" maydonlari. `.preview/post-umumiy-1x1.jpg`.

## Vakansiyaning aniq joyi xaritada (2026-12-02)

- Anas: "Karta bo'lishi kerak — nomzod bosib, kattaligini ko'rsin, aniq manzil". Ogohlantirildi: aniq nuqta nomzodni
  to'g'ridan-to'g'ri ish beruvchiga olib boradi (kimlik qoidasi — routes/candidate.js); Anas "Aniq nuqta" ni tanladi.
  Ish beruvchi NOMI baribir kontaktgacha yashirin.
- `Vacancy.geo {lat,lng,address}`; `vacancy.cleanGeo` (O'zbekiston chegarasi, aks holda bo'sh), `geoOf`; `full` va
  `forCandidate` beradi.
- `public/js/th-map.js`: Leaflet 1.9.4 (cdnjs, kerak bo'lganda yuklanadi) + OSM qatlami; `picker` (panel: bosish,
  pinni surish), `view`, `parse` (koordinata yoki Yandex/Google/2GIS havolasi), `search` (Nominatim), `links`.
- Panel vakansiya formasi: "Aniq manzil — xaritada" (ko'cha/uy, qidirish, koordinata/havola, xarita).
- Kabinet (profil.html): vakansiya sahifasida "Manzil" — kichik xarita -> to'liq ekran (barmoq bilan kattalashadi),
  "Yandex/Google xaritada". Telegram "Orqaga" avval xaritani yopadi.
- Bot: vakansiya kartasida (kanal havolasi, tayyor profil) "📍 Xaritada ko'rish" -> `vl:<id>` -> `tg.sendVenue`.
- Test `geo.test.js` (329). `.preview/geo-1..3`. **Telegramda HALI SINALMAGAN.**
- **Jonli: c3e4ca6.** @horeca_ishlari 111–120 (Anas tanlovi) dan maoshi RAQAM bilan berilgan 5 ish beruvchi panel API
  orqali joylandi (mijoz izohi "Tashqi manba (tg): <post>" — isManaged taniydi; vakansiya listed, geo bilan):
  Bukhara Plov (Ofitsiant), MALICA (Ofitsiant), Ravza milliy taomlari (Ofitsiant), Jumanji (Ofitsiant, Xostess),
  CHOY_POY (Ofitsiant). Koordinatalar 2GIS kartochkalaridan (Ravza — o'rtacha ishonch). Vazifalar postlarda yo'q —
  lavozimning standart vazifalari; Jumanji ofitsiantida talab yo'q — "Talablar suhbatda aytiladi".
- **Joylanmadi (maosh raqami yo'q, to'qima raqam yozilmaydi):** МЯТА/GAO GAO, Maris, CAMILO'S, Chavandoz, AILE —
  ish beruvchiga qo'ng'iroq qilib maoshni bilish kerak. CAMILO'S nuqtasi taxminiy (2GIS/OSM'da yo'q).

## AI saralash: har ariza o'z vakansiyasi bo'yicha 1–10, qaror va nomzodga bitta javob (2026-12-02)
Anas: "har bitta nomzodga javob berish kerak, to'g'ri kelmaganiga sabab bilan; rad / zaxira bosilsa botdan xabar;
keyin avtomatlashtirish — tushgan arizalarni AI kriteriya bo'yicha saralasin (tajriba, talabami — grafik to'g'ri
keladimi; uzoqlik kirmaydi), 7 balldan o'tganlar mijozning saralangan ro'yxatiga. Bitta xato pul turadi."
- **Vakansiyalar tozalandi (jonli, Anas buyrug'i):** restoran bo'lmagan 18 ta (call-markazlar, o'quv markazlar, mehmonxona,
  xostel, market, bog'cha, Ustores, Bauhause) `listed:false` — nomzodga ko'rinmaydi, xabar ketmagan. Ularda 292 ochiq ariza,
  88 kishi (42 tasida 4 tadan — bot o'zi yuborgan). PATCH bilan yopish har arizaga alohida xabar yuborardi — shuning uchun
  `POST /api/vacancies/close-many {ids, apply}`: holat to'g'ridan-to'g'ri, xabar `closedSweep` bilan odam bo'yicha bitta.
  Qoldi: Tarnov (call operator ham), restoranlar/kafelar, Domino's; SHOSH HOTELS oshpaz — Anas hal qiladi.
- **`services/aiScreen.js`**: faktlar serverda (`matchScore.jobsOf`, anketadagi "Talabamisiz?", "Qaysi kunlari...", smena,
  rus tili, bot javoblari); bitta nomzodning hamma ochiq arizalari BITTA AI chaqiruvida, har biri o'z vakansiyasi bo'yicha.
  Mezon faqat 3 ta: shu lavozimdagi tajriba, grafik, tekshiriladigan talablar. Yo'l, maosh, yosh — yo'q.
  Qaror BALLdan (7+ fit, 5–6 reserve, 1–4 reject). `settle` — AI xulosasi faktga zid bo'lsa "review": vakansiya tajriba
  so'ramaydi-yu "tajriba" sababi; grafik sababi, lekin talaba emas va smena farqi yo'q; talab indeksi noto'g'ri; tajriba
  ham grafik ham noma'lum; tajriba talab va nomzod "tajribam yo'q" — 7+ bo'lsa ham mijozga ketmaydi. `needsExp`:
  "tajriba shart emas / o'rgatamiz" talab EMAS. `Application.ai` (ball, mezonlar, xulosa, guard, final — HR qarori).
- **Bajarish `act`**: fit — `recommendedAt` (potensial mijoz botni ochgan bo'lsa vakansiya bo'yicha bitta xabar), reserve —
  `reserveAt`, reject — `rejectWhy` = sabab kodi. Nomzodga BITTA xabar (`appLife.decisionsText`, `sc.*` uz/ru): tavsiya /
  zaxira / o'tmadi + sabab shablondan (AI matni nomzodga bormaydi). Ish beruvchi nomi faqat `showName` bo'lsa. Rad etuvchi
  — agentlik ("restoran rad etdi" deyilmaydi). Takror bajarilmaydi (`ai.actedAt`).
- **Taymer** `AIS` (2 daqiqa): ariza tushgach 15 daqiqa kutadi, 4 nomzod/tick, 3 urinish; yashirilgan vakansiyalar o'tkaziladi.
  `Restaurant.aiScreenAuto` — standart O'CHIQ; yoqilsa faqat yoqilgandan keyin baholanganlar o'zi bajariladi, HR
  qo'ng'iroq qilgani (`contactedAt`) hech qachon avtomatik emas.
- **Panel `/saralash.html`** (menyu "AI saralash"): Mos / Zaxira / Rad / HR hal qiladi / Baholanmoqda, vakansiya bo'yicha
  sanoq, har qatorda ball, uch mezon izohi, xulosa, "Nega HR", qaror tanlash; "Ko'rib chiqish va bajarish" — har nomzodga
  boradigan matn AYNAN ko'rinadi, keyin tasdiq. `/api/screen` (GET, act, decide, rescore, run, auto).
- Testlar `aiscreen.test.js` (7), jami 337. Lokal ko'rinish (soxta ma'lumot) bosildi. **Jonli emas** — deploy kutmoqda.
  Haqiqiy AI sifati jonli bazada birinchi baholangan to'plamda tekshirilishi kerak (avtomatik rejim undan keyin).
- **Qayta (2026-12-02 kechqurun, Anas):** (1) "Mos" nomzodga xabar YO'Q — faqat mijozning ro'yxatiga tushadi, qarorni mijoz
  qiladi; javob faqat rad va zaxiraga (`act`: `told`). (2) Baholashni Gemini emas, Claude Code (Anasning Max tarifi) qiladi:
  `Restaurant.aiScreenLocal`, `/api/screen/facts` (AI ko'radigan aynan shu JSON), `/score` (settle bilan), `/mode`. Max
  obunasini serverga API qilib bo'lmaydi (Anthropic shartlari) — shuning uchun lokal. (3) Gemini jonli xatolari: 14 yoshliga
  9 ball, "Tajribasiz"ga "6 oy tajriba", kunduzgi talabani 13 soatlik smenaga "mos", 5 yillik ofitsiantni rus tili bir daraja
  past deb rad -> `settle` qo'shimcha tekshiruvlari: 18 yoshga to'lmagan (`ageOf`, AI'ga berilmaydi), faktda yo'q tajriba,
  kunduzgi talaba + grafik tasdiqlanmagan, til talabdan past lekin biladi -> HR. Gemini'ning 24 bahosi HR'ga o'tkazildi.
  Birinchi 12 nomzod (29 ariza) Claude tomonidan baholandi. (4) Panel qayta qurildi: chapda ro'yxat (rasm, ball), o'ngda
  nomzod — rasm, baho va qaror tugmalari, nomzodga boradigan javob (server `act apply:false`), ish tajribasi, anketa
  javoblari, boshqa arizalari; har panel o'zi aylanadi (ilgari `.th-page` overflow:hidden — scroll yo'q edi).
- **Hamma navbat baholandi (2026-12-03, Claude Code, lokal):** 875 ariza — mos 188 (105 kishi), zaxira 87, rad 500
  (tajriba 259, grafik 193, til 48), HR 100 (til bir daraja past 47, 18 yoshga to'lmagan 37, kunduzgi talaba 9, ...).
  Gemini'ning 24 bahosi qayta baholandi (`facts?redo=1`). Tuzatish: Suyunboyev Elbek profilida haqiqatan "ranner 6 oy"
  bor — Gemini to'qimagan (anketaning eski "Tajribasiz" qatori chalg'itgan). GUNAYDIN ofitsiantiga 0 mos — asosiy sabab
  "rus tili erkin" talabi. Nomzodlarga hali hech narsa yuborilmagan.

## Vakansiya TOP statusi (2026-12-03, Anas: "Telegram Premium kabi — status bo'yicha vakansiyalar tepada")
- `Vacancy.topUntil/topAt/topFree`; `vacancy.isTop`, `vacancy.topIds(list)` — faol TOP birinchi, lekin bir lavozimda ko'pi
  bilan `TOP_PER_ROLE`=3 (hamma TOP bo'lsa qadrsizlanadi), ko'p bo'lsa kun bo'yicha navbatma-navbat. Qoida YAGONA: kabinet
  (`/api/cand/vacancies` — `top`, saralash TOP > asosiy mijoz > mos > ...) va bot (`firstTouch.openJobs`, `jobBlocks`
  — "<b>TOP</b> ·") shu funksiyadan.
- Kabinet kartasi: bosiq oltinrang chegara va "TOP" belgisi (reklama ekani ochiq). Panel `/vakansiyalar.html`: "TOP 7 kun"
  (bepul/pullik so'raladi), "TOP'dan olish", ustunda "TOP · 10-dek gacha (bepul)". `POST /api/vacancies/:id/top`.
- Qurilmagan (taklif): TOP vakansiyaga mos nomzodlarga shaxsiy xabar (haftasiga 1), kanalda birinchi qator, 48 soatda 3 nomzod
  kafolati, ish beruvchiga raqamli hisobot; narx — Anas qarori.

## Story'lar: vakansiya story'lari (nomzod kabineti) — 1-qism (2026-12-03)
Anas: "Instagram'dagidek story — nomzod tomonga ham, mijoz tomonga ham; professional, yuzaki emas; avval o'rgan".
- **Tadqiqot (2026-12-03):** Instagram/Telegram boshqaruvi (o'ng — keyingi, chap — oldingi, ushlab turish — pauza, yon surish
  — keyingi guruh, pastga — yopish, ko'rilmagan halqa rangli); LinkedIn profil videosi 2023-06-26 yopilgan, CareerBuilder
  2008 — "kam ishtirok"; hh.ru video-rezyume 1 daqiqa, aniq savollar; video ichidagi yuz/stigma qarorga ta'sir qiladi (AI yuzga
  baho bermaydi); Telegram iOS WebView avtoijroni e'tiborsiz qoldirishi mumkin — muted+playsinline+poster, qurilmada sinash.
- **`public/js/th-stories.js`** — yagona ko'rsatgich (kabinet va keyin Mini App): halqalar qatori (ko'rilmagan — rangli, TOP —
  oltin, ko'rilgan — kulrang), butun ekran, progress bo'laklari, karta 6 s / video haqiqiy uzunligi (60 s gacha), bitta asosiy
  harakat pastda. Telegram BackButton story'ni yopadi.
- **Kabinet "Ish o'rinlari"** tepasida halqalar: TOP birinchi, ko'rilmagani oldinda, ariza berilganlari yo'q, 15 tagacha.
  Har vakansiya 2 slayd: (1) joy, lavozim, maosh, vaqt, "Sizga mos" sababi; (2) vazifalar, talablar, afzalliklar.
  Tugmalar: "Batafsil" va "Ariza berish" (oddiy ariza oynasi — "bir bosishda" deb va'da qilinmaydi). Ko'rilgani localStorage.
- Lokal ko'rinishda (`.preview/profil-stories.html`) bosildi. **Telegramda HALI SINALMAGAN.**

## Story'lar 2–3-qism: nomzod videotanishuvi va mijoz Mini App'ida nomzod story'lari (2026-12-03)
- **Bot:** `/video` yoki kabinetdagi "Video yozish" (`POST /api/cand/video/start`) — 3 savol (ism va tajriba; qachon ishlay
  oladi; nega shu ish), dumaloq video 60 s gacha, telefonni aytmaslik, kim ko'rishi va o'chirish yo'li. `services/videoIntro`:
  `video_note`/`video` -> `Candidate.videoIntro` (status pending), agentlik chatiga xabar, nomzodga "Qayta yozish / O'chirish".
  Mijoz va admin chati bu yo'lga tushmaydi (admin videosi — tugmali e'lon). Video IXTIYORIY, filtr emas.
- **Panel `/video.html`** (menyu "Videotanishuvlar"): Tekshirish / Tasdiqlangan / Rad etilgan; video, yosh, telefon, arizalar
  soni; "Tasdiqlashdan oldin tekshiring: yuz va ovoz aniq · kontakt aytilmagan · 3 savolga javob". 18 yoshdan kichik —
  tasdiqlab bo'lmaydi (server ham rad etadi). Rad sababi shablon bilan nomzodga (`vi2.w.*`).
- **Oqim** `routes/media.js` `GET /api/media/cv/:id?t=` — `utils/mediaToken` (faqat shu nomzod, 3 soat), Telegram getFile
  (keshda 50 daq), Range sarlavhasi bilan uzatiladi (iOS). Atlas'ga fayl yozilmaydi.
- **Mini App:** `appsView` arizaga `video` (faqat status ok, imzolangan havola) qo'shadi; "Yangi" bo'limi tepasida halqalar
  (`drawCandStories`), video ovozsiz boshlanadi, ustida faktlar (tajriba, yosh, tuman, moslik) — ovozsiz ham qaror; "Keyingisi"
  va "Nomzodni ochish" (kontakt va suhbat nomzod kartasida). BackButton story'ni yopadi.
- **Kabinet:** profil sahifasida "Videotanishuv" kartasi (holat: yo'q / tekshirilmoqda / tasdiqlangan / rad + sabab).
- Testlar `video.test.js` (4). Lokal ko'rinish: video slayd (`.preview/story-test.html`, ffmpeg namunasi). **Telegramda HALI
  SINALMAGAN** — ayniqsa iPhone'da Telegram ichida video avtoijrosi (ochiq Telegram xatosi bor; o'ynamasa "bosing" chiqadi).
- **Tuzatish va kreativ qayta ishlash (2026-12-03, Anas: "krujok ishlamayapti, tugma qaytib qolyapti; kreativroq; ishga
  tezroq kirishini ayting"):** (1) admin/mijoz ham bo'lgan odamning dumaloq videosi tugmali e'longa tushib "tugma qo'yib
  bo'lmaydi" deyardi — 30 daqiqa ichida `/video` so'ragan bo'lsa har doim videotanishuv (`videoIntro.askedRecently`);
  kabinetdagi "Video yozish" endi Mini App'ni yopadi (yo'riqnoma chatda), bot havolasini Mini App ichida ochmaydi.
  (2) Rost va'da: videosi bor arizachi Mini App "Yangi" ro'yxatida birinchi (`byScore`) — matn: "ro'yxatda birinchi turadi
  va story bo'lib ko'rsatiladi" (foiz/to'qima raqam yo'q). Anketa tugagach rahmat xabarida "🎥 Videotanishuv yozish —
  birinchi turing" tugmasi. (3) Vakansiya story'si — 4 slaydli hikoya: ilgak (katta maosh), ish kuni (smena vaqt chizig'i,
  kunlar, joy, qulayliklar), siz uchun (nega mos, vazifalar, talablar), ishonch (faqat bazadan: ariza bergan soni,
  TalentHub tekshirgan, ishchilar tasdiqlagan) — ma'lumot yo'q slayd chiqmaydi; matn qatorlari ketma-ket chiqadi.

## Vakansiya manbalari qisqartirildi, "maosh kelishiladi" qabul qilinadi (2026-12-03)
Anas: "kanalda aniq yozilgan bo'lsin: nomi, talablari, ish vaqti, grafigi, maoshi yoki kelishiladi; aniqlarini ko'proq qoldirish".
- O'lchov (438 tashqi e'lon, matndan 5 belgi): to'liq — manavakansiya_uz 69%, joblinkuz 36%, ishtopuz 35%, cloz restoranlar 33%,
  tozaish 10%, rabota_uz 12%, jobsgo 10%; restoran ishlari — cloz restoranlar 62%, boshqalar 0–32%.
- Qoldi: cloz.uz restoranlar bo'limi, @manavakansiya_uz (faqat `TG_ROLES`: ofitsiant, xostess, oshpaz, barmen, kassir),
  @horeca_ishlari (qo'lda). Chiqdi: tozaish (standart `collect` manbasidan), boshqa 5 TG kanal, cloz call-markaz/ma'muriy/HR.
- `Vacancy.salaryNego` — raqamsiz "kelishiladi" e'londa aniq yozilgan bo'lsa (AI qoralama `salaryNego`); `vac.missing` uni
  maosh bor deb hisoblaydi, `salaryText` — "Maosh kelishiladi" / "Зарплата по договорённости".

## Yangi ishlar xabari — kreativroq matn (2026-12-03)

- Anas: "xabarni kreativroq qil, nomzod qaytib kirsin; bot orqali 5-6 kishini oldim — shuni ayt".
- `jobPost.digest`: nomzod ismi (birinchi so'z, `firstName`; ism yo'q/g'alati bo'lsa ismsiz `jp.dgH0`), "Sizga eng moslari"
  (matchScore bo'yicha 3 ta), `jp.dgSoon` ("o'rin to'lishi bilan vakansiya yopiladi"), `hired` berilsa `jp.dgHired`
  ("bot orqali allaqachon N kishi ishga joylashdi"). `POST /api/agency/job-digest {hired}`.
- Son BAZADAN emas, agentlik beradi: bazada ishga olish 0 ta qayd qilingan (Tarnov bot nomzodlarini o'zi oladi,
  shortlist `hired` belgilanmagan). Son berilmasa qator chiqmaydi — taxmin yozilmaydi (7-qoida).
- Yangilandi (shu kuni, Anas: "aniq son shart emas, kreativ so'z"): son olib tashlandi, `jp.dgHired` doim —
  "🤝 Shu bot orqali ish topganlar allaqachon ishlayapti. Navbatdagisi — siz." (`hired` parametri yo'q).

## Kun bo'yi grafik — talabalar qatori (2026-12-03)

- Anas: grafik aniq va kun bo'yi bo'lsa (masalan 10:00–23:00) kunduzgi ham, kechki ta'lim talabasi ham ishlay olmaydi —
  talablarga yozilsin; sirtqi va masofaviy mustasno.
- `vacancy.studyClash(v)`: grafikdagi HAR bir vaqt oralig'i 13:00 gacha boshlanib, 19:00 dan keyin (yoki yarim tundan
  o'tib) tugasa. Variant bo'lsa ("10–23 yoki 17–23") — mos variant bor, qo'shilmaydi. Vaqt yozilmagan — qo'shilmaydi.
- `vacancy.reqsFor(v, lang)` — talablar + `vac.study` (agar ro'yxatda "talaba/студент" bo'lmasa). Bazaga yozilmaydi,
  ko'rsatishda qo'shiladi: `forCandidate` (kabinet, story, kanal posti, bot), AI saralash `vacFacts`, rad sababi
  (`appLife.reqOf`, `screen` — `reqIdx` shu ro'yxat bo'yicha). Test: `test/studyclash.test.js`.

## Kabinet: Tarnov ustunligi olib tashlandi, "Yangi" vakansiyalar (2026-12-03)

- Anas: "tepadagi Tarnov vakansiyalarini olib tashla, hammasi bir xil tursin; avval lavozimlar, keyin vakansiyalar;
  yangilari alohida dizayn bilan «Yangi» deb tursin".
- `vacancy.forCandidate` -> `isNew` (oxirgi 7 kunda YARATILGAN; `confirmedAt` yangilanishi hisob emas, `NEW_DAYS`).
- `GET /api/cand/vacancies` tartibi: TOP -> yangi -> mos -> ko'p so'ralgan -> yangiroq (asosiy mijoz `primary` endi tartibda yo'q).
- profil.html: bosh sahifada avval lavozim kartalari ("N yangi" belgisi), keyin "Sizga mos" (yo'q bo'lsa — "Yangi ish
  o'rinlari"); ro'yxatda "Yangi ish o'rinlari" / "Boshqa ish o'rinlari" sarlavhalari; karta `.jc2.nw` (ko'k chegara, yengil
  fon) + `.nwb` "Yangi" belgisi. "Yangi ishlar" xabaridagi havola (`#r=`) shu tartibda ochiladi — yangilari tepada.
- Bot (`firstTouch.openJobs/jobBlocks`) tartibi o'zgartirilmadi.

## Suhbatlar: nomzod <-> agentlik yozishmasi panelda (2026-12-03)

- Anas: "nomzodlar botga/chatga yozgan, men panelda ko'rmaganman". Tekshiruv: 7 kunda 20 nomzod yozgan, 19 tasi javobsiz —
  yozishma (BotMessage) faqat nomzodlar bazasidagi alohida chat oynasida edi, Suhbatlar sahifasi va yon menyu sanog'ida yo'q edi.
- `routes/chats.js`: `kind:'nb'` suhbatlar — `tgLastMsgAt` bor nomzodlar, oxirgi xabar BotMessage'dan; id `nb:<candidateId>`
  (yo'l regex `NB_RX` — brauzer `nb%3A` qilib kodlaydi). O'qish `tgUnread` ni 0 qiladi; javob `botRelay.sendToCandidate`
  (bot chatiga va kabinetdagi "TalentHub" chatiga). Ro'yxatda javob kutayotganlar tepada.
- `suhbatlar.html`: "Nomzod ↔ Agentlik" filtri, "Rezyume" tugmasi (th-resume), yetmagan xabar sababi, bloklagan belgisi.
- Yon menyu "Suhbatlar" sanog'i (`/api/agency/today` `unreadChats`) + nomzodlarning `tgUnread` yig'indisi. Test: `test/chats-nb.test.js`.
- Bot o'zi javob bergan yozishmalar (agent, oxirgi 6 gap, 7 kunda o'chadi) bu yerda YO'Q — to'liq jurnal alohida ish.

## Mini App (mijoz): yon tomonga surilish, suzish, qo'ng'iroq, "Keyingi qadam" (2026-12-03)

- Anas (iPhone videosi): ekran yon tomonga surilib yuradi; tepadagi lavozim tablari pastga suzadi; "Qo'ng'iroq" ishlamaydi;
  suhbatga chaqirish uchun aylanani bosish kerakligi tushunilmaydi.
- Yon surilish sababi: `.vt3` (lavozim tablari) `margin:0 -16px`, `.wrap` esa 12px — qator ekrandan 4px chiqib turardi.
  Endi -12px; `.seg3` ham. Kafolat: `body{overflow-x:clip}` (scroll konteyner yaratmaydi — sticky buzilmaydi).
- Suzish: `html,body{overscroll-behavior-y:none}` + `TG.disableVerticalSwipes()` butun ilovada (`SWIPES_OFF`, Bot API 7.7+);
  pastki panel uni endi qayta yoqmaydi. Oyna "X" bilan yopiladi.
- Qo'ng'iroq: Telegram iOS WebView `tel:` ni ochmaydi. Barcha `a[href^="tel:"]` bosilishi ushlanadi -> `callSheet`:
  (1) Telefon orqali — `TG.openLink(/call.html?n=)`, tashqi brauzer `tel:` ga o'tadi; (2) Telegram orqali — `t.me/+raqam`;
  (3) nusxalash. `public/call.html` — kichik sahifa (raqam tekshiriladi, katta tugma zaxira).
- `stepsHtml`: yo'l (Kontakt -> Suhbat -> Ishga olindi) endi faqat holat, bosilmaydi. Harakat — "Keyingi qadam" kartasida:
  "Suhbatga chaqirish" (Telegramdagi nomzod: "qulay vaqtlarni belgilaysiz — nomzod botda tanlaydi"), suhbat oldinda — vaqt +
  "Vaqtni o'zgartirish" + "Ishga oldim" (ikkinchi darajali), suhbatdan keyin — "Ishga oldim" asosiy. "Mos kelmadi" pastda.
- Nomzodni butunlay o'chirish: `services/candidatePurge` + `POST /api/recruitment/:id/purge {apply}` — arizalar, yozishma,
  chat, anketa javoblari, suhbatlar, hodisalar, tanlovdagi yozuvlar; pul jurnali (CreditLedger) qoladi. Marjona T. so'rovi.

## Mini App: suhbatga chaqirish — asosiy urg'u, "Kontakt ochildi" matnlari, Jarayonda kartalari (2026-12-03, kechqurun)

- Anas: kontakt ochilgandan keyin keyingi oyna kech chiqadi; asosiy urg'u — Suhbatga chaqirish (TalentHub nomzod bilan
  gaplashib kelishadi) yoki Mos kelmadi, qo'ng'iroq — zaxira; chat ham bor; "Kontakt ochildi" xabarini ikkala tomon
  tushunmaydi; Jarayondagi kartalar juda kichik.
- `openFromApp` -> `openedSheet`: "Kontakt ochildi" oynasi DARHOL (ma'lumot kutilmaydi), asosiy — Suhbatga chaqirish,
  pastda Mos kelmadi / Yozish / Qo'ng'iroq; ostida nomzod sahifasi (`showCand` — `showResume` oynani yopardi).
- Nomzod sahifasi pastki paneli (kontakt ochilgan, suhbat yo'q): [qo'ng'iroq][yozish] kichik + "Suhbatga chaqirish" katta;
  kartadagi takror tugma olib tashlandi (`stepsHtml(it, {inCx})`).
- `ivDoneSheet` — taklif yuborilgach alert o'rniga: kim / vaqt(lar) / manzil va "keyin nima bo'ladi" 3 qadam
  (Telegramdagi nomzod: bot taklif yuboradi, javob bo'lmasa jamoa qo'ng'iroq qiladi; Telegramsiz: jamoa qo'ng'iroq qiladi).
  Jamoaga Telegram xabar: pick rejimida ham (`interviews.offer` -> `adminSay`), Telegramsiz — telefon raqami bilan.
- "Jarayonda" — `wkCard`: katta rasm, rangli holat, kartada "Suhbatga chaqirish" + yozish + qo'ng'iroq. `cd.callNow`
  "qo'ng'iroq qiling" -> "suhbatga chaqiring".
- Kontakt ochilganda: mijozga `nc.opened2/nc.next` + "📅 Suhbatga chaqirish" tugmasi (`miniapp.html?open=cand&c=`);
  nomzodga `ncK.*` (o'z tilida: "«Restoran» arizangizni ko'rib chiqdi, tanishmoqchi; keyingi qadam — suhbat").
  Chatdagi tizim xabari bazada bitta (dalil), ko'rsatishda `chat.sysText(text, side, lang)` — mijoz/nomzodga o'zicha.
- Qarordan keyin keyingi rezyume (shu kuni, Anas: "Rad etish / Suhbatga chaqirish bosilganda bir zum Nomzodlar ro'yxati
  ko'rinadi — bittada o'tsin"): `showCand` ichidagi `refresh` endi `#cx` ni yopmaydi — keyingi rezyume eski `CD_ORDER`
  dan darhol shu joyda chiziladi, `loadCands()` fonda. Sinov: sahifa bir marta ham yopilmadi, `left` 0 da qoldi.
- "Suhbatlar" bo'limi va "chaqirildi" belgisi (shu kuni, Anas: taklifdan keyingi xabar juda uzun; qayta bosilsa yana
  o'sha oqim; tugma o'rnida ptichka "Suhbatga chaqirildi"; chaqirilganlar uchun alohida bo'lim, katta kartalar, sana):
  `ivDoneSheet` qisqa (sarlavha + 1 jumla + kim/qachon). `markInvited` — taklif yuborilishi bilan element joyida
  "chaqirilgan" (ro'yxat yangilanguncha ham tugma qaytmaydi). `stepsHtml`: faol taklif / oldindagi suhbat — `.nx-inv`
  "✓ Suhbatga chaqirildi · vaqt · Taklif: sana", faqat "Vaqtni o'zgartirish". `slSeg` -> 'iv' (stage interview yoki faol
  taklif), `CD_SEGS` ga "Suhbatlar"; `ivCard` — suhbat vaqti katta + holat belgisi, taklif sanasi (`view.offeredAt`),
  manzil; harakat: Keldi/Kelmadi -> Ishga oldim -> Vaqtni o'zgartirish + yozish/qo'ng'iroq. `ivm.offered` "Vaqt kelishilmoqda".

## Mini App "Bugun": kun tartibi — suhbatlar tepada (2026-12-03)

- Anas: "Bugun sahifasidagi suhbatlar bo'limi juda yuzaki — glavniyroq qo'yish kerak, har kirganda eslatib tursin".
- `renderToday` tartibi: (1) natijasi belgilanmagan suhbatlar — sariq karta, Keldi/Kelmadi shu yerda (`ivRow3`);
  (2) `nextIvHtml` — "Navbatdagi suhbat": katta vaqt, jonli hisob (`cdTxt`, 30 s da `tdTick`), nomzod, holat, manzil,
  Qo'ng'iroq/Yozish; 1 soatdan kam qolsa `.soon` (sariq); (3) `weekHtml` — 7 kunlik tasma (soni bilan) + tanlangan kun
  jadvali (`TD_DAY`), "Vaqti kelishilmoqda: n"; suhbat yo'q va kontakt ochilganlar bor — `td-nudge`. Keyin yangi
  arizalar, qo'ng'iroq, ishga olinganlar, balans. Bugun suhbat yoki natija kutilsa — "Bugun" tabida nuqta (`.tb.dot3`).

## Suhbat vaqtlari: davomiylik qadami (2026-12-03)

- Anas: "suhbatga chaqirilgan soatlar o'chirilyapti — boshqa odamni o'sha soatga chaqira olmayman, ommaviy suhbat, soat
  qolmadi". Sabab: vaqt faqat butun soat (09:00…20:00, kuniga 12 ta), bir soatga bitta nomzod. "Bir soatga 8 tagacha"
  varianti rad etildi (chalkash). Qaror: soatni suhbat davomiyligiga bo'lish.
- `Client.ivPrefs.dur` (15/20/30, standart 20; `interviews.DURS`, `cleanPrefs`, `prefsOf`). Bandlik oynasi = davomiylik
  (avval ±30 daq): mijoz tanlagan vaqtlar (`offer` pick), nomzod botda tanlaganda (`taken`). `makeSlots` — har soatdan
  soatning birinchi bo'sh vaqti (11:00 band -> 11:20). `POST /api/ma/interview-prefs {dur}` — davomiylikni saqlash.
- Mini App `ivPicker`: har soat — qator, ichida 3 (20 daq) / 4 (15) / 2 (30) vaqt; tepada "15 / 20 / 30 daq" tanlovi;
  band vaqt o'chiq va ostida kimniki. Telegramsiz nomzod oynasi ham band vaqtlarni ko'radi. Test: `test/ivdur.test.js`.

## Mini App: sababli rad etish va boshqa vakansiyaga o'tkazish (2026-12-03)

- Anas: "rad etishda sabablar — tajribasi yetarli emas, talablarga mos emas, grafikka to'g'ri kelmaydi (talaba)...;
  nomzodga muloyimlik bilan — shu sababga ko'ra Tarnov sizga rad javobini berdi"; "ofitsiantlikka yozgan, call-operatorlikka
  mos — boshqa vakansiyaga o'tkazish bo'lsin".
- Rad: `rejSheet` — 6 sabab (`RJ_KEYS`: exp, req, sched, salary, filled, other), tanlanganda nomzod oladigan xabarning o'zi
  ko'rinadi; sababsiz yuborilmaydi. Server `POST /api/ma/applications/:id/reject {reason}` -> `appLife.notifyClientReject`
  (`rj.msg` + `rj.w.*`, nomzod tilida; ish beruvchi nomi faqat `showName`). Sababsiz (eski ilova) — avvalgi umumiy xabar.
  Agentlik taklifi ("Kerak emas") va agentlik boshqaradigan mijoz — eskicha.
- O'tkazish: `mvSheet` (nomzod sahifasi pastida "Boshqa vakansiyaga o'tkazish") -> `POST /api/ma/applications/:id/move
  {vacancyId}`: faqat shu mijozning ochiq vakansiyasi, qaror qilinmagan ariza, nomzod u yerga yozmagan bo'lsa;
  `movedFrom/movedAt`, AI bahosi tozalanadi; nomzodga `mv.msg` ("mosroq deb topdi — arizangiz o'tkazildi").
  `/api/ma/me` -> `showName` (Mini App'dagi xabar ko'rinishi uchun). Test: `test/clientdecide.test.js`.

## Filiallar lokatsiyasi — suhbatga chaqirilganga xarita pini (2026-12-03)

- Anas: "suhbatga chaqirganimda lokatsiyam borsin". Avval: taklifda faqat manzil matni va Yandex qidiruv havolasi
  (matn bo'yicha — noto'g'ri joy chiqishi mumkin); Tarnov vakansiyalarining birortasida koordinata yo'q edi.
- `Client.places` [{id, name, address, lat, lng}] (12 tagacha). Mini App -> Hisob -> "Filiallar manzili": nom + nuqta —
  "Hozir shu yerdaman" (`getGeo`: Telegram LocationManager 8.0+, bo'lmasa navigator.geolocation) yoki Google/Yandex
  havolasi (`utils/mapLink.parse/resolve`: @lat,lng, q=, ll=/pt=/whatshere — Yandex lng,lat; qisqa havolalar
  yo'naltirish orqali; faqat O'zbekiston chegarasi, taxminiy almashtirish yo'q). API: GET/POST /api/ma/places, DELETE /:id.
- Taklif oynasi: "Qaysi filialda?" — filial tugmalari (oxirgisi eslab qolinadi) yoki "Boshqa manzil" (eskicha matn).
  `interviews.offer({place})` -> `Interview.placeName/geo`; `pin()` — `tg.sendVenue` taklifdan keyin (fixed va pick),
  24 soat va 2 soat eslatmalaridan keyin. Pin bor bo'lsa matndagi qidiruv havolasi chiqmaydi. Test: `test/ivplace.test.js`.

## Suhbat takliflari hisoboti (2026-12-04)

- Anas: "suhbatga chaqirganlarimdan faqat 2 tasi tasdiqladi — qolgani ko'rmaganmi?". Telegram botga "o'qildi" bermaydi;
  agentlik panelida oddiy mijoz (Tarnov) suhbatlari umuman ko'rinmasdi (faqat agentlik boshqaradigan mijozlar — `/ext/leads`).
- `GET /api/agency/interviews?days=14` (faqat o'qiydi): har taklif — mijoz, nomzod, telefon, holat (offered = vaqtlar
  yuborildi, tanlamagan; scheduled = aniq vaqt, tasdiqlamagan; confirmed), eslatma ketganmi, botni bloklaganmi, oxirgi
  faollik (`Event` + BotMessage 'in') va `activeAfterOffer` — taklifdan keyin botda biror narsa qilganmi.

## Taklif "ko'rdi" belgisi, javobsizlarga qo'ng'iroq, Mini App'da hamma arizalar, "Rad etilganlar" (2026-12-04)

- Anas: "faqat 2 tasi tasdiqladi — ko'rmaganmi?"; "Tarnovga ariza topshirganlarning hammasi ko'rinyaptimi?"; "rad
  etilganlar ro'yxati mijoz akkauntida bo'lsin".
- O'lchov: Tarnovda 280+ ariza, Mini App `GET /api/ma/applications` `.limit(200)` — 80 tasi (68 tasi hal qilinmagan)
  ko'rinmasdi; qaytarib olganlar atigi 2 ta. Endi hal qilinmaganlar hammasi (2000 gacha) + hal qilinganlar oxirgi 400.
- Taklif: birinchi xabar qisqa `ivx.kTeaser` + [📅 Taklifni ko'rish] (`iv:v:`) — bosilganda `seenAt`, to'liq taklif
  (`fullView`: vaqtlar / aniq vaqt ✅❌ / tasdiqlangan + Yo'ldaman) va xarita pini. Xabar chat tepasiga qadaladi
  (`pinChatMessage`). Yetmasa (`deliverFail`) — jamoaga darhol. `agencySchedule` (HR telefonda kelishgan) — `direct`,
  to'liq xabar darhol.
- `tick` 0-qadam: 3 soatda javob yo'q (`ESC_AFTER`) — `escalatedAt`, jamoaga "ko'rgan / ochmagan" bilan va telefon;
  `callQueue.build` — `ivAsk` qatori navbat boshida (shundan keyin qo'ng'iroq qilinmaguncha); /arizalar.html belgisi.
- Mini App "Suhbatlar" kartasi holati: Ochmagan / Ko'rdi, javob yo'q / Xabar yetmadi / Qo'ng'iroq qilamiz.
- "Arxiv" -> "Rad etilganlar"; qatorda sabab (`rj.l.*`) va sana (`appsView.rejReason/rejectedAt`).

## Suhbatga kelmagan nomzod — profil yo'qolmaydi, qayta chaqirish (2026-12-04)

- Anas: "suhbatga kelmagan nomzodlarning rezyumesi, ism-familiyasi yo'qolib qolyapti — faqat kod; bittasi chatda
  'qachon borsam bo'ladi' deb yozdi, kimligini bilolmayapman. Ular boshqa kuni kelishi mumkin".
- Sabab: kelmadi -> `refundNoShow` -> tanlov elementi `refunded` (reason `no_show`) -> `contactView.isOpen` false ->
  Mini App'da anonim, chat va rezyume yopiq, "Arxiv"da.
- Endi: `isOpen` — `refunded` + `no_show` ochiq qoladi (boshqa qaytarish sabablari — avvalgidek yopiladi). Kredit
  qaytadi (va'da o'zgarmaydi). `interviews.offer`/`markItem` — bunday nomzodni qayta chaqirish mumkin (holat yana
  `interview`). `shortlist.refund` — bir element uchun kredit BIR MARTA qaytadi (yana kelmasa — qaytmaydi).
- Mini App: `noShow` -> "Jarayonda", qator "Suhbatga kelmadi — kontakt balansga qaytdi. Qayta chaqirish mumkin",
  tugma "Qayta suhbatga chaqirish". Bazadagi eski kelmaganlar ham avtomatik qayta ko'rinadi.

## Mini App "Qayta ishlash" bo'limi (2026-12-04)

- Anas: "suhbat belgilangandan keyin kelmagan yoki ko'rmagan nomzodlar uchun alohida bo'lim — qayta chaqirish, yozish;
  'kelmadi' bosilsa kredit qaytadi, lekin nomzod shu bo'limga tushsin". (Suhbat varaqasi — keyinga qoldirildi.)
- `rwWhy(it)`: conflict ("bordim" ziddiyati), declined, expired (24 soatda tanlamadi), noshow (kredit qaytgan), faol
  taklif + `deliverFail` / `escalatedAt` (3 soatda javobsiz: ko'rgan/ochmagan). `slSeg` -> 'rw' (not_fit va ishga
  olinganlardan keyin). Bo'limlar: Yangi · Jarayonda · Suhbatlar · Qayta ishlash · Ishga olindi · Rad etilganlar.
- `rwCard`: sabab (sariq), suhbat/taklif sanasi, "Kontakt — balansga qaytdi"; [Qayta chaqirish] (ivSheet), yozish,
  qo'ng'iroq, "Mos kelmadi" (`nfSheet` — NOT_FIT sabablari).
- Server: `shortlist.setClientState` — `refunded`+`no_show` elementdan ham (qayta chaqirish / mos kelmadi / ishga
  olish), Mini App `canAct` ham. Kredit qaytgani o'zgarmaydi.
- Shu kuni: Telegram TarnovHR akkaunti "SINOV Chaykhana Navruz", "Sinov 2" mijozlaridan va hh nomzodi
  (Хайитова Самира) yozuvidan uzildi — Anas nomzod sahifalarini yangi odam sifatida ko'rib chiqadi.

## 2026-12-04 (kech) — Anas auditi: bot xabari, avtomatik ariza, holat menyusi, kabinet, hikoya, ✓✓, saqlash

Anas TarnovHR akkauntida nomzod sahifalarini bosib chiqdi va ro'yxat berdi. Qilinganlar:

- **Lavozim tanlagandan keyingi bot xabari** (`firstTouch.candidateRole`): ishlar ro'yxati OLIB TASHLANDI ("uzun matnni hech kim
  o'qimaydi"). 3 qator: `ft.cWait` ("{n} ta ish sizni kutyapti", son bazadan), `ft.cWhy` ("bir marta to'ldiring — keyin bir
  bosishda ariza"), `ft.cCost`. Ovoz tugmasi birinchi. `jobBlocks`/`employerNames` o'chirildi (ishlatilmay qoldi).
- **Avtomatik ariza o'chirildi** (`survey.finalize`): botda ko'rsatilgan 5 ta ishga anketa tugagach ariza KETMAYDI. O'lchov:
  7 kunda 1483 ariza va 1037 vakansiya ko'rish — ko'p ariza nomzod ishni ochmasdan ketgan. Anketa tugagach kabinet "Ish
  o'rinlari"ga o'tadi (`next='jobs'`). Bitta vakansiya havolasidan kelgan — o'zi tanlagan, o'sha ariza qoladi.
- **Ish muddati** (anketa va kabinet): 23 ta raqam o'rniga bir bosishda tayyor muddatlar (3 oy … 10 yildan ko'p, ANIQ qiymat —
  2026-11-30 "oraliq emas" qarori saqlanadi) + "Boshqa muddat — yil va oy" (eski ekran). Ro'yxatda yo'q eski qiymat — darhol yil/oy.
- **Bot: suhbat vaqti** (`interviews.slotsView`): "Sh 11:00" o'rniga avval KUN ("Ertaga · Shanba, 5-dekabr"), keyin soatlar
  ("11:00"); har ekranda "‹ Orqaga" (`iv:b`), kun — `iv:d`. "Boshqa vaqt", o'tib ketgan/band vaqt — yangi vaqtlar SHU xabarda
  (ilgari "Yangi vaqtlarni yubordik" + ikkinchi xabar). "Bora olmayman" ekranida ham Orqaga.
- **Mijoz Mini App — holat menyusi** (`stSheet`, karta sarlavhasida "Holat ▾", nomzod sahifasida "Holatni o'zgartirish"):
  Kontakt ochildi → Suhbatga chaqirildi → Suhbatga keldi → Ishga olindi; istalgan bosqich, oraliqni o'tkazib ham; tanlash +
  "Saqlash" (bitta tasdiq). "Suhbatga keldi" — `POST /api/ma/shortlists/:id/items/:cid/came` → `interviews.markCame`: vaqt
  tanlanmagan, javobsiz, "kelmadi" deb belgilangan suhbat ham `done` bo'ladi (Ashurova Samira holati). Kredit "kelmadi" uchun
  qaytgan bo'lsa qayta yechilmaydi — agentlikka ogohlantirish.
- **Mini App vakansiya filtri**: ikkinchi suriladigan tablar qatori o'rniga bitta "Vakansiya: Hammasi 7 ▾" tugmasi → oyna
  (to'liq nom, son, ✓). Klass `.vfx` (`.vf3` band — boshqa joyda select).
- **Kabinet "Arizalarim"**: sarlavhada filiallar ro'yxati yo'q (faqat ish beruvchi · maosh). Yopiq karta — bitta rangli holat
  qatori; bosilsa ochiladi (bosqichlar, tugmalar, tarix, "HR'ga yozish", "Ish haqida ›"). Javob kutayotganlar doim ochiq va
  "Javobingiz kerak" guruhida tepada. Til poygasi tuzatildi: `#apps` tab `/me` (nomzod tili) dan KEYIN ochiladi — ilgari
  "Отклик · Собеседование · Написать HR" o'zbekcha matn bilan aralash chiqardi.
- **Kabinet "Ish o'rinlari"**: katta to'q birinchi karta olib tashlandi — hamma karta bir o'lchamda; TOP — oltin yulduz ikonka,
  "★ TOP" belgisi, oltin ramka va yengil fon.
- **Hikoya statistikasi**: `Event.via='story'` (kabinet hikoyasidan ko'rish, `track` QUIET filtri via bo'yicha alohida);
  `track.vacancies` — `story`, `storyApply` (hikoyada ko'rib, shu ishga ariza berganlar). Panel Analitika: umumiy qator va har
  vakansiyada "hikoya" belgisi. 2026-12-04 gacha ajratilmagan — eski ma'lumot yo'q.
- **Chat ✓ / ✓✓** (Mini App va kabinet, `drawMsgs` ikkalasida bir xil): `ChatThread.read{Client,Candidate,Agency}At`
  (`markRead` yozadi), `chat.readerAt` — cc: mijoz↔nomzod, ca: mijoz↔agentlik. Kun ajratgichi Bugun/Kecha/sana, xabar ostida
  soat. Cheklov: Telegram botga "o'qildi" demaydi — ✓✓ faqat qabul qiluvchi suhbatni ILOVADA ochganda.
- **Saqlash ♡**: `Candidate.savedVac` (100 tagacha), `POST /api/cand/vacancies/:id/save`, ro'yxatda `saved`; vakansiya
  sahifasi sarlavhasida ♡ (ulashish tugmasi yonida — u avvaldan bor edi), "Ish o'rinlari" tepasida "Saqlanganlar · N".

Rad etilgan/kutilayotgan: mijoz "voronka" sarlavhasi (4 plitka + "E'tibor kerak" qatori) — Anas tushuntirish so'radi, QURILMAGAN.
Suhbat varaqasi (baholash) — hali tegilmagan. Testlar: firsttouch, anketaflow, interviews (markCame, kun→soat), analytics
(hikoya), chattext (readerAt) — 370/370.

## 2026-12-05 (davomi) — qaytarish va "eski skelet, yangi teri"

Anas: "dizayn zo'r, ishlatish noqulay". `c776038` qaytarildi (`889574b`, jonli). Keyin faqat KO'RINISH qayta qo'shildi:
- Mijoz Nomzodlar: iOS segment boshqaruvi, e'tibor kapsulasi, Rad etilganlar havolasi qoladi; **Yangi — avvalgi rezyume
  ro'yxati** (bittadan karta olib tashlandi: rasm panel ostida qolardi, kartada darhol rad/ochish — qaror edi). Rezyume
  kartasida rasm kattaroq (64px). Ishda / Suhbat — guruhlangan ro'yxat, qo'ng'iroq tugmasi DOIM ko'rinadi, surish — qo'shimcha.
- Nomzod kabineti: tablar va Ish o'rinlari tartibi avvalgidek (lavozim kartalari -> ro'yxat -> vakansiya sahifasi); ish
  kartasi ikonkasi — lavozim rangidagi plitka. Arizalarim — iOS uslubi (kapsula, jonli karta, ro'yxat), lekin qator bosilsa
  vakansiya ochiladi (ichma-ich karta yo'q), "Javob berish" — qatorning o'zida, qaytarib olish — ⋯.
- Qoida (memory): iOS — faqat teri; oqim va tugmalar joyi Anas so'ramasa o'zgarmaydi; deploydan oldin skrinshot.

## 2026-12-06 — Arizalar: yashirin arizalar, sana tartibi, saralash, panel menyusi

- **Muammo (Anas: "hamma arizachilar ko'rinmayapti, Mongo'dami?")**: Mongo emas — `GET /api/vacancies/applications/inbox`
  `.limit(1000)`. Bazada 1597 ariza; anketadan keyin avto-yuborish (har odam 4–13 ish) tufayli 1000 ta = faqat 6 kun
  (30-noy dan). ~600 ariza sahifada yo'q edi. Tuzatish: hammasi yuklanadi (xotira himoyasi 5000, oshsa `truncated`).
  **6a01c2f — JONLI tekshirildi**: inbox 1597 ta, eng eskisi 18-okt, 405 kishi (avval 235).
- Ro'yxat standart tartibi — **Eng yangi ariza** (shoshilinchlar: suhbat javobi yo'q / "gaplasha olaman" — tepada),
  "Ariza sanasi" ustuni; "Qo'ng'iroq navbati" tartibi tanlovda qoldi (6a01c2f, jonli).
- **61dd5e8 (lokal, Anas ko'rishi kerak)**: menyu 13 -> 6 (Bugun, Arizalar, Nomzodlar, Mijozlar, Vakansiyalar, Suhbatlar)
  + "Yana" (`<details>`, ichidagi shoshilinch sanoq yonida). Arizalar: saralash qatori (vakansiya, ovozli javob, video,
  tasdiqlangan telefon, moslik 70+, arizasiz anketa — VA bilan; qo'ng'iroq rejimi ham shu ro'yxat bo'yicha), kun
  guruhlari (Bugun / Kecha / "2-dekabr, chorshanba"), iOS ko'rinishi (pult — iOS to'q material). Inbox va callQueue
  nomzodiga `voiceIntro.dur`, `videoIntro.status`, ariza `voice`.
- Atlas: 349/512 MB (26-noy da 268) — ~2 haftada to'lishi mumkin; rezyume fayl/rasmni ko'chirish navbatda.
- **"Toshkent shishasi" (lokal, Anas: "yo'nalishni o'zgartir, lol qoldir, qulaylik yo'qolmasin")**: hamma panel sahifasida
  Registon koshinlari ranglaridagi (kobalt, firuza, za'faron) yumshoq nur fon, suzuvchi shisha yon menyu (radius 28).
  Arizalar: suzuvchi shisha asboblar paneli, tepada bugungi ish — 3 HALQA (gaplashildi / yuborildi / navbat),
  avatar atrofida moslik halqasi (80+ firuza, 60–79 kobalt), qo'ng'iroq rejimida katta halqa + "91% mos",
  pult — suzuvchi to'q shisha, kun sarlavhalari yopishqoq. Mantiq va tugmalar joyi o'zgarmagan.
- **"Oxirgi arizalar ko'rinmayapti" (Anas, 2026-12-06)**: bazada yo'qolgan ariza YO'Q (oxirgisi 01:38, hodisalar ham shunday) —
  "Eng yangi" tartibida shoshilinchlar (suhbat javobi yo'q, eski 30-noy..4-dek) tepani egallab, eng yangi ariza pastda qolgan.
  Endi toza sana; shoshilinch belgisi qatorda. **fd805ed**.
- **Har restoran talablari (fd805ed)**: inbox `vacancies` xaritasi (minAge/maxAge, languages, minExp, shift, schedule, requirements,
  maosh). Arizalar: vakansiya tanlansa — talablar kartasi + har talab ustuni ✓/✗ (nomzodda nima), "N/M"; qo'ng'iroq rejimida har
  ish ostida talablar. Yosh/til — faqat agentlik ichki tekshiruvi (matchScore'ga kirmaydi). Jonli: 45 ochiq vakansiyadan yosh 2, til 2,
  tajriba 18, smena 10 tasida — ma'lumot kam; taklif: vakansiya ochishda 4 savol majburiy (Anas qarori kerak).
- **4 asosiy talab majburiy (Anas: "Ha, majburiy qil", 2026-12-06)**: panel vakansiya formasida Yosh (dan–gacha yoki "Farqi yo'q" —
  `Vacancy.ageAny`), Tajriba (Shart emas = 0 / 1 / 2 / 3 / 5 yil), Til (O'zbek / Rus / Ingliz — "faqat o'zbek" = O'zbek),
  Smena ("Farqi yo'q" = ikkalasi). Bo'sh qolsa saqlanmaydi: forma qizil bilan ko'rsatadi, server `vac.missingReq` (POST va
  nomli PATCH). `vac.missing` (tashqi import, autoReady) — O'ZGARMAGAN, import bunga bog'lanmaydi. `full().reqMissing` —
  Vakansiyalar ro'yxatida "so'ralmagan: ..." belgisi va tepada "N ta ochiq vakansiyada asosiy talablar so'ralmagan".
  Eslatma: Story "+ Yangi lavozim" (POST faqat nom+maosh) `vac.missing` tufayli 2026-12-03 dan beri 400 qaytarishi mumkin — tekshirilmagan.
- **Qo'ng'iroq rejimi: Nomzod kartasi + Ishlar solishtiruvi (2026-12-06, Anas: "HR'ga yosh, ta'lim, tuman, tajriba to'liq, til kerak;
  3-4 ta ariza pastda, ish vaqti va talablar yo'q")**: "Suhbatda aniqlang" o'rniga "Nomzod" — yosh, jinsi, tuman, ta'lim, tillar,
  kutgan maosh, smena, ishga chiqishi, yo'l, kutmoqda (bo'sh — "So'rang") va ish tajribasi — HAMMA ish joylari (lavozim, joy, muddat).
  "Ishlar" — jadval: har ish ustun (sarlavhani bosish — belgilash, "Ish beruvchiga yuborish" o'sha), qatorlar maosh, ish vaqti,
  smena, joy, talablar ✓/✗, moslik, ariza. Inbox nomzodiga `education gender workNone startWhen workHistory`.
- **Panel shrifti va shaffoflik (2026-12-06, Anas: "iOS shriftlari eng yaxshisi; cho'tkiroq, professionalroq")**: panel `data-os` qo'ymasdi —
  Windows'da Segoe UI (sarlavha sun'iy qalin). Endi th-shell: Apple — SF Pro (tizim), boshqalar — Inter (/fonts, o'zimizda; th.css
  `html[data-os=droid]`). Tipografika: matn 15/-0.011em, sarlavha 750 / -0.022em, jadval raqamlari tabular, katta harfli ustun
  nomlari o'rniga oddiy kulrang 13px. Shaffoflik: kartalar, modal oynalar (blur 40), fon pardasi, oddiy tugmalar; asosiy tugma —
  "prominent glass". Arizalar ro'yxati sarlavhasi yopishqoq shisha. Vakansiyalar: maosh bir qatorda, tugmalar o'raladi.
- **Shisha ko'rinadigan (2-qadam, Anas: "shaffoflik qani, ko'rmayapman")**: shisha faqat orqasida rang/kontent bo'lsa seziladi —
  fon nuri kuchaytirildi, kartalar/yon menyu shaffofroq + yorug' qirra. Arizalar (kompyuterda): yuqori panel `position:absolute`
  kontent USTIDA, ro'yxat (padding-top 104) va nomzod sahifasi uning ostidan xira o'tadi; jadval sarlavhasi va kun sarlavhalari
  yopishqoq shisha. TUZOQ: jadvalning o'zida backdrop-filter bo'lsa, ichidagi yopishqoq sarlavha qatorlarni xiralashtirmaydi
  (backdrop ildizi) — jadvaldan olingan; sticky `top` ichki chekinishdan hisoblanadi (top:-24px = panel ostida 80px).
  TEZLIK (o'lchandi, 456 qator): yopishqoq sarlavha/kun katakchalarida blur — 37 kadr/s, faqat yuqori panelda — 56. Blur faqat
  bitta katta elementda (yuqori panel); jadval sarlavhalari deyarli to'liq rangli.
- **Yuborish tugmasi va vakansiya bo'yicha tanlash (2026-12-06, Anas: "mos keldi — mijozga qanday o'tkazaman? knopka yo'q";
  "jadval pastga uzun"; "vakansiya ichida arizalar")**: qo'ng'iroq rejimida ish belgilansa jadval ostida "N ta tanlandi —
  Ish beruvchiga yuborish" (pultdagi blok ham "Gaplashdik"ni kutmasdan chiqadi). Solishtirish ustunlari 212px, yonga suriladi,
  chap ustun qotgan, eng mos ish birinchi. Vakansiya ko'rinishida (Saralash -> vakansiya yoki `?v=<id>`; Vakansiyalar ->
  "Arizalar" endi shuni ochadi) har qatorda belgilash, "Hamma talabga moslar", "Ish beruvchiga yuborish · N" — tasdiq so'raydi,
  `/applications/bulk` 20 tadan, nomzodga bot xabari (appLife). Qaror qilingan ariza belgilanmaydi.
- **Vakansiyalar qatori (2026-12-06, Anas: "7 tugma tik turib qator ekranni to'ldiryapti")**: 2 asosiy — "Arizalar · N" (Arizalar
  vakansiya ko'rinishini ochadi) va "Tahrirlash"; Anketa havolasi, Kanalga joylash, Tasdiqlash, Tekshirildi, TOP — "⋯" menyusida
  (shisha oyna, tashqarini bosganda yopiladi). Eski "Arizalar" oynasi (faqat ism/telefon bilan Rad etish) endi ochilmaydi.
- **Nomzodlar (2026-12-06, Anas: "ma'lumoti yo'q odamni qanday rad etaman? nima bu logika?")**: TOPILMA — bazaning bosqichlari
  (Candidate.status: Yangi/Tel. suhbat/Suhbat/Zaxira/Rad etildi) arizalar (Application) bilan BOG'LANMAGAN: bu yerda "Rad etildi"
  nomzodga xabar bermaydi, arizalari ochiq qoladi; Arizalarda yuborilgan odam bu yerda "Yangi" turadi. Hozircha: kartada arizalari
  va holati (`/api/recruitment` -> `apps`, `work` — attachApps), ish joylari, ta'lim; asosiy tugma "Arizalarda ochish"
  (`arizalar.html?c=`); bosqich tugmalari "Bosqich ⋯" menyusida, nomlari haqiqiy ma'nosida ("Suhbatga chaqirildi", "Bazada mos emas");
  chap blok "Baza bosqichi". Ochiq savol (Anas qarori): baza bosqichini arizalardan avtomatik hisoblash yoki olib tashlash.
- **Baza bosqichi arizalardan avtomatik (Anas: "Ha, avtomatik qil", 2026-12-06)**: `attachApps` har nomzodga `stage` — arizalari
  (appLife.stepsFor + tanlov elementi) dan eng ilg'ori: Ariza berdi -> Gaplashildi -> Ish beruvchiga yuborildi -> Suhbat ->
  Ishga olindi; hammasi yopilgan bo'lsa "Arizalari yopilgan". Qo'lda bosqich FAQAT arizasiz nomzodda ("Ariza bermaganlar":
  Arizasiz, Zaxira, Bazada mos emas; eski phone/interview/trial -> Gaplashildi/Suhbat). Ariza bergan nomzodni qo'lda ko'chirib
  bo'lmaydi (move filtrlaydi, kartada menyu yo'q, tepadagi tugmalar yashirin). Candidate.status bazada o'zgartirilmagan.

## 2026-12-06 — Anketa tajribasi: lavozim va ish joyi ro'yxatdan; Mini App nomzod sahifasi

- **Lavozim (Anas: "yozganda pastida ishlar ro'yxati chiqsin, filtrlansin — xato yozishyapti")**: `th-i18n` `WORK_POS` (asosiy 9 +
  ~29 ta: Ranner, Salatchi, Idish yuvuvchi, Qo'riqchi, HR yordamchisi...), har biriga boshqacha yozilishi va keng tarqalgan xatolar;
  `posSearch` (boshlanishi/so'z/ichida/Levenshtein) va `canonPos`. Anketa lavozim qadami: maydon + tagida ro'yxat (bosish — tanlash),
  "«...» deb qoldirish" qatori; "Davom etish" bu qadamda yashirin. Server `survey.cleanWork`: "Boshqa" matni ro'yxatdagi nomga
  to'g'ri kelsa — o'sha (kalit yoki to'g'ri nom). Jonli bazada (406 nomzod) ~85% lavozim to'g'ri edi, xatolar "Boshqa" matnida.
- **Ish joyi**: `GET /api/anketa/:rid/places?q=` — agentlik nomzodlari kamida 2 marta yozgan joylar + mijozlar (umumiy so'zlar,
  nomdagi muddat tashlanadi, 1 soat kesh); anketa joy qadamida tagida takliflar. 338 xil yozuv bor edi.
- **Tozalash**: `POST /api/agency/positions-fix` — apply:false ro'yxat (Xostes→Xostess, Afisant→Ofitsiant, Posuda maykaga→Idish
  yuvuvchi...), apply:true faqat Anas tasdig'i bilan. Ro'yxatda yo'q kasblar va ko'p lavozimli yozuvlar ("Kassir, sotuvchi") tegilmaydi.
- **Mijoz Mini App nomzod sahifasi**: pastki panel — "Kontaktni ochish" (ilgari "Ochish · 1 ta nomzod"), "Rad etish", bitta izoh
  "Balansdan 1 kontakt · suhbatga kelmasa qaytariladi"; "Boshqa vakansiyaga o'tkazish" — sahifa ichida qator; maosh `salNice`
  ("9000000-12000000" -> "9–12 mln so'm"; yopishgan raqamlar — yozilganicha). Rad/ochish oynalari mantiqi o'zgarmagan.
- **positions-fix QO'LLANDI (Anas: "Ha, to'g'rila", 2026-12-06)**: 04a6288 jonli, apply:false — 91 nomzod (O'qituvchi->Sotuvchi xatosi
  birinchi harf qoidasi bilan olib tashlangan), apply:true — 91 yozildi, qayta tekshiruvda 0 qoldi.
- **Mijozlar sahifasi (2026-12-06, Anas: "Mijozlar bo'limini ko'rib chiq")**: jonli bazada 85 yozuv — 1 haqiqiy mijoz (Tarnov), 4 sinov,
  qolgani e'lonlardan qo'shilgan potensial ish beruvchilar; ko'pida o'nlab nomzod javob kutyapti (SHOSH ART 124, TETTO 79, GUNAYDIN 74),
  hech kim yuborilmagan. Ro'yxatda hamma bir xil ustunlarda edi (kredit 0, "Kutilmoqda", "Ulanmagan" — qaror uchun foydasiz).
  Endi: `GET /api/clients` har mijozga `vacOpen/vacAll/appsWaiting/appsAll/appsSent` va `isTest`; sahifa — Mijozlar / Potensial
  (kutayotgan nomzod bo'yicha tartib, tepada "N ta nomzod javob kutyapti, eng ko'p: ...") / Sinov / Arxiv, har guruhda kerakli
  ustunlar; "Arizalar · N" -> `arizalar.html?cl=<id>` (yangi mijoz filtri, ✕ bilan olib tashlanadi); Tahrirlash/Havola/Kredit — "⋯".
- **Telegram sahifalarida th-i18n ?v=38** (miniapp, profil, anketa): lug'at bugun ko'p o'zgardi — Mini App eski "Ochish · 1 ta nomzod"
  ni ko'rsatmasin. Mini App fonda ochiq qolsa ham eski sahifa turadi — to'liq yopib qayta ochish kerak.
- **Mijozlar jonli (803e8fa)**: Mijozlar 1 · Potensial 26 · Sinov 4 · Arxiv 54; "Potensial ish beruvchilarda 650 ta nomzod javob kutyapti".
- **Mijoz Mini App — "Toshkent shishasi" (2026-12-06, Anas: "nomzod sahifasi hali eski; boshqa bo'limlar ham yangicha, qulaylik
  yo'qolmasin")**: kunduzgi rejimda koshin nuri fon (body va .vp), kartalar shaffof oq + yorug' qirra (ro'yxatda blur yo'q),
  sarlavha shisha. Nomzod sahifasi boshi — katta rasm o'rniga profil kartasi: rasm moslik halqasi ichida (`.cxp-ring`/`.cxp-img`;
  `.cx-av` band — rezyume oynasida), yonida lavozim va kontekst; "Qanchalik mos"dagi takror halqa olib tashlandi. Bo'lim
  sarlavhalari katta harf emas. Tugmalar va mantiq o'zgarmagan; tungi rejimga tegilmagan.
- **Shisha yaqqolroq (Anas: "glaze yaxshi bilinsin, fonni o'zgartirsa ham bo'ladi")**: fon dog'lari yorqinroq (alpha .34–.42) va kattaroq,
  kartalar ~55% shaffof, yaltiroq gradient va yorug' qirra; blur — profil, raqamlar, bo'limlar, sarlavha, pastki panel; Hisob/Bugun/
  Vakansiya/chat kartalari ham shaffof. Ro'yxat kartalarida blur yo'q (tezlik).

## Platforma yagona shisha uslubda — kabinet, Mini App, chat (2026-12-06)

Anas: "yarmi bunaqa bo'lmasin, platformaning hammasi bir xil bo'lsin" — nomzod kabineti (`profil.html`) va mijoz
Mini App (`miniapp.html`) barcha bo'limlari (Bugun, Nomzodlar, Vakansiya, Aloqa/chat, Hisob, sheet'lar) panel bilan
bir xil "Toshkent shishasi"da: koshin nuri fon (`--aurora`), shaffof kartalar (`--gcard` + `--gedge` qirra),
blur faqat sarlavha/pastki panel/chat ro'yxati/HR yordamchi kirishida (ro'yxat kartalarida yo'q — telefon sekinlashmasin).
Bo'lim yozuvlari katta harf emas (iOS). Faqat kunduzgi rejim (`:root:not([data-theme="dark"])`), mantiq va tugmalar joyi o'zgarmagan.
- **Mijoz "Bugun"**: "Qo'ng'iroq qiling" ro'yxati o'rniga **"Vakansiyalar bo'yicha"** — har ochiq vakansiyada yangi /
  jarayonda / suhbat soni (`vacProgressHtml`), bosilsa o'sha vakansiya nomzodlari ochiladi. Qo'ng'iroq tugmasi nomzod kartasida qoldi.
- **Kabinet profil kartasi**: eski bir tekis "Karta rangi" o'rniga mesh-gradient + yaltiroq qatlam, shisha avatar halqasi;
  rang nomlari: Anor, Lavanda, Shafaq, Oltin kuz.
- Tuzoq: Arizalarim'dagi suhbat belgilangan to'q jonli karta (`#appList .jb.ac:has(.as.iv)`) umumiy oq shisha qoidasiga
  tushib, oq matn ko'rinmay qolgandi — unga to'q shisha alohida qaytarildi. Chat qatorlari (`.ch-row`) o'z oq foni bilan
  ro'yxat shishasini yopardi — shaffof qilindi.
- Lug'at `?v=39` (miniapp, profil, anketa). Lokal skrinshotlarda tekshirildi; Telegramda HALI SINALMAGAN.

## Kabinet v2: ish kartalari, vakansiya sahifasi, Arizalarim; panel shishasi (2026-12-06)

Anas (jonli skrinshotlar): vakansiya sahifasida oq yozuv oq shisha ustida ko'rinmasdi (139f3a6 dagi umumiy `.vp-hero` shisha
qoidasi to'q "story" kartani oqartirgan — oq matnli to'q kartalarni umumiy shisha selektoriga qo'shmaslik kerak); Ish o'rinlarida qora
TOP kartalar oq kartalar bilan aralash ("2010 uslubi"); sarlavha aylantirganda kartalar ustiga tushardi; Arizalarim tushunarsiz.
- **Ish kartasi** (`JOB_CARD`, `.jc2.v2`): hamma karta yorug' shisha; TOP — oltin halqa + oltin plitka (qora emas); TOP/Yangi/Ariza
  berilgan belgilari sarlavha ustida bitta qatorda; "nega mos" va grafik — chiplar (jami 3 tadan oshmaydi); ikonka — rangli plitka.
- **Vakansiya sahifasi boshi** (`.vph-top`): plitka + nom + ish beruvchi, maosh alohida yashil panelda. Tungi rejimda eski to'q karta.
- **Arizalarim**: plitka, ish beruvchi kulrang (havola emas), bosqichlar — nuqtali qadamlar (`.apg2`: o'tgan ✓, hozirgi halqa).
- Sarlavha `.lt` zichroq shisha (.82). 
- **Panel** (593e86c): AI saralash, Videotanishuvlar, Suhbatlar, Nomzod tanlash — oq sarlavha/tab/ustunlar shishaga; `.th-section`
  va boshqa bo'lim nomlari katta harf emas; th-app.css `?v=3`.
Lokal (telefon o'lchami) va jonli panelda CSS qo'shib tekshirildi; Telegramda HALI SINALMAGAN.

## Mijoz Mini App, nomzod sahifasi: "Talaba" kataki, tuman nomi sig'adi (2026-12-06)

Anas: "Shayxon…" kesilib qolgan — raqamlar qatori shrifti 17px, 8 belgidan uzun yozuv 14.5px (`.cx-stats b.lg`).
"Talabami-yo'qmi muhim" — anketa javobi (`education`: "O'qiydi (Kunduzgi ta'lim)" / "O'qimaydi", eski yozuvlarda variant matni
"Yo'q, talaba emasman") bor edi, lekin "Bir qarashda" 4 katak bilan cheklangani uchun ko'rinmasdi. Endi 5 katak: Ishga chiqish,
Smena, **Talaba** (Kunduzgi / Kechki / Sirtqi / Talaba emas — mijoz tilida, `cx.stud.*`), Kutgan maosh, Tillar; toq oxirgisi to'liq
kenglikda. hh'dagi erkin ta'lim matni — "Ta'lim" nomi bilan o'zgarmasdan. Lug'at `?v=40`. Lokal skrinshotda tekshirildi.

## "Ishga oldim" xato bosilsa — bekor qilish (2026-12-06)

Anas botdagi "Suhbatga keldimi?" xabarida ismni adashtirib, boshqa qizni "Ishga oldim" deb belgiladi — 'hired' yakuniy edi,
qaytarib bo'lmasdi, nomzodga "🎉 Tabriklaymiz, qabul qilindingiz" paketi (onboard.sendPack) ketgan, 30 kunlik kuzatuv yozilgan.
- Mijoz Mini App, holat menyusi (ishga olingan nomzodda): **"Xato belgilangan — ishga olinmagan"** -> "Aslida nima bo'ldi?"
  (mijoz rad sabablari: kelmadi, tajriba, til, maosh, boshqa) -> `POST /api/ma/shortlists/:id/items/:cid/undo-hire`.
  Ishga olinganda ma'nosiz "Yangi holatni tanlang" tugmasi endi chiqmaydi.
- `shortlist.undoHire`: faqat 'hired' va 14 kun ichida (undan keyin — "Ketdi", kafolat); holat 'not_fit' + sabab; kanban
  'hired'dan qaytadi (kelmadi -> phone, boshqa -> interview), `jobStatus: active`. `placements.cancel`: Placement o'chadi
  (1/7/30-kun savollari, kafolat, ishonchlilik hisobiga kirmaydi); paket ketgan bo'lsa nomzodga bitta tuzatish xabari
  (`pl.undo`), ketmagan va sabab "kelmadi" emas — oddiy yumshoq rad. Agentlikka "↩️ ... bekor qilindi" xabari.
- Test: `test/placements.test.js` (2 ta). Panel tomonida (agentlik belgilagan 'hired') bekor qilish tugmasi YO'Q — kerak bo'lsa keyin.
- 2026-12-06 tuzatish: tugma ko'rinmasdi — nomzod sahifasida "Holatni o'zgartirish" ishga olinganlarda yashirilgan (`!hired`),
  "Ishga olinganlar" ro'yxat qatorida holat tugmasi yo'q. Endi nomzod sahifasida "Ishlayapti · N-kun" ostida to'g'ridan-to'g'ri
  "Xato belgilangan — ishga olinmagan" (`data-undo` -> `nfSheet(it, refresh, true)`).

## VIP mijoz: kontakt bepul, suhbatga kelganlar sanaladi (2026-12-06)

Anas: "Tarnov o'zimniki — VIP qil: har nomzod ochilganda kontakt yechmasin; suhbatga keldi bosilganda sanasin — 1 keldi 1,
2 keldi 2, maksimum 35". `Client.vip { on, cap (35), since }`, `services/vip.js`:
- VIP yoqilgan va **shu oy** (Toshkent, oy boshidan) "keldi" soni < cap — `shortlist.reveal` kredit yechmaydi (jurnalda `reveal`,
  delta 0, note "VIP"); Mini App'dagi "balans 0" tekshiruvi ham VIP'ni o'tkazadi. Cap'ga yetsa — oddiy kredit yo'li.
- "Suhbatga keldi" — bot tugmasi (`interviews.clientSays`) va Mini App holat menyusi (`markCame`) -> `vip.countCame`
  (`vip_came`, delta 0, bir nomzod-tanlovga bir marta). "Kelmadi" sanalmaydi; suhbatsiz "Ishga oldim" ham sanalmaydi.
- Tuzoq yopildi: "kelmadi" avtomatik kredit qaytarishi (`shortlist.refund`) endi faqat pul yechilgan (`delta < 0`) ochishda.
- Mini App: Bugun balans qatori "VIP · bu oy suhbatga keldi: 3 / 35", ochish tasdig'i va nomzod sahifasi izohi VIP matni.
  Panel: `PATCH /api/clients/:id { vip: { on, cap } }` (UI tugmasi hali yo'q). Lug'at `?v=42`. Test: `test/vip.test.js`.
- Oy tanlovi (Anas "maksimum 35" dedi, davr aytmadi) — oylik qilindi; kerak bo'lsa `vip.monthStart` o'rniga `since`.

## Suhbat taklifiga javobsizlik — sabab va tuzatish (2026-12-06)

Anas: "suhbatga ko'proq yo'qotyapmiz — boraman ham, bormayman ham demayapti". O'lchov (`GET /api/agency/interviews?days=30`,
bekor qilinganlarsiz 32 taklif, hammasi Tarnov, hammasi botda): javobsiz 18 (56%), shundan 14 tasi taklifdan keyin botni
umuman ochmagan. Javob ulushi kunlar bo'yicha: 12-03 55% -> 12-04 33% -> 12-06 27%.
Sabablar: (1) 12-04 dan birinchi xabar "teaser" — vaqt yo'q, faqat [Taklifni ko'rish] (qo'shimcha bosish, bildirishnomada
vaqt ko'rinmaydi); (2) "bir kun oldin" eslatmasi <25 soat oldin belgilanganda JIM o'tkazilardi (r24At qo'yilgani uchun
hisobotda "eslatma ketdi" ko'rinardi) — takliflar odatda 17–22 soat oldin, javobsizga keyingi xabar faqat 2 soat oldin;
(3) eskalatsiya 3 soatda — kechki taklifda tunga tushardi; (4) HR qo'ng'iroqda "boradi" desa yozib bo'lmasdi.
- Birinchi xabar darhol to'liq (`sendFull`): vaqt, manzil, ✅/❌ (pick — kun tugmalari). Eski [Ko'rish] tugmasi ishlaydi.
- Kun nomi to'liq: "Seshanba, 8-dekabr, 12:00" (`whenOf` — `ivx.wdFull`).
- `tick` 2b: aniq vaqtga javob yo'q — kunduzi, taklifdan 2 soat o'tib, suhbatga >3 soat qolganda BITTA eslatma
  (`ivx.kNudge`, `Interview.nudgeAt`).
- Eskalatsiya: suhbat 24 soatdan yaqin — 1.5 soatda (`ESC_SOON`), matn rost ("ochmagan" emas — "tugmani bosmagan"),
  suhbat vaqti bilan. Mini App holati `ivs.unseen` -> "Javob bermadi".
- HR: /arizalar.html qo'ng'iroq navbatida "Suhbat — nomzod nima dedi?" -> **Boradi** (tasdiq, mijozga xabar, nomzodga
  manzil + Yo'ldaman) / **Bormaydi** (yopiladi, mijozga xabar, kontakt qaytadi) — `POST /api/agency/interviews/:id/answer`,
  `interviews.agencyAnswer`, `Interview.agencyAnswer`.
- Bir kun oldin: tasdiqlagan nomzodga "Borasizmi?" emas — "Kutamiz!" + [Bora olmayman] (`ivx.kR24ok`).
- Keyingi o'lchov: 1 haftadan keyin shu endpoint bilan javob ulushini solishtirish (maqsad 27% -> 60%+).
- Qilinmagan: SMS (Eskiz shartnomasiz), xarita havolasi tugma bo'lishi.

## Suhbat xabarida xarita — geolokatsiya (2026-12-06)

Anas: "xaritani geopozitsiya ko'rinishida ber". Telegram xarita pini (`sendVenue`, `interviews.pin`) avvaldan bor — taklifda
filial (`Client.places`, lat/lng) tanlansa yuboriladi. O'lchov: Tarnov'da `places` bo'sh, 12 ochiq vakansiyada `geo` yo'q —
shuning uchun matnda uzun `yandex.uz/maps/?text=...` havola ketardi. Endi: nuqta bo'lsa — pin (o'zgarmagan); nuqta yo'q —
matnda havola yo'q, xabar tugmalari ostida **[🗺 Xaritada ochish]** (`mapRow`/`withMap`, `ivx.kMap`) — barcha suhbat xabarlarida.
Pin ishlashi uchun Tarnov filiallari Mini App'da kiritilishi kerak: Suhbatga chaqirish -> "+ Filial qo'shish" (GPS yoki
xarita havolasi). Test: `test/ivplace.test.js`.
- 2026-12-06: uchinchi variant **[💬 Ish beruvchiga yozish]** (Anas: "savoli bo'lsa yozadi") — barcha suhbat xabarlarida
  (`askRow` -> `withMap`); web_app `profil.html#chat=<clientId>` — kabinet Xabarlar va shu ish beruvchi chati darhol ochiladi
  (`OPEN_CHAT`, `loadChats`). Manzil: `APP_URL` yoki cron so'rovidan (`LAST_BASE`). Tuzoq: `ivx.kAsk` kaliti BAND edi
  ("{c} bilan suhbatga bordingizmi?") — yangi kalit `ivx.kWrite`.

## Rad xabari — xafa qilmaydi, mos ishlarni ko'rsatadi (2026-12-06)

Anas: "otkaz bosganlar xafa bo'lmasligi uchun — boshqa ishlarga ariza topshir, o'zingga mossiga; kreativ motivatsiya".
Oldin: "bu safar o'tmadi… boshqa ishlarni ham ko'ring" — umumiy, qaysi ish mosligi yo'q.
`appLife.rejectTail` — barcha rad xabarlari oxirida (`notify` closed/vacClosed, `notifyClientReject`, `notifyRejected`,
AI saralash `notifyDecisions` rad bo'lsa): (1) bitta qo'llab-quvvatlovchi gap `rj.mot1..3` (nomzod id bo'yicha bittasi;
to'qima raqam va va'da yo'q), (2) bazadan 3 tagacha MOS ish (`matchScore.forCandidate` — kabinet "Sizga mos" bilan yagona
qoida; ariza bergan ishlari va rad etilgani chiqmaydi), "Lavozim, joy — maosh" (`vacancy.salaryText`), (3) tugma
"💼 Sizga mos ishlar (N)". Ro'yxat bo'lsa asosiy xabardan umumiy "Profilingiz bazada qoladi…" paragrafi tushiriladi
(`headOnly`) — xabar qisqa. Mos ish yo'q — avvalgi matn va "Ish o'rinlari" (o'rin yopildi — "hozir N ta ochiq ish").
Test: `test/rejtail.test.js`. Lokal ko'rinish: `.preview/rejmsg/run.js`.

## Mijoz Mini App, Nomzodlar "Yangi": Eng yangilari / Eng moslari (2026-12-06)

Anas: "yangi ariza qoldirganlar o'rtaga tushib ketyapti; filtr — eng moslari va eng yangilari, tepada". Sabab: "Yangi"
moslik bali (`byScore`, video birinchi) + vakansiya guruhlari (`vacRank`) bo'yicha edi — yangi ariza past guruhda/o'rtada.
Panel /arizalar.html allaqachon sana bo'yicha edi. Endi "Yangi" tepasida segmentli almashtirgich (`.srt3`, `CD_SORT`,
localStorage `th_cd_sort`): **Eng yangilari** (standart) — sana bo'yicha, kun guruhlari "Bugun / Kecha / 4-dek" (`dayHead`);
**Eng moslari** — avvalgidek. Keyingi nomzodga o'tish (`CD_ORDER`) ham shu tartibda. Lug'at `?v=43`.

## Analitika: "Suhbat takliflari" (2026-12-07)

Anas: "suhbatga chaqirganlarimdan nechtasi xabarni ko'rgan va qanday javob bergan — platformada ko'rinmayapti".
`GET /api/agency/interviews` (2026-12-04) UI'siz edi. Endi /analitika.html Voronkadan keyin blok: Chaqirildi · Javob berdi (%)
· Boraman (shundan HR telefonda) · Bora olmayman · Javobsiz (%); natija qatori (keldi, kelmadi, ziddiyat, oldinda, natija
kutilmoqda, vaqt tanlamadi); filtr tugmalari; har taklif — chaqirilgan vaqt, nomzod (rezyume), vakansiya · mijoz, suhbat vaqti,
javob va natija belgisi. "Ko'rdi" — Telegram "o'qildi" bermaydi: rost yozuv "botda harakat bor / yo'q". Endpoint qo'shimcha
maydonlari: candidateId, vacancy, scheduledAt, declinedAt, seenAt, deliveredAt, deliverFail, agencyAnswer, clientSaid, nudgeAt, onWayAt.
Jonli ma'lumotda (30 kun): 38 taklif, 22 javob berdi (58%; 2026-12-06 o'lchovida 44% edi), 16 javobsiz.
- 2026-12-07: Mini App suhbat kartasidagi "Belgilangan / Назначено" (Interview yozuvi yo'q — bot taklifi ketmagan: nomzod botda emas
  yoki vaqt qo'lda kiritilgan; tasdiq/eslatma bormaydi) yashil edi — "hammasi joyida" ko'rinardi. Endi "Belgilangan · botsiz /
  Назначено · без бота", neytral rang. Lug'at `?v=44`.

## Nomzod botda javob yozsa — ish beruvchi chatiga (2026-12-07)

Anas: "menga yangi xabarlar kelgandi, lekin Связь'da ko'rinmayapti". O'lchov: Tarnov 'cc' suhbatlarining oxirgisi 12-06 20:09,
agentlik bot qutisida esa keyingi nomzod javoblari bor (masalan, 12-06 21:02 "hop tushunarli"). Sabab: mijoz Mini App'da
yozadi -> nomzodga bot push "💬 Yangi xabar …"; nomzod BOTNING o'zida javob yozadi -> matn AI yordamchiga
(`agent.handleCandidate` — nomzodga o'zi javob qaytaradi!) va agentlik qutisiga (`relay.receiveFromCandidate`) ketardi.
- `chat.routeCandidateReply`: so'nggi 72 soatda mijoz yozgan 'cc' suhbat bo'lsa — nomzodning bot matni (ovoz — matnga
  aylantirilgan) o'sha suhbatga `from: 'candidate'`, mijozga push; nomzodga `push.sentTo` "✓ «X»ga yuborildi". telegram.js —
  AI yordamchidan OLDIN.
- Push nomzodga: `push.fromC` "«X» sizga yozdi:" + matn + `push.replyHere`; tugma `profil.html#chat=<clientId>`.
- Yo'qolganlarni qaytarish: `POST /api/chats/relink-bot { days, apply:false }` — ro'yxat; `apply:true` — ko'chiradi
  (asl vaqti bilan, unreadClient oshadi). Anas tasdig'isiz apply:true yo'q.
- Test: `test/chatreply.test.js`.

## Tasdiqlamagan nomzod — erta ogohlantirish; suhbat xabarida telefon (2026-12-07)

Anas: "bugun 12:00 gacha chaqirganlardan hech kim kelmadi". 12:00 gacha 4 suhbat: biri Anasning sinovi, biri "bora olmayman"
(bekor qildi), biri "Boraman" deb kelmadi, biri (11:00) umuman tasdiqlamagan. 30 kun (15 natija): "Boraman" bosmaganlar 2 keldi /
6 kelmadi; bosganlar 4/3. Mijozga ogohlantirish 30 daqiqa oldin, telefonsiz edi — qo'ng'iroq/almashtirishga vaqt yo'q.
- `tick` 5-qadam: kunduzi, suhbatga ≤15 soat qolganda, taklifdan 2 soat o'tib, tasdiqlamagan bo'lsa — mijozga `ivx.cWarn2`
  (kim, qachon, telefon, "hozir qo'ng'iroq qiling, kelmasa boshqasini chaqirishga vaqt bor") va agentlikka. Bir marta (`warnAt`).
- Anas: "nomzodga suhbat yuborilganda raqam ham bo'lsin". `Client.ivPhone` ("Suhbat bo'yicha telefon") — suhbat xabarlarida
  `📞 Savol bo'lsa: …` (`placeLines`, `ivx.kPhone`); bo'sh — chiqmaydi (agentlik boshqaradigan mijozda raqam ko'rinmasin).
  Raqam BAZADA (PATCH /api/clients/:id { ivPhone }), ochiq repoda emas.
- 2026-12-07: "Qayta eslatish" (Anas: "tasdiqlanmaganlarga qayta xabar yoz") — `interviews.remindNow`,
  `POST /api/agency/interviews/:id/remind`; Analitika "Suhbat takliflari"da javobsiz, oldindagi suhbat qatorida tugma.
  Aniq vaqt — `ivx.kNudge` + manzil/telefon + ✅/❌; vaqt tanlanmagan — vaqtlar qayta. Yetmasa `deliverFail`.

## E'lon kanali avto-arizasi — Tarnov (2026-12-07)

Anas: "yangi e'londan kelganlar anketa to'ldirsa — Tarnov vakansiyasiga ariza o'zi ketsin: ofitsiant, xostess, call operator,
salatchi, HR; nomzod Arizalarim'ga emas, Ish o'rinlari'ga tushsin". 2026-12-04 dagi umumiy avto-ariza o'chirilgani o'zgarmaydi —
bu TOR qoida: `survey.AUTO_APPLY.trn` — faqat `trn` kanal kaliti (havola `…?start=a_<kod>_trn`), faqat Tarnov (mijoz nomi
bo'yicha), faqat nomzod tanlagan lavozimning vakansiyasi: ofitsiant -> "Ofitsiant*" (Ranner emas), xostess -> Xostess,
operator -> Call operator, oshpaz yoki matnda "salat" -> Salatchi, matnda HR/rekruter/kadr -> HR-rekruter. `finalize` -> `out.auto`;
`anketaDone`: next='jobs', rahmat xabari `ank.botAuto` ("Arizangiz Tarnov Restaurant'ga yuborildi: «…»"), tugma "Ishlarni ko'rish".
Test: `test/anketaflow.test.js` (2 ta).
- 2026-12-07: Tarnov "Servis menejeri" -> **"Zal menejeri"** (Anas: zal menejeri ochish; bir xil vazifali ikki vakansiya arizani
  bo'lardi — eski arizalar saqlanishi uchun aylantirildi): 9–15 mln so'm/oy, 12 soatlik smena, tajriba 3+ yil, o'zbek+rus,
  yosh farqi yo'q, 6 filial, 3 mahal ovqat/forma/o'qitish. `AUTO_APPLY.trn` ga "Menejer" -> Zal menejeri qo'shildi.

## Ro'yxatlar jonli yangilanadi (2026-12-07)

Anas: "mijoz akkauntimda yangi tushgan arizalar ko'rinmayapti, ancha vaqtdan keyin paydo bo'lyapti". Sabab: Mini App
"Nomzodlar"/"Bugun" ma'lumoti faqat bo'lim bosilganda yuklanardi (`liveTick` faqat chat va nishonni yangilardi);
nomzod kabinetidagi "Arizalarim" va panel `arizalar.html` ham xuddi shunday — sahifa qayta ochilmaguncha eski.
- Mini App: `peopleTick` — har 20 s va ilovaga qaytganda (`visibilitychange`) `loadPeople`; imzo (`id:state`) o'zgarsa
  qayta chiziladi. Ustida oyna ochiq (cx/sheet/sx/vx) yoki input fokusda bo'lsa — tegmaydi. Nishon har 16 s.
- Kabinet (profil.html): `appsTick` — har 24 s va qaytganda, "Arizalarim" ochiq va pastki oyna yopiq bo'lsa.
- Panel arizalar.html: ro'yxat rejimida har 60 s va qaytganda `load(true)` (jim — xato ro'yxatni o'chirmaydi);
  fokus rejimida va qidiruvga yozayotganda yangilanmaydi.

## "Telegramda xabar bor, Nomzodlarda yo'q" (2026-12-07)

Anas: yangi ariza haqida bot xabari keldi, Mini App "Nomzodlar"da yo'q. Baza tekshirildi: Tarnov'ga bugungi 2 ariza
(Zal menejeri 17:32, Ranner 17:44) mijozga ko'rinadigan holatda (isTest yo'q, clientId to'g'ri) — server qaytaradi.
Sabab Mini App'da: (1) bot "Ko'rish" tugmasi `?apps=<vakansiya>` bilan VAKANSIYA FILTRINI qo'yardi va u ochiq qolardi —
keyingi ariza boshqa vakansiyaga tushsa filtr ortida yashirinardi; (2) "Eng moslari" tartibida yangi ariza 400+ ochiq
ariza orasida ballga qarab ko'milardi; (3) ro'yxat jonli yangilanmasdi (275cc15 da tuzatildi).
- Bot xabari tugmasi: `?apps=<vakansiya>&a=<ariza>` — o'sha nomzodning o'zi ochiladi, ro'yxat filtrsiz. Ariza topilmasa
  (hal qilingan) — eski yo'l, vakansiya filtri. Boshqa `?apps=` havolalari (yig'ma xabarlar) o'zgarmadi.
- "Yangi tushgan" = 24 soat ichida, mijoz hali ochmagan (`isNew`). "Eng moslari"da — eng tepada o'z guruhi.
- Filtr boshqa vakansiyada bo'lsa — ustida "Boshqa vakansiyada yana N ta yangi ariza · Ko'rsatish" (bosilsa filtr olinadi).
Lokal `.preview/ma-fresh.html` da tekshirildi; Telegramda haqiqiy ariza bilan HALI SINALMAGAN.

## Tarnov e'lonidan kelganlar Tarnov'ga tushmasdi — `tg` kaliti (2026-12-07 kech)

Anas (5-marta): "yangi topshirgan nomzodlar bazada ham, Tarnov Mini App'da ham ko'rinmayapti". O'lchov: nomzodlar bazada
BOR (anketa tugagan), lekin Tarnov'ga arizasi yo'q. 30 kunlik kanal statistikasi: tg 421, vakuz 57, bot 23, sms 9, ref 8 —
`trn` bilan BIRORTA kirish yo'q. Sabab: Anas Tarnov e'loniga javob matnida va botdagi tugmali e'londa (`announce.js`)
`a_HMXT37_tg` havolasini beradi; avto-ariza faqat `trn` da ishlardi, 2026-12-04 dan beri esa anketa tugashi bilan ariza
o'zi ketmaydi — Tarnov e'lonidan kelgan nomzod hech qaysi Tarnov vakansiyasiga tushmasdi (bir qismi "Ish o'rinlari"dan
boshqa restoranlarga ariza berdi).
- `AUTO_APPLY.tg = AUTO_APPLY.trn` — faqat qoidadagi lavozimlar (ofitsiant, xostess, operator, menejer, salatchi, HR).
  Boshqa mijozga Telegram e'loni chiqsa — o'z kaliti bilan.
- Tiklash: `POST /api/agency/auto-apply/backfill {since, apply}` (`survey.autoBackfill`) — apply:false ro'yxat,
  apply:true arizalar JIM (`applications.submit({quiet})` — mijozga, agentlikka, nomzodga xabar yo'q). Bor ariza qayta ochilmaydi.
Test: `test/anketaflow.test.js` (tg avto-ariza, backfill).
- Panel "Anketadan kelganlar" (`recruitment.html?src=anketa`) standart ko'rinishi endi **"Hammasi"** (eng yangisi tepada).
  Ilgari faqat "Ariza berdi" ochilardi — anketa to'ldirib ariza bermagan yangi odam "Arizasiz"ga tushib ko'rinmasdi
  (Anas: "Nomzodlarda ham yo'q"). hh bazasi sahifasi o'zgarmadi ("Ariza berdi").
- Tiklash bajarildi (Anas "Ha, qo'sh"): 4-dekabrdan beri 26 ta ariza Tarnov'ga jim qo'shildi (14 ofitsiant, 9 xostess,
  2 call operator, 1 zal menejeri); qayta ro'yxat — 0.
- XATO (o'zimniki, 2026-12-07 23:41 tiklash): faqat "shu vakansiyaga arizasi yo'qmi" tekshirildi, "Tarnov bu odamni
  allaqachon biladimi" — yo'q. Natija: Tarnov rad etgan (Shukurullo Kuziboev — Call operator), tanlagan va suhbatdagi
  (Meyliyeva Adiba — Call operator) va ko'rgan (Muxutdinova Nozimaxon — Zal menejeri) nomzodlar Tarnov "Yangi"siga
  boshqa vakansiya bilan qaytib chiqdi. Tuzatish: `autoTargets` — mijozga istalgan holatdagi arizasi bor odamga
  avto-ariza yo'q (jonli anketa ham, tiklash ham). Qaytarish: `POST /api/agency/applications/undo {ids, apply}` — faqat
  new/seen arizalar, apply:false ro'yxat.

## Mijozga ikkinchi odam — jamoa a'zosi (2026-12-08)

Anas: "sherigimga Tarnovda ulab berishim uchun havola ber — 2 kishi ishlatsa bo'ladigan qilib". Ilgari bitta mijoz —
bitta Telegram (`Client.tgChatId`, noyob indeks); `client_` havolasini ikkinchi odam bossa, birinchisi UZILARDI.
- `Client.tgTeam [{chatId, username, name, addedAt}]` + bir martalik `tgTeamToken`. Bot `/start team_<token>` —
  a'zo qo'shiladi, asosiy ulanish joyida. Boshqa mijozning ASOSIY akkaunti qo'shilmaydi (`bot.teamBusy`),
  boshqa mijoz jamoasida bo'lsa u yerdan chiqadi.
- `Client.chatQ(chatId)` — chat bo'yicha mijoz qidiradigan HAMMA joy (Mini App `clientGuard`, foto/ovoz, bot
  handlerlari, anketa "isClient", reminders, firstTouch). `Client.chatsOf(cl)` — bildirishnoma ro'yxati.
- Mini App: `req.tgUid` — bosgan odam; javob xabarlari (ovoz, kontakt ochildi, menyu tugmasi) SHUNGA, asosiyga emas.
- Ikkalasiga boradi: yangi ariza (`applications.submit`), chat xabarlari (`chat.js`); suhbat tugmalari a'zoni ham
  taniydi (`interviews.handleCallback`). Faqat ASOSIYGA: suhbat xabarlari, kanal, to'lov, tavsiya va boshqa xabarlar.
- Panel Mijozlar -> "Telegram" oynasi: "Ikkinchi odam uchun havola", a'zolar ro'yxati, "Olib tashlash".
  `GET /api/clients/:id/team-link`, `POST /api/clients/:id/team/remove {chatId}`.
Test: `test/clientTeam.test.js`.

## Yangi TalentHub logotipi platformada (2026-12-08)

Anas tanlagan logotip — "A · Liquid Glass kartochkalar" (ustma-ust nomzod kartochkalari, old kartada to'q sariq avatar;
yozuv "talenthub", Inter 800). To'liq to'plam (avatar 1024, Instagram 1080, PNG/SVG logotiplar) — Anas kompyuterida
`Downloads\TalentHub-logo` (git'da emas, `.preview/brand/talenthub-logo-final` ham).
- `public/img/talenthub-mark.svg` — kichik o'lchamga moslangan tekis plitka-belgi (favicon, yon menyu, anketa).
  Barcha havolalar `?v=2` (favicon brauzer keshida qolmasin).
- Yon menyu (`th-shell.js`): "Talent<span>Hub</span>" o'rniga "talenthub" (800, -0.05em).
- Anketa birinchi ekranlari: "T" harfli ko'k plitka o'rniga belgi.
- Bot avatari API orqali o'zgarmaydi — Anas BotFather'da `/setuserpic` bilan `talenthub-avatar-1024.png` qo'yadi.
- 2026-12-08 kech: Anas yakuniy dizaynni almashtirdi — iOS 26 ilova ikonkasi uslubidagi kartochkalar, **2-variant "tungi"**
  (siyohrang plitka, binafsha + to'q sariq nur). `talenthub-mark.svg` shu ikonkaning SVG'si (CSS filtrsiz), havolalar `?v=3`.
  Avatarlar: `Downloads\TalentHub-avatar-2-tungi-2048.png`; manba `.preview/brand/talenthub-ios/manba/ios.py, ios2.py`.

## Telegram Business: Anas akkauntiga yozganlarga shaxsiy avtomatik javob (2026-12-08)

Anas e'lonlarda @usmonvv99 ni beradi; yozganlarning ko'pi anketa to'ldirmaydi. Anas: "har bir yozganga xuddi unga
atalgandek xabar". Yechim — Telegram Business (Premium) -> Chatbotlar -> @TalentHubUzBot: bot akkaunt NOMIDAN javob beradi.
- `services/bizReply.js`: yangi suhbatdoshga BIR MARTA: Toshkent vaqtiga mos salom + ism (profil) + lavozim
  ("Официант вакансиясига ёзганингиз учун раҳмат", kirill; `roleOf` = e'londagi lavozimlar + `guessRole`) +
  Anas tasdiqlagan qolip ("Анкетасиз ариза кўриб чиқилмайди...", havola `a_HMXT37_tg`). Oldin 2,5 s "yozmoqda...".
- `models/BizChat` — suhbat jurnali (noyob connectionId+chatId): javob berilgan yoki egasi o'zi yozgan (ownerAt) —
  keyin bot jim. Faqat shaxsiy chat, bot emas, ulanishda "javob berish" ruxsati bo'lsa.
- Webhook `allowed_updates` ga `business_connection`, `business_message` qo'shildi (`ensureWebhook` o'zi yangilaydi).
  Ulanish/uzilish — agentlik admin chatiga xabar.
- Kimga javob berilishi (faqat yangi chatlar, kontaktlarsiz) — Telegram Business sozlamasida.
Test: `test/bizReply.test.js`. Telegramda HALI SINALMAGAN (Anas ulaydi).

## Suhbatga chaqirilganlar: tasdiqlagan / tasdiqlamagan (2026-12-09)

Anas (10:30): "kecha suhbatga chaqirganlarim bor — Telegramda tasdiqlamaganlarga o'zim telefon qilaman; mijoz Mini App'ida
va panelda tasdiqlagan/tasdiqlamaganlar ko'rinsin". Ma'lumot avvaldan bor edi (Analitika "Suhbat takliflari" — hisobot,
filtrli jadval), lekin qo'ng'iroq uchun ish ro'yxati yo'q edi.
- **Panel `/chaqiruvlar.html`** (yon menyu "Chaqirilganlar", sanoq `ivPending` — `/api/agency/today`): uch bo'lim —
  **Tasdiqlamagan** (offered/scheduled, `confirmedAt` yo'q, suhbat oldinda yoki vaqt tanlanmagan), **Tasdiqlagan**
  (bugundan boshlab), **Bora olmayman**. Kun bo'yicha guruh (Bugun/Ertaga/...), vaqt, ism (rezyume), telefon (`tel:` +
  nusxalash), rus tilli belgisi, nima uchun tasdiqlanmagan (xabar yetmagan / botda emas / ko'rdi, javob bermadi / botni
  ochmagan / vaqt tanlamagan), qachon chaqirilgan, eslatma ketganmi. Harakatlar — mavjud servislar: **Boradi**
  (`interviews.agencyAnswer` went:true — faqat aniq vaqtli), **Bormaydi** (tasdiq oynasi; yopiladi, mijozga xabar,
  kontakt qaytadi), **Botda eslatish** (`remindNow`). Ro'yxat 60 s da o'zi yangilanadi. Joylashuv konteyner kengligi
  bo'yicha (yon menyu bilan 1024 px ekranda ham tugmalar sig'adi). `GET /api/agency/interviews` qatoriga `escalatedAt`, `lang`.
- **Mijoz Mini App, Bugun**: "Suhbatga chaqirilganlar" bloki (navbatdagi suhbatdan keyin, jadvaldan oldin) —
  [Tasdiqlamagan N] [Tasdiqlagan M], qatorda vaqt, ism, kun, vakansiya, holat (`ivState` — nomzod kartasidagi bilan bitta
  qoida, `ivCard` dan ajratildi). Faqat bot orqali chaqirilganlar (Interview yozuvi bor). i18n `td.cf*` (uz/ru).
- Test: `sections.test.js` (ivPending). Lokal ko'rinish: `.preview/chaq-mock.js`, `.preview/ma-cf.html`.

## Muqova — nomzodlarni bittadan ko'rish, fonsiz rasm (2026-12-09)

Anas: "nomzodlarni Reels'dagidek tez va qiziqarli ko'ray — suhbatga chaqirish, yurakcha, rad etish; rasm, yosh, o'qish,
maosh, tajriba aniq". Dizayn Design canvas'da tanlandi (https://claude.ai/artifact/CgXzEJUdSZu1Sg9rxheZ68): ish paneli,
"saralash stoli" (dasta + 3 quti), yorqin poster — rad ("bachkana"); tanlangani **"Muqova" A "Titan"** (qorong'i grafit,
Inter Tight 200 ulkan yosh raqami ODAM ORQASIDA — iOS 26 spatial scene) + C'dan **tajriba diagrammasi** (iOS Storage
chizig'i: lavozimdagi tajriba katta raqam, segment = ish joyi, uzunligi oyga mos, mos lavozim ko'k, boshqasi kulrang).
Avvalgi rad etilgan "deck" xavfiga javob: tugmalar doim ko'rinadi, surish faqat oldingi/keyingi (qaror — faqat tugma),
6 soniyalik "Bekor qilish" (Dynamic Island), ro'yxatga qaytish.
- **Panel `/muqova.html`** (yon menyu "Muqova"): vakansiya tanlash -> kartalar (bitta ariza = bitta karta, eng yangisi
  birinchi). Rad etish -> `/api/vacancies/applications/bulk` (agencyRejectMany -> notifyRejected; sabab Island'da
  almashtiriladi, oxirgisi eslab qolinadi). Tanlash -> `Application.starredAt` (xabar yo'q). Suhbatga chaqirish -> kun/soat
  oynasi -> `POST /api/muqova/invite` = `shortlistOne` + `interviews.agencySchedule` (kontakt ochiladi — mijoz balansidan
  1 nomzod; Telegramda — botga aniq vaqt, Telegramsiz — darhol tasdiqlangan). Vaqt/holat AVVAL tekshiriladi; agencySchedule
  yiqilsa (balans 0) ariza va tanlov qaytariladi. Rad va taklif 6 s kutadi, sahifa yopilsa darhol (keepalive).
  Karta ochilganda ariza "ko'rildi". Klaviatura: ↑↓/J K, X, L, Enter, Z.
- **`services/muqova.js`**: ta'lim yorlig'i (anketa "O'qiydi (Kunduzgi ta'lim)" -> "Kunduzgi talaba"), o'qish/smena
  ziddiyati (kunduzgi talaba + kunduzgi ish — sariq), vakansiya maoshi oylikda (kunlik x26, `matchScore.vacParts`),
  tajriba `matchScore.jobsOf` (oylar), noaniq joy nomi ("Restaran", "Boshqa") — sariq "aniq emas".
- **Fonsiz rasm** (`models/Cutout`, alohida kolleksiya): kesish Render'da emas (model ~400 MB, bepul tarif 512 MB) —
  **GitHub Actions** `.github/workflows/cutouts.yml` + `scripts/cutout-worker.js` (`@imgly/background-removal-node`,
  faqat ishchida o'rnatiladi, asosiy package.json'ga kirmaydi). Navbat `GET /api/cron/cutouts/todo` (CRON_SECRET; avval
  arizasi kutayotganlar), rasm `/api/cron/cutouts/photo/:rid/:id`, natija `POST /api/cron/cutouts/:rid/:id`. Har soat
  :45 da yangilari; ishchi o'zgarsa darhol hammasi. Rasm almashsa (`photoAt`) qayta kesiladi.
  Sifat tekshiruvi (alfa niqob): odam juda kichik / fon olinmagan / bosh kesilgan / chet xira / juda keng / bir nechta
  odam -> `fallback`. Muqovada: `cut` — odam raqam oldida; `frame` (fallback yoki hali kesilmagan) — oddiy portret
  yumaloq ramkada (raqam ustida); `none` — bosh harflar. Sinov: haqiqiy nomzod rasmi (restoran foni) 3 s, toza.
- Test `muqova.test.js` (7). Lokal ko'rinish `.preview/muqova-mock.js`, `.preview/muqova-p.html` (telefon va kompyuter).

## Muqova: "Afisha" (fonni kesish o'rniga) va mijoz Mini App'i (2026-12-09, kech)
Anas: "kesilgan rasm bir xil rasmlarda chiroyli, lekin rasmlar har xil — ba'zi joyda juda xunuk, xira; alternativang
(ramkadagi kichik portret) dizaynga mos emas". Sinov: xira/qorong'i rasmda kesilgan odam chetlari loyqa dog' bo'ldi;
butun rasmga bir xil ishlov berilsa — normal. Ikki yo'nalish chizildi (A "Afisha", B "Kartochka"), Anas — **A**.
- **Afisha**: rasm butun kenglikda (390x452), pastga qarab nomzodning O'Z rasmidan olingan kuchli xira fonga eriydi
  (har kartaning o'z rangi — Apple Music "Now Playing" mantig'i); ulkan ingichka yosh raqami rasm ustida; ostida ism,
  O'qish | Maosh (ikki ustun), ixcham tajriba diagrammasi, uchta tugma. Rasm yo'q — bosh harflar / lavozim belgisi.
- **Ishlov (models/Cutout v=2)**: `scripts/cutout-worker.js` endi kesmaydi — `sharp`: yuzga qarab 3:4 (attention),
  `normalise 1–99%`, yengil saturatsiya va tiniqlash, 540x720 webp (~25–70 KB). Model/AI yo'q, Actions'da faqat sharp.
  Eski v=1 (kesilgan) yozuvlar navbatga qaytadi. Ishlanmagan nomzodda — asl rasm, joylashuv bir xil.
  Endpoint'lar: panel `GET /api/muqova/poster/:id`, Mini App `GET /api/ma/candidates/:id/poster` (oddiy rasm bilan
  bir xil ruxsat: photoToken + clientKnows). Eski `/cutout` yo'llari olib tashlandi.
- **Mini App**: "Nomzodlar" -> "Yangi" -> "Muqovada ko'rish · N" -> to'liq ekran muqova (`#mqv`, z 64 — nomzod
  sahifasi va oynalar ustida). Amallar YANGI EMAS: nomzod sahifasidagi tugmalar (`data-rej`/`data-pick`/`data-open` ->
  `wireApps`) — rad sababi oynasi, "Tanlash"/"Suhbatga chaqirish", kontakt ochish, agentlik boshqaradigan mijoz qoidasi.
  Kontaktgacha anonim (sarlavhada lavozim, `whoOf`). Rezyume (`/api/ma/candidates/:id`) — o'qish, smena, maosh, ish
  tarixi (oylar `mqMonths` — matchScore.periodMonths bilan bir xil). Qarordan keyin keyingi karta, ro'yxat fonda.
  Telegram "Orqaga" va `syncBack` muqovani biladi; nomzod sahifasi yopilsa muqova yangilanadi. i18n `mq.*` (uz/ru).
  Panelga nisbatan farq: mijozda "Tanlanganlar" (yurakcha) yo'q va 6 s kutish yo'q — mavjud oqimlarning o'zi
  (rad — sabab oynasi orqali, ya'ni ataylab qadam).
- Test `muqova.test.js` (7: afisha v=2, eski v=1 qayta ishlanishi, Mini App ruxsati). Lokal: `.preview/afisha.html`
  (A/B taqqoslash), `.preview/muqova-auto.html`, `.preview/ma-mq-auto.html` (Edge headless skrinshot).

## Hodisa: Atlas kvotasi to'ldi — bot ~50 daqiqa ishlamadi (2026-12-09, 16:53–17:44)
Anas: "bot umuman ishlamayapti". O'lchov: har qanday yozuv 500 (hatto o'zgarishsiz `findOneAndUpdate`). Sabab — bepul
tarif kvotasi (512 MB, klasterdagi BARCHA bazalar birga): `tarnov` ~386 MB + Atlas namuna bazasi `sample_mflix` ~126 MB
(klaster yaratilganda yuklangan, ilova ishlatmagan). Muqova rasm ishchisi `cutouts` ga ~10 MB yozgach chegara oshdi.
- O'chirildi (Anas aytdi): `cutouts` kolleksiyasi (337 ta, keraksiz — afisha bilan almashgan) va `sample_mflix` bazasi.
  Endpoint'lar: `POST /api/agency/storage/drop-cutouts`, `/storage/drop-sample` (apply:false/true). Yozuv darhol tiklandi,
  17:44 da yangi bot hodisasi yozildi. `GET /api/agency/storage` endi klaster bazalarini ham ko'rsatadi (`dbs`).
- Muqova afisha ishchisi (`cutouts.yml`) TO'XTATILDI (schedule/push o'chirildi, faqat qo'lda) — ~70 MB yozardi.
  Muqova asl rasmlar bilan ishlaydi. Qoida: ommaviy yozuvdan OLDIN hajmni o'lchash.
- Ochiq: o'sish ~8 MB/kun (asosan anketa rasmlari); PDF `fileData` 222 MB — tashqariga chiqarish yoki pulli tarif qarori.

## Mini App tezligi: o'lchov va birinchi tuzatishlar (2026-12-10, commit ec76952 — jonli)
Anas: "mijoz sifatida Mini App juda sekin ochilyapti, bo'limdan bo'limga ham, «Suhbatga chaqirish»da «tayyorlayapmiz»".
- O'lchandi: Toshkentdan Render'ga har so'rov ~0,6 s (TLS + Render; Cloudflare brotli siqadi — hajm muammo emas).
- Koddagi ko'paytiruvchilar: (1) `/api/ma/applications` HAMMA arizalarni (2000+400 gacha) to'liq karta va moslik bali
  bilan qaytaradi va har bo'limga o'tishda, har qarordan keyin qayta so'raladi; (2) "Kontakt ochildi" oynasi shu og'ir
  ro'yxat + 2x `/shortlists` tugashini kutardi; server javobdan OLDIN Telegram xabarlarini (nomzod, admin) yuborardi;
  (3) suhbat oynasi band soatlar va filiallarni har safar ochilgandan keyin so'rardi.
- Tuzatildi: tanlash/ochishda javob avval, Telegram keyin; "Kontakt ochildi" faqat `/shortlists` kutadi, ro'yxat fonda;
  suhbat oynasi ma'lumoti oldindan (`ivPrefs`, 60 s kesh, suhbat saqlansa tashlanadi).
- O'lchagich: `utils/perf.js` — har /api so'rov vaqti/hajmi xotirada (oxirgi 2000), event loop kechikishi, Render->Atlas
  ping; `GET /api/agency/perf?min=60` (agentlik). Bazaga yozmaydi. Keyingi qadam — Anas Mini App'ni ishlatgach shu
  raqamlar bilan qolgan sekin joylar (ehtimol `/applications` ni qisqartirish).

## Muqova "Qatlam": odam raqam oldida, shaffof shisha, butun ekran (2026-12-10)
Anas Afisha'dan keyin birinchi (fonni kesish) dizaynni qaytarishni so'radi, "Qatlam" prototipini tanladi, keyin:
"kataklar iOS'dek juda shaffof; yosh, ism-familiya, maosh, HAMMA ish joylari va tajriba, talaba emasligi / kunduzgi /
kechki / sirtqi". HR uchun 3 muqobil yo'nalish (Yuzma-yuz, Moslik halqalari, Ish kuni) ham ko'rsatildi — Qatlam qoldi.
- **Usul (fonni kesishdan farqi):** rasm KESILMAYDI. Asl rasm fon (z0), katta yosh raqami (z2), ustida o'sha rasmning
  odam NIQOBI bilan nusxasi (z3, CSS `mask-image`, ikkalasi `cover` + `50% 22%` — ustma-ust tushadi). Niqob xato
  bo'lsa ham "dog'" ko'rinmaydi — faqat raqam qayerda ko'rinishi o'zgaradi. Odam raqamni yarmidan ko'prog'ini to'ssa
  (brauzer niqobni kichik kanvasda o'qiydi, `coverOf`/`mqCover`) yoki niqob yo'q bo'lsa — raqam oldinda.
- **Niqob (models/Cutout v=3):** `scripts/cutout-worker.js` (GitHub Actions, @imgly/background-removal-node + sharp):
  odam alfa kanali -> qat'iy chegara -> 0,8 px yumshatish -> 240 px oq-shaffof PNG (~3–8 KB). Ishonchsiz (odam
  topilmadi, fon ajralmadi, chegara noaniq) — `fallback`. FAQAT javob kutayotgan arizachilar (Atlas joyi). Eski v=2
  afisha qayta ishlanadi. `cutouts.yml` hozircha QO'LDA (Atlas o'lchangach har soatlik yoqiladi).
  Endpoint'lar: panel `GET /api/muqova/mask/:id`, Mini App `GET /api/ma/candidates/:id/mask` (photoToken + clientKnows);
  `/poster` yo'llari olib tashlandi. Karta: `photo: raw|none` + `mask: bool`.
- **Ko'rinish:** iOS 26 Liquid Glass kataklar (deyarli rangsiz, `blur(7px) saturate(170%)`, chetida yorug'lik), ism
  2 qatorgacha, Ta'lim (Kunduzgi / Kechki / Sirtqi / O'qimaydi + smenaga moslik), Kutayotgan maosh (+ vakansiyadagi),
  Tajriba — jami + HAMMA ish joylari (lavozim, joy, muddat; 5 tadan ko'p bo'lsa panel ichida suriladi; noaniq joy sariq).
- **Butun ekran:** 390x844 sahna + `scale()` olib tashlandi (telefonda ikki chetda bo'sh joy qolardi) — sahna 100%,
  o'lchamlar `--k` (eni/bo'yiga qarab) bilan.
- **Tezlik:** Mini App rezyumelari BITTA so'rovda (`POST /api/ma/candidates/batch`, 25 tagacha, har biri
  `GET /candidates/:id` bilan bir xil qoida — `resumeFor`); keyingi 2 karta rasmi/niqobi oldindan; qarordan keyin
  `/applications` qayta yuklanmaydi — muqova yopilganda bir marta; animatsiyalar 0,3 s; panelda keyingi karta 0,32 s.
- Tuzoq topildi: `th-app.css` dagi `.th-app .sec` (!important, qora 15px) panel muqovasidagi "Rad etish/Tanlash"
  tugmalarini qora qilardi — klass `dsec`. Mini App'da `.t` band (teg) — `mq-wt`. Panel muqova CSS `#stage` ichida.
- Mijoz Mini App'ida kontaktgacha ism o'rnida lavozim (anonimlik qoidasi `whoOf` o'zgarmadi; `showName` mijozda ism).
- Test: `muqova.test.js` (8: niqob navbati faqat javob kutayotganlar, v=2 qayta, PNG tekshiruvi, Mini App niqob
  ruxsati, rezyume to'plami — tanish emaslar chiqmaydi, anonim). Lokal: `.preview/qatlam2.html`, `muqova-gal.html`,
  `ma-mq-gal.html`.

## Mini App sekinligining asosiy sababi — rasm toshqini (2026-12-10, commit d901e4d + 6945a98 — jonli)
`/api/agency/perf` (9 daqiqa, Anas Mini App'ni ishlatgan): `/candidates/:id/photo` **268 marta, median 9,2 s**;
`/applications` median 20,7 s, 916 KB; `/shortlists` p90 14 s; Render->Atlas ping 70 ms; event loop max 848 ms.
Bitta sabab: ro'yxat chizilganda HAMMA nomzod rasmi birdaniga so'ralardi (yashirin bo'limlardagilari ham), har biri
6 ta baza so'rovi (~70 ms) — bepul server navbatga tushib, boshqa hamma so'rov shu navbatda kutardi.
- Barcha `<img>` — `loading="lazy" decoding="async"` (faqat ekranda ko'ringani yuklanadi).
- Rasm yo'llari: mijoz 60 s, "nomzod tanish" (faqat HA) 10 daqiqa xotirada (`photoClient`, `clientKnows` keshi).
- `photoToken` 6 soatlik chegaraga PASTGA yaxlitlanadi (soatbay edi — har soatda hamma rasm qayta yuklanardi;
  yuqoriga yaxlitlash muddati o'tgan tokenni uzaytirardi — CI unit testi ushladi), `Cache-Control` 6 soat.
- Keyingi o'lchov: Anas yana ishlatgach `/applications` (916 KB) navbatsiz qancha — kerak bo'lsa qisqartirish.
- Muqova "Qatlam" real rasmlarda rad etildi (yuz raqam ostida, kattalashtirilgan rasm xira) — yangi yo'nalish tanlanmoqda
  (`.preview/uchyol.html`: Kontakt / Hikoya / Propusk, yomon rasmlar bilan).

## Muqova "Pasport + Hikoya" (2026-12-10) — Qatlam o'rniga
Anas Qatlamni real rasmlarda sinab rad etdi: "namunadagi qizda zo'r, qolganlarida yuzi to'silib qolyapti, xira".
Yangi 3 yo'nalish ATAYLAB yomon rasmlarda chizildi (`.preview/uchyol.html`: Kontakt / Hikoya / Propusk); Anas
"B (Hikoya) va Pasport yoqdi" dedi. Qaror: asos — **Pasport** (rasm kichik portret, har qanday sifatda toza; Hikoyaning
o'zi yomon rasmni katta ko'rsatib xira qiladi), Hikoyadan — tepadagi bo'lakli chiziq (nechanchi nomzod; 24 dan ko'p
bo'lsa bitta to'luvchi chiziq) va rasm bosilsa to'liq ochilishi (`th-viewer`).
- Karta (yorug' "titan" Wallet kartasi, orqasida dasta chetlari): TALENTHUB · NOMZOD + kod, portret 92x118, Ism (Mini
  App'da kontaktgacha — Lavozim, `whoOf`), Yosh, Ta'lim (+smenaga moslik/smena), Kutayotgan maosh (+vakansiyada),
  Tuman (+ariza qachon), Ishga chiqish (anketa `startWhen`/`availableFrom` — `muqova.startOf`), Tajriba — jami + HAMMA
  ish joylari (karta ichida suriladi), pastda MRZ qatori (kod, lavozim, mijoz, sana). Belgilar qatori (Rezyume ›,
  holat, Botda/Telegramda yo'q, joy nomi aniq emas; Mini App — ovozli rezyume, videotanishuv), oldingi/keyingi,
  Rad · Tanlash · Suhbatga chaqirish (qora kapsula).
- Past ekran (`max-height: 790px`, Telegram ichida): sarlavha qatori va MRZ yashiriladi, portret/ism kichrayadi —
  740 px'da 4 ish joyi sig'adi. Panel uslublari `#stage .pp-*`, Mini App `.mq-*`.
- Qatlam frontend kodi olib tashlandi; niqob backend'i (Cutout v=3, `/mask` yo'llari, `cutouts.yml` qo'lda) qoldi —
  ishlatilmaydi, ishchi yoqilmagan (Atlas'ga yozmaydi).
- Test `muqova.test.js`: karta `code`, `start`.

## Mini App sekinligi — o'lchov zanjiri va asl sabab: Atlas kanali cheklangan (2026-12-10)
1. Rasm toshqini (268 so'rov/9 daq) — lazy + kesh bilan tuzaldi (d901e4d).
2. `peopleTick` har 20 s TO'LIQ `/applications` so'rardi (soatiga 97 ta, har biri 20 s) — endi arzon `/unread`, to'liq
   ro'yxat faqat o'zgarganda yoki 5 daqiqada (6406073).
3. `GET /api/agency/perf/apps?client=` (bir xil kod, bosqichlar): Tarnov 20 s = arizalar 6,3 s (780) + nomzodlar 11,7 s (484).
   Avval hujjat hajmi (o'rtacha 228 KB: PDF+rasm ichida) deb o'ylandi — rasm/PDF uchun `CandidateBlob` + ilgaklar
   qurildi (a9db0de), ko'chirish boshlandi.
4. Ko'chirish qadamlari o'lchovi: 697 KB o'qish 7,6 s, yozish 7,5 s → Render<->Atlas ~90 KB/s. Ro'yxat raqamlari ham shu
   tezlikka mos (0,7 MB/6,3 s; 1,2 MB/11,7 s), arizalar kolleksiyasi kichik (1,8 MB) bo'lsa ham sekin — demak DISK EMAS,
   KANAL. Eng ehtimolli: bepul M0 haftalik trafik chegarasidan oshgani uchun kanal cheklangan (kun bo'yi har 20 s 1 MB
   ro'yxat + rasmlar). Ko'chirish ~20 ta nomzoddan keyin TO'XTATILDI (ro'yxatni tezlashtirmaydi, 600 MB trafik yeydi);
   ko'chganlari va ilgaklar to'g'ri ishlaydi (yangi rasm/PDF — blob'da).
5. Trafik kamaytirildi (ad66146): `/applications` imzo bo'yicha keshlanadi (o'zgarmasa — xotiradan), rasm keshi 40 MB.
   Birinchi ochilish hali ~20 s (2 MB kanal orqali). Yechim: trafik kamaygach cheklov 7 kunlik oynada yo'qoladi yoki pulli
   tarif (Atlas joyi ham 512 MB chegarada — bitta qaror ikkalasini yechadi). Tasdiqlash: Atlas -> Metrics -> Network.

## Contabo VPS'ga ko'chish — Render to'xtadi (2026-12-10/11)
Sabab: Render bepul workspace'ining 5 GB oylik trafigi tugadi -> "Workspace suspended", bot/Mini App/panel 503. Atlas
M0 kanali ham cheklangan (yuqoridagi bo'lim). Anas qarori: pulli Atlas/Render o'rniga sherigining Contabo serveri
(Cloud VPS 10, 4 yadro, 7,8 GB RAM, Ubuntu 24.04), shartlar: boshqa loyihalarga aralashmasin, himoyalangan, keyin
boshqa serverga ko'chsa bo'lsin.
- Kirish: faqat SSH kalit (`~/.ssh/talenthub_contabo`, sherik `authorized_keys`ga qo'shgan, `talenthub-deploy`). Parol bilan
  kirilmaydi. Sherik shartlari: papka `/home/projects/talenthub`, band portlar 80/443/81/8001/8002/8444 — bizga 8100+,
  80/443 fikrbox Caddy'si (domen qo'shishni sherik o'zi qiladi), `mem_limit`, boshqa papka/konteynerga tegilmaydi.
- Fayllar: `deploy/contabo/` (Dockerfile, docker-compose.yml, deploy.sh). Serverda: `app/` (git klon), `.env` (600,
  Render'dagi 14 kalit, `ATLAS_URI` — eski Atlas, `APP_URL`), `backups/`.
- Konteynerlar (`name: talenthub`): `app` (1 GB, port FAQAT `172.17.0.1:8100` — tashqaridan yopiq), `mongo:7` (1 GB,
  `internal` tarmoq, port yo'q, WiredTiger kesh 0,35 GB), `backup` (har 24 soat mongodump, 7 kun saqlanadi; 256 MB da
  OOM bo'ldi -> 768 MB, bitta kolleksiya parallel), `tunnel` (profil `tunnel`, Cloudflare quick tunnel — VAQTINCHALIK).
- Baza ko'chirish: avval `docker compose exec mongo mongorestore` quvur bilan — restore baza konteynerining 1 GB
  chegarasini yeb, mongod OOM bo'ldi (137). Keyin ikki bosqich: Atlas -> `backups/atlas-2026-12-11.archive.gz` (373 MB,
  ~50 daq, Atlas kanali ~120-170 KB/s), so'ng alohida konteynerda restore (30 s). 16379 hujjat, 0 xato; sonlar mos
  (candidates 1379, applications 2055, vacancies 124, clients 85), 391 MB. mongo konteyneri uid 999 — `backups/` egasi 999.
- Dockerfile `USER node` — `/app/uploads` yaratolmadi (EACCES) -> `COPY --chown=node:node` + `chown /app`.
- Jonli (2026-12-11 ~02:00): tunnel manzili orqali `/ping` 200 (commit ad66146), sahifalar 200, `getWebhookInfo` url tunnel,
  pending 0, xato yo'q. Resurs: app 54 MB, mongo 571 MB.
- QOLDI: (1) sherik Caddyfile'ga `talenthub.156-67-25-246.sslip.io { encode gzip; reverse_proxy 172.17.0.1:8100 }` qo'shadi
  -> `APP_URL` shu manzilga, `tunnel` o'chiriladi; (2) eski chatlarning menyu tugmasi (`setChatMenuButton` chat bo'yicha)
  onrender'ga qaraydi — doimiy manzil bilan hammasini yangilash; (3) GitHub Actions `reminders.yml`/`cutouts.yml` APP_URL
  onrender'da — yangilash; `backup.yml` Atlas'ni nusxalaydi — endi kerak emas; (4) deploy skill Render'ni kutadi —
  Contabo uchun `ssh ... /home/projects/talenthub/deploy.sh`ga o'tkazish; (5) Render'ni QAYTA YOQMASLIK (u ham webhook'ni
  o'ziga oladi va eski Atlas'ga yozadi); (6) VoiceLab TTS 402 — kredit tugagan (ko'chishga aloqasi yo'q).

### Contabo: soatlik eslatmalar serverga, platforma tekshiruvi (2026-12-14)
Anas: "235 nomzod yozdi, 2 kundan beri kutyapti — hamma punktlar ishlayaptimi, eski vakansiyalarni yopib, tashqi
manbalardan yangilarini qo'shish kerak". Tekshiruv natijasi:
- Bot, webhook (pending 0, xato yo'q), sahifalar (200, <1 s), panel API himoyasi (401) — ishlaydi.
- BUZUQ edi: chala anketa eslatmasi va tarif tekshiruvi (`/api/cron/reminders`) 10-dekabrdan beri chaqirilmagan —
  GitHub Actions eski onrender manzilini chaqirardi. Endi compose'da `cron` konteyneri (curl, 32 MB) soatda bir marta
  ilovaga ichki tarmoqdan chaqiradi; `reminders.yml` jadvali o'chirildi (faqat qo'lda). Jonli: `reminders 200`.
- TUZOQ: serverda `docker compose up -d <servis>` qilganda `GIT_COMMIT` eksport qilinmagan bo'lsa, compose `app`ni
  QAYTA YARATADI (`RENDER_GIT_COMMIT` bo'sh -> /ping commit ""). Har doim `export GIT_COMMIT=$(git -C app rev-parse HEAD)`
  avval (deploy.sh o'zi qiladi). Shu sabab 2026-12-14 ilova ikki marta bir necha soniyaga qayta ishga tushdi.
- Baza 13-dekabr 07:06 UTC da OOM (mongod anon-rss 856 MB, 1 GB chegara, WT kesh 0,35 GB) — ilova qayta ulandi.
  Qaysi so'rov ekanligi topilmadi; takrorlansa — mem_limit 1,5 GB (sherikka aytib) yoki og'ir so'rovni topish.
- "235 nomzod" — Anasning shaxsiy Telegrami (@usmonvv99). `BizChat` kolleksiyasida 0 yozuv: Telegram Business
  avtomatik javobi (2026-12-08) HECH QACHON ishlamagan — bot Business -> Chatbotlar'ga ulanmagan (ulanish xabari ham
  kelmagan). Webhook `business_message`ni qabul qiladi. Bot faqat oxirgi 24 soatda faol chatlarga javob bera oladi.
- Agentlik ko'rib chiqishini kutayotgan arizalar: 1040 `new` + 154 `seen` (eng eskisi 22-noyabr).

### Vakansiyalar yangilandi; xostess manbalari (2026-12-14)
- Anas tasdig'i ("ха, хаммасини кош"): 14 kundan eski 9 ta tashqi vakansiya JIM yopildi (290 ariza `vac_closed`, xabarsiz —
  2026-12-03 qarori); 13 ta yangi qo'shildi: 6 HoReCa (Telegram kanallar) + 7 xostess (Mates Terrace, EFENDI, Toshkent Family,
  Miso Sushi Ramen, Mari Wellness, Memories Group, GAO GAO). Ochiq (sinovsiz) — 35.
- Xostess: cloz.uz'da 17 ta yangi xostess bor edi, lekin hammasi "kontakt yo'q". Sabab: cloz restoran e'lonlarini
  @rabotarestouz / @rabotavakansiyauz kanallaridan oladi va telefonni yashiradi — ASL postda HR telefoni/Telegrami ochiq.
  Kontaktlar asl postdan qo'lda kiritildi (`edited: true`), Memories Group maoshi (170–220 ming/smena) ham asl postdan.
  Ikkala kanal `TG_CHANNELS`ga qo'shildi (faqat TG_ROLES); post oxiridagi kanal reklamasi (━━━ dan keyin) `tgPosts`da
  kesiladi — aks holda @rabotarestouz "kontakt" bo'lib o'tardi. Birinchi yig'ish: 18 post, 9 dublikat (cloz nusxasi),
  6 tasi AI rad etdi (jins talabi), 1 to'liq (Rosso ofitsiant — Anas tasdig'ini kutmoqda).
- Ruscha nusxa: Gemini kunlik kvotasi tugagan (`fillRu` fonda yiqildi) — 13 ta vakansiyaning `ru` qismi qo'lda yozildi.
  `fillRu` yiqilsa qayta urinish YO'Q edi — 2026-12-17 dan `vacancy.ruTick` (pastda).
- Diqqat: nomzod ro'yxati `confirmedAt` 14 kundan eskisini ko'rsatmaydi (`STALE_DAYS`). Tarnovning 5 vakansiyasi (3-dek)
  17-dekabrda, 6 ta qo'lda kiritilgan potensial mijoz vakansiyasi (2-dek) 16-dekabrda nomzodlardan yashirinadi.
- Avtomatik kunlik yig'ish (`autoTick`) faqat `extAuto` yoqilgan agentlikda — TalentHub'da O'CHIQ: yangi e'lonlar faqat
  panel "Yig'ish" tugmasi bilan keladi.

## Ko'k yoqa biznes modeli: tarif + 4 bosqichli bitim (2026-12-15, Anas tasdiqladi)
Muhokama: AI ball bilan har arizani baholash 10–20 ming nomzodda ishlamaydi va sifatsiz ("sun'iy baholayapsan" — Anas).
Bazadagi 30 kun: 739 nomzod / 2333 ariza; suhbatga chaqirilganlarning 46% kelmagan; 6 ishga olingandan 3 tasi ketgan.
Raqobat: Telegram kanalda e'lon ~200 ming (@rabotarestouz 130 942 obunachi), agentlik (Spectre) — 100% oylik.
Rad etilgan variantlar: natija uchun 299 ming/xodim ("qimmat — Telegram e'loni 200 ming", Anas); har vakansiyani
rekruter yopishi (faqat top xodimga mos); AI 1–10 ball.
**Qabul qilingan (ommaviy lavozimlar):**
- Tarif (30 kun): Start 299 000 — 3 nomzod, Biznes 799 000 — 10, Tarmoq 1 500 000 — 30; yangi restoranga 1 bepul.
  Tarifda "nomzod" (xodim emas): mijoz suhbatdan keyin olmasa — kredit sarflangan.
- Nomzodda daraja (A anketa, B telefon+rasm+ovoz, ⭐ 30 kun ishlagan) va ishonchlilik (javob, keldi, qoldi);
  Mini App "Mos nomzodlar" — filtrlar bilan (keyingi bosqich).
- Bitim bosqichlari:
  0. Kredit — nomzod suhbat VAQTINI QABUL QILGANDA (mijoz bosganda emas); 24 soatda tanlamasa — yechilmaydi.
     Tugma: "1 kredit ishlatiladi. Kelmasa — qaytadi". Oldindan (2 soatdan ko'p) bekor qilinsa — qaytadi; ko'chirish bepul.
  1. Keldimi: suhbatdan 2 soat keyin ikkala tomon alohida. Ikkalasi "kelmadi" — qaytadi; zid — muzlatiladi, agentlik 24 soatda;
     mijoz jim — nomzod javobi; ikkalasi jim — "keldi".
  2. Qaror: Oldim (ishga chiqish sanasi) / Olmadim (sabab) / O'ylayapman. Olmasa — kredit QAYTMAYDI. Istisnolar (qaytadi):
     nomzod profildagidek chiqmadi (agentlik tekshiradi, nomzod darajasi tushadi); mijoz olmoqchi edi, nomzod o'zi rad etdi.
     Mijoz 3 kun jim — nomzoddan "ishga olishdimi?"; 7 kun hech kim — yopiladi, sarflangan.
  3. Kafolat 3 KUN (ishga chiqqan kundan): 1-kun kechqurun va 3-kuni ikkala tomon. 3 kun ichida ketsa yoki bo'shatilsa —
     kredit qaytadi + 3 ta mos nomzod; bir kreditga bir marta; nomzoddan "3 kunlik haq to'landimi?" (tekin stajirovka himoyasi).
     3 kundan keyin ketsa — almashtirilmaydi (mijoz javobgarligi).
  4. Yopildi: 3-kundan keyin avtomatik; mijozga xulosa + "Keyingi xodim kerakmi?"; nomzod ⭐ — 30-kunda (7/30 so'rov faqat ma'lumot).
- Umumiy: bitta xabar — bitta savol; har kredit o'zgarishi mijozga darhol; 22:00–09:00 jim (suhbat eslatmasidan tashqari);
  jimlik qoidalari ofertada; panelda mijoz/nomzod suiiste'mol ko'rsatkichlari.
- Hozirgi koddan farq: kafolat 30 kunlik (+1 kredit, placements.js) -> 3 kun; kredit reveal'da (mijoz bosganda) -> nomzod qabul qilganda.
- **Qurildi (2026-12-15):** 1-bosqich — tariflar (81ee635, jonli: `plans.js` serverda 299k/3, 799k/10, 1.5M/30, sinov 1;
  oferta, Mini App kartalari, `tolovlar.html`). 2-bosqich — kredit nomzod QABUL QILGANDA: `Interview.deferred/chargedAt`,
  `interviews.chargeDeferred` (vaqt tanladi 'p', "Boraman" 'y', "Yo'ldaman" 'w', HR "boradi", keldi — settle/markCame);
  yechilmagan chaqiruv qaytarilmaydi (`refundNoShow` jim); javob kutilayotgan chaqiruvlar balansni band qiladi (`offer`,
  `code: no_credits`); balans yetmasa — chaqiruv saqlanadi, mijozga `ivx.cNoCredit`, tick 9-qadam soatiga qayta yechadi
  (`chargeTryAt`). Mini App: arizada (nomzod botda) "Suhbatga chaqirish" -> `POST /api/ma/applications/:id/interview`
  (bitta so'rovda tanlov + taklif, yiqilsa ortga); botda yo'q nomzod — eski "Kontaktni ochish". Testlar:
  `interviews-deferred.test.js` (7), `miniapp-invite.test.js` (3); jami 429. Telegramda HALI SINALMAGAN.
- QOLDI: 2-bosqich qaror istisnolari ("profildagidek emas", "nomzod o'zi rad etdi" — kredit qaytadi), qaror bermasa
  3/7 kun qoidasi; 3-bosqich — kafolat 30 kun (+1 kredit) -> 3 kun (kredit qaytadi), ishga chiqish sanasi, 1/3-kun savollari,
  "haq to'landimi"; 4-bosqich yopish + "Keyingi xodim kerakmi?"; daraja (A/B/⭐) va "Mos nomzodlar".
- **Qurildi (2026-12-15, 3-bosqich):** kafolat 30 kun (+1 kredit) -> **3 kun** (`placements.GUARANTEE_DAYS`, kredit qaytadi, vakansiya
  qayta ochiladi; oshpaz/menejer istisnosi saqlandi); 3-kun savoli (`STEPS [1,3,7,30]`, `d3At`); 3-kun "ishlayapti" — bitim
  yopildi + "Yana xodim kerak" (Mini App); mijoz 3 kun ichida bo'shatsa — nomzoddan "ishlagan kunlarga haq to'landimi?"
  (`pl.payQ3`, "yo'q" — agentlikka). Qaror istisnolari: `cand_refused` (nomzod o'zi rad etdi) — kredit avtomatik qaytadi;
  `misrepresented` (profildagidek emas) — agentlikka "TEKSHIRING", panelda qaytariladi (Mini App va bot tugmalari).
  Mijoz suhbatni 2 soatdan oldin bekor qilsa — yechilgan kredit qaytadi (`client_cancel`). Keldi, mijoz 3 kun qaror
  bermadi — nomzoddan "ishga olishdimi?" (tick 10-qadam, `hireAskAt`); "ha" — ishga olingan deb belgilanadi, mijozga xabar.
  Oferta 5-bo'lim 3 kunga. Testlar jami 432. Telegramda HALI SINALMAGAN.
- QOLDI: ishga chiqish sanasi (kafolat hozir "Oldim" bosilgan kundan); daraja (A/B/⭐) va Mini App "Mos nomzodlar" filtrlari;
  panelda suiiste'mol ko'rsatkichlari (mijoz "kelmadi"/bo'shatish ulushi).
- **Qurildi (2026-12-15, darajalar):** `services/level.js` — S (⭐, biz orqali 30+ kun: `reliability.stayed`), B (tasdiqlangan
  telefon + rasm + ovoz: `voiceIntro`, tasdiqlangan video yoki arizadagi ovozli javob), A — qolganlar; saqlanmaydi, har
  ko'rsatishda hisoblanadi. O'lchov: Telegramdagi 755 nomzoddan tel+rasm 542, ovozli ~70 — B ataylab kamyob.
  Mini App: `level` qidiruv, tanlov, ariza kartalari va rezyumeda; daraja belgisi (`trustTags`, ro'yxat kartasi);
  "Eng moslari" avval daraja bo'yicha; "Yangi" bo'limida filtrlar (⭐ va B, Tez chiqadi, Kunduzgi, Kechki) va
  "Filtrga mos nomzod yo'q — Filtrni tozalash". Lokal ko'rinishda (`.preview/miniapp-lv.html`) bosib tekshirildi.
- QOLDI: bazadagi (ariza bermagan) mos nomzodni mijoz o'zi chaqirishi — hozir "Mos nomzodlar" tanlovi HR orqali;
  nomzodga "ovoz yozing — B daraja, birinchi ko'rinasiz" taklifi.
- **Qurildi (2026-12-15, bazadan chaqirish):** vakansiyadagi "Mos nomzodlar" -> nomzod sahifasida (o'zi tanlaydigan mijoz,
  nomzod botda) asosiy tugma "Suhbatga chaqirish", HR orqali "Belgilash" — ikkinchi darajali.
  `POST /api/ma/search/:key/candidates/:id/interview`: faqat shu qidiruv seansidagi nomzod, seans vakansiyadan bo'lishi
  shart, nomzod ish qidiryapti va botda; tanlov topiladi yoki yaratiladi, taklif kechiktirilgan (kredit qabul qilganda),
  yiqilsa ortga. `sessionCards.tg`. Test `miniapp-invite.test.js` (+1), jami 435. Telegramda HALI SINALMAGAN.
- **Qurildi (2026-12-15):** botda "Oldim" -> "Qachon ishga chiqadi? Bugun / Ertaga / Indinga" (`iv:hs`) — `Placement.hiredAt`
  shu kun 09:00 ga (faqat 1-kun so'rovi ketmagan bo'lsa), 3 kunlik kafolat va 1/3-kun savollari shundan. Mini App'dagi
  "Ishga oldim" hali sanasiz (bugun). Arizadan keyingi ovoz so'rovi (`ps.qVoice`) endi foydani aytadi: telefon + rasm +
  ovoz = «Tekshirilgan», ro'yxatda tepada (B darajani ko'paytirish uchun).
- **Qurildi (2026-12-15, Nazorat):** panel `/nazorat.html` (menyu "Yana" -> Nazorat), `GET /api/agency/integrity?days=`
  (`services/integrity`): mijozlar — chaqiruv, "kelmadi" (soni, ulushi), ziddiyat, ishga oldi, 3 kunda bo'shatdi, haq
  to'lanmadi, nomzod rad etdi, bekor qildi; bayroqlar: "kelmadi" kamida 5 javobda QOLGAN mijozlar o'rtachasidan 2x (yoki
  +25 punkt) va >=30%, 3 kunda bo'shatish 2+, haq to'lanmagan 1+, "nomzod rad etdi" 3+ va ishga olishdan ko'p. Nomzodlar —
  2+ marta kelmaganlar. Faqat ko'rsatadi, qaror HR'da. Test `integrity.test.js`; jami 438.
- **Qurildi (2026-12-15, kafolat toifalari — Anas):** oshpaz uch xil (yordamchi oshpaz, oddiy oshpaz, shef-povar) —
  `data/roles.cookLevel/tierOf` vakansiya nomidan (shef|bosh oshpaz|su-shef -> shef; yordamchi|zagotov|razdacha -> yordamchi).
  Elita (shef-povar, menejer) — kafolat 14 kun, ommaviy — 3 kun; kafolat = o'rniga boshqa nomzod (+1 kredit, vakansiya
  qayta ochiladi), PUL hech qachon qaytmaydi; oshpaz/menejer istisnosi olib tashlandi. `STEPS [1,3,7,14,30]`, `d14At`;
  bitim kafolat oxirgi kunida yopiladi (`pl.closed {d}`). Oferta 5-bo'lim, Mini App `pl.fReplace`/`pl.terms`.
- **Qurildi (2026-12-15):** Mini App'da "Ishga oldim" -> "Qachon ishga chiqadi? Bugun / Ertaga / Indinga" (`startSheet`,
  `POST /api/ma/shortlists/:id/items/:cid/start`); bot bilan yagona qoida `placements.setStart`. Lokal ko'rinishda tekshirildi.

## "Vakansiya hali ochiqmi?" va CLAUDE.md yangilandi (2026-12-17)
Sabab: nomzodlar 14 kundan eski tasdiqlangan vakansiyani ko'rmaydi (`STALE_DAYS`); 2026-12-17 Tarnovning 5 vakansiyasi
mijozga xabarsiz yashirindi. `services/vacancyRefresh.js` (taymer `VK`): kunduzi (10–19), yashirinishga 2 kun qolganda yoki
yashiringan (60 kungacha) vakansiya — mijozga BITTA xabar "Hali odam kerakmi?" [✅ Ha, ochiq] (confirmedAt yangilanadi)
[❌ Yopish] (yopiladi, `appLife.closeForVacancy`). Har tasdiq davrida bir marta (`Vacancy.staleAskAt`). Tashqi (`ext` —
manba tekshiradi), sinov, agentlik boshqaradigan va botga ulanmagan mijoz — so'ralmaydi. Test `vacancy-refresh.test.js`.
CLAUDE.md: Contabo (Render/Atlas emas), deploy, env joyi, yangi QOIDA YAGONA qatorlari (pul modeli, kafolat toifalari,
daraja, nazorat, soatlik cron), tuzoqlar (compose GIT_COMMIT, baza konteynerida og'ir skript, STALE_DAYS), ochiq ishlar.

## Ruscha nusxa qayta urinishi va baza salomatligi (2026-12-17)
- `vacancy.ruTick` (taymer `RU`, kutilmaydi): `fillRu` fonda bir marta chaqiriladi, AI kvotasi tugasa `ru` bo'sh qolardi.
  Endi soatiga bir marta nomzodga ko'rinadigan (ochiq, ro'yxatda, eskirmagan, sinov emas) vakansiyalardan ruschasi chala
  5 tasi; birinchisi yiqilsa — kvota, keyingi soatgacha to'xtaydi; bitta vakansiya 12 soatda bir martadan ko'p emas.
  Qo'lda yozilgan ruscha ustidan yozilmaydi (`needRu` — faqat bo'sh maydon).
- `services/dbHealth.js` (taymer `DB`): soatiga mongo rezident xotirasi (chegara 1 GB, 80% dan oshsa) va server diski
  (85% dan oshsa) — egasiga Telegram (`alert`), bir turdagi ogohlantirish 6 soatda bir marta. `GET /api/agency/storage`
  javobida `server` (residentMB, cacheMB, diskUsedPct...); eski Atlas `limitMB: 512` olib tashlandi. Test `ru-retry.test.js`.

## Tashqi ish beruvchiga taklif: e'lon eskirmasidan (2026-12-22)
Anas: "tashqi vakansiyalar eskirmagan mahali taklif bilan chiqsa bo'ladi... arizalarni filtrlashni yo'lga qo'ya olmadik, vaqt
o'tib ketyapti". O'lchov (jonli): 20 ochiq tashqi vakansiyada 500+ ariza, taklif tayyorlangan ish beruvchi — 0, haqiqiy to'lov — 0
(bitta to'langan buyurtma — sinov restorani). To'lov yo'li bor (kartaga o'tkazma, karta kiritilgan) — unga yetib kelgan mijoz yo'q.
Uzilgan joy: nomzodni har mijozga bittalab tanlash kerak edi, tanlanmaguncha taklif matni ham chiqmasdi.
- **`services/leadPitch.js`** (AI'siz): `pick` — `matchScore.compare` da qizil bandi yo'q, telefoni bor, botda "mos emas/bandman"
  demagan, 18+, 30 kundan yangi ariza; tartib: shu ishda ishlagan -> boshqa joyga tavsiya qilinmagan -> aniqlanadigan bandi kam ->
  chiqishga tayyor -> tajribasi uzoqroq. Vakansiyaga 5 tagacha; bitta odam 14 kunda ko'pi bilan 2 ish beruvchiga.
  `recommend` va `invite` — ext.js yo'llaridan ko'chirildi (panel va bot uchun yagona). Tanlanmaganlar rad etilmaydi.
- **Bot (admin chati)**: har kuni 10–12 da bitta "Bugungi takliflar" (`Restaurant.pitchAt`), istalgan payt `/taklif`. Ish beruvchi ->
  nomzodlar -> "tanlash va matn" -> `t.me/<hr>?text=` (matn yozilgan chat ochiladi, telefon bo'lsa raqam bo'yicha) -> "Yubordim"
  (`invitedAt`). 2 kunda havola ochilmasa — bir marta "qo'ng'iroq qiling" (`lead.nudgeAt`). Matnni ODAM yuboradi.
- **Panel `/tashqi.html`**: "Moslarini tanlash" (`POST /leads/:id/auto`, `apply:false` — ro'yxat), e'lon yoshi, yangi e'lon tepada.
- **Avtomatik joylash** (`extAuto`, hozir O'CHIQ): yoqilganda faqat 7 kungacha bo'lgan e'lon chiqadi (`AUTO_FRESH_DAYS`) — kutish
  ro'yxatidagi 447 ta eski qoralama birdan chiqib ketmasin.
- Jonli bazada (faqat o'qish) sinaldi: 19 ish beruvchining hammasida mos nomzod bor, ~1 soniya. Test `leadpitch.test.js`.

## Ko'rinish va boshqaruv qayta ko'rildi: mijoz Mini App va nomzod kabineti (2026-12-22)
Anas: "har bir qadam ishlashga qulaymi, iOS uslubimizdami... o'zing qaror qilib o'zgartir". Solishtirildi: Instawork (tasdiq ->
"yo'ldaman" -> "yetib keldim"), hh.ru (ixcham ro'yxat, bir bosishda chaqirish), Job Today, Apple HIG (44 pt, bitta asosiy tugma).
O'lchov (jonli): tugagan 52 suhbatdan 18 tasiga kelgan; tasdiqlagan 26 tadan 15 tasi, tasdiqlamagan 26 tadan 3 tasi kelgan.
- **Mijoz**: nomzod sahifasi va kartada asosiy tugma — "Suhbatga chaqirish" (telefonni ochish — ikkinchi darajali qator);
  suhbat vaqti o'tgach shu joyda Keldi/Kelmadi, keyin "Ishga oldim". Chaqirish oynasi: Ertalab/Kunduzi/Kechqurun, tugma doim
  pastda. Nomzodlar: bitta ixcham qator (vakansiya, Filtr, Kartalar). Bugun: takror bloklar olindi. Vakansiya: "N ta yangi
  arizani ko'rish". Til va "Botga qaytish" — Aloqa'dan Hisob'ga.
- **Nomzod**: vaqtlar kun bo'yicha katta tugmalar; **"Yo'ldaman"** (3 soat qolganda) va **"Yetib keldim"** (`ar`, 45 daqiqa
  qolganda) -> mijozga xabar [Keldi]; javob kerak bo'lsa kabinet Arizalarim'da ochiladi, tabda belgi.
- **Teshik yopildi**: kredit yechilmaguncha bot xabarlarida mijozga nomzod ismi/telefoni ko'rinmaydi (`clientNm`, `locked`).
- **Qoida**: "Yetib keldim"dan keyin mijoz "Kelmadi" desa — kredit avtomat qaytmaydi, ziddiyatni agentlik tekshiradi.
- Matn: bajarilmaydigan "24 soat ichida qo'ng'iroq" va'dalari olindi; nomzodga "restoran" emas, "ish beruvchi".
- Test: `interviews-deferred.test.js` (+4), `i18nkeys.test.js` (takror kalit, uz = ru). Lokal bazada ikki tomon bosib
  chiqildi (uz/ru, tungi); haqiqiy Telegramda HALI sinalmagan.

## Agentlik paneli qayta qurildi: Saralash, Bugun, Suhbatlar, menyu (2026-12-22)
Anas: "veb-saytni ham ko'rib chiqishimiz kerak... raqiblardan g'oya olib, saralash jarayonlarini mustaqil ishlab, yakuniy platformani
yasab ber". Solishtirildi: Fountain (bosqichlar, ommaviy o'tkazish/rad), Greenhouse (bittadan ko'rish, klaviatura), Huntflow
(baza, vakansiya, suhbat bitta oynada), hh.ru va Avito Работа (avtomatik ajratish, tez javob).
- **O'lchov (jonli)**: 1385 ochiq ariza, 678 odam, 1100 tasi 7 kundan eski; qo'ng'iroq natijasi atigi 5 kishida yozilgan —
  "hammaga qo'ng'iroq qiling" navbati (eski Arizalar) amalda ishlatilmagan. Bir kishi bajara olmaydi.
- **Saralash** (`/arizalar.html`, `services/sift.js`, `/api/sift`): vakansiya -> nomzodlar -> bitta nomzod. Har ariza AI'siz va
  ballsiz, `matchScore.compare` faktlari bilan: Mos / Aniqlash / Mos emas / Yuborilgan, har biriga sababi yozilgan. Jonli: 258 / 443 /
  564 / 170, 1,2 soniya. Belgilab birdan 50 tagacha tavsiya qilish yoki yopish; tasdiq oynasida kimga qanday xabar borishi
  ko'rinadi. Hech narsa o'zi yuborilmaydi va yopilmaydi. Eski qo'ng'iroq rejimi olib tashlandi ("Javob bermadi" qoldi).
- **Tavsiya endi asosiy mijozga ham** (`leadPitch.recommend`): Mini App'da shu nomzodlar birinchi va "TalentHub tavsiyasi" belgisi bilan;
  botda bitta xabar. Tashqi ish beruvchida — taklif matniga qo'shiladi (`/tanlov.html`).
- **Yopish**: sabab har kimga o'ziniki (tajriba / talab); ish qidirmayotganga jim; bir odamga 20 soatda bitta xabar.
- **Bugun** (`services/todo.js`, `GET /api/agency/tasks`): ko'rsatkichlar o'rniga ishlar ro'yxati, bittadan tugma; bugungi suhbatlar.
- **Suhbatlar** (`/chaqiruvlar.html`): yangi "Natija kerak" — vaqti o'tgan, javobi yo'q yoki ikki xil javobli suhbatlar;
  `interviews.agencyResult` (Keldi / Kelmadi — kredit qaytadi).
- **Menyu** 17 -> 7 + "Yana". Yozishma endi "Xabarlar" (`/suhbatlar.html`). AI saralash menyudan olindi (sahifa turibdi), Muqova —
  Saralash ichidagi tugma. Eski havolalar (`?c=`, `?v=`, `?cl=`) ishlaydi.
- **`/kirish.html`** — TalentHub'ning o'z kirish sahifasi; `/` RestoOne'niki bo'lib qoldi.
- Test: `sift.test.js`. Lokal bazada kompyuter va telefon kengligida bosib chiqildi.

## HR ko'rigi: butun yo'l bosqichma-bosqich (2026-12-22)

**O'lchov (jonli, faqat o'qish, 30 kun):** 1112 boshladi -> 841 anketa -> 786 ariza. Haqiqiy mijozlarda 17 suhbatga keldi, 34 kelmadi.
Mijoz bitta vaqtni o'zi belgilaganda 40 dan 9 keldi, nomzod o'zi tanlaganda 11 dan 8. Tasdiqlamaganlardan 26 dan 3 keldi.
678 arizachi javob kutyapti, 566 tasi 7 kundan oshgan. Botga yozilgan 51 xabar javobsiz (ko'pi "arizam nima bo'ldi?").

**Suhbat:** vaqtni o'zi tanlagan nomzod = tasdiqlagan (qayta "javobingizni kutyapmiz" ketmaydi) · suhbat kuni bitta savol (3–15 soat qolganda, `dayAt`) ·
"Yo'ldaman" faqat 4 soat ichida · band/tasdiqlangan suhbatda ham "Bora olmayman" · Mini App bitta vaqt tanlansa yana ikkitasini taklif qiladi (`#ivMore`).
**Nomzod boti:** `agent.handleCandidate` arizalari va suhbatini faktlar bilan biladi (`appLife.brief`): "status" — holat va "Arizalarim", "interview" —
suhbat tugmalari (`interviews.showCurrent`); salom/rahmat HR navbatiga tushmaydi; bot javobi yozishmada ko'rinadi; anketasiz odam va rasm yuborgan jim qolmaydi.
"Qidirmayapman" — kutayotgan arizalari yopiladi (`applications.withdrawAll`). Ishga chiqish kuni nomzodga ham boradi (`startTold`).
Kredit qaytgan nomzodda "boshqasi tanlandi" o'rniga "Suhbat bo'lmadi" (`ended`). "Bir necha kun ichida javob" va'dalari olib tashlandi.
**Kutayotganlarga holat xabari** — `lookCheck.waitTick`: 5 kundan oshgan ariza, 14 kunda bir marta, kuniga ko'pi bilan 150 kishi.
**Sukut bo'yicha O'CHIQ** (`Restaurant.waitNotice`) — ommaviy xabar, faqat Anas qarori bilan yoqiladi.
**Panel:** "javob kerak" bitta qoida (`todo.chatsWaiting`, mijoz ↔ nomzod suhbati kirmaydi) · Tanlovda "Suhbatga yozish" haqiqiy suhbat yaratadi
(`POST /api/shortlists/:id/schedule/:candidateId`) · vakansiya yopishdan oldin necha kishiga xabar ketishi aytiladi; talabi to'liq bo'lmaganini ham yopish mumkin
(ilgari forma to'xtatardi) · mijoz havolasi qayta ochilganda o'zgarmaydi (`?new=1` — yangisi) · xavfli tugmalarda tasdiq.

Test: `test/hrflow.test.js` (11). Lokalda bosib ko'rildi; **Telegramda HALI SINALMAGAN**.

## Kim tepada turadi, to'liq karta va "Umumiy baza" (2026-12-22)

Anas: "tepada eng yaxshilari turishi kerak, qaysi kriteriya bilan — bilmayman"; "umumiy bazadagilar ham ko'rinsin, hh ham, anketa ham"; "oldingi
kartochka yaxshi edi — tajribasi, o'qishi birinchi kartochkada turardi".

**Mezon — ball emas, belgilar** (`services/rank.js`, yagona joy). Mijoz kartada AYNAN shu ✓/✕ larni o'qiydi; foiz (87%) mijoz Mini App'idan olib
tashlandi. Yosh, jins, millat — mezon emas.
- Ariza (`forVacancy`): shu ishda ishlagan · til (talab qilingan bo'lsa) · smena · yo'li · shartlarga rozi · tez chiqa oladi · arizasi yangi (3 kun);
  suhbatga kelgan/kelmagan tarixi qo'shiladi. Guruh: **Eng moslari** (3 dan 2 qismi ✓) / **Qolganlari** / **Talabga to'liq mos emas** (yashirilmaydi).
  Tavsiya va videosi borlar — to'sig'i bo'lmasa — birinchi guruhda.
- Baza (`forBase`): tajriba ikki hissa, bir joyda 1+ yil, rus tili, keyin yarim hissadan: tez chiqadi, faol, botda, telefoni tasdiqlangan. Yarim hissa
  sababi: to'liq hissa bilan birinchi 30 talikda birorta ham hh nomzodi chiqmasdi (hh'da bu ma'lumotlar yo'q). Takror telefon — bir marta.
- O'lchov (jonli, 40 suhbat — namuna KICHIK, natijalar ko'paygach qayta o'lchang): ariza kuni chaqirilgan 24 dan 13 keldi, 3 kundan keyin 8 dan 1;
  shartga rozi 16 dan 9, javobsiz 23 dan 8; tajriba kelishni belgilamadi (1+ yil 25 dan 10, kam 15 dan 7).
- Jonli bazada sinab hisoblandi: 1245 ochiq ariza -> 277 / 450 / 518; baza 1606 kishi, o'qish + tartib ~0,7 s.

**Tartib hamma joyda bir xil:** `candidateSearch.search/page` endi `fitScore` (AI bahosi) bilan emas, `rank.orderBase` bilan — bot, HR yordamchi, vakansiyadan
"Mos nomzodlar" va "Umumiy baza".
**Umumiy baza** (Nomzodlar tepasidagi ikki tugma): `POST /api/ma/search {base:true}` — lavozimsiz ham ochiladi; shu mijozga ariza berganlar va tanlovdagilar
chiqmaydi; ism/telefon yashirin, "hh" yozilmaydi. Chaqirish: botda bo'lsa — mijozning shu lavozimdagi ochiq vakansiyasiga (bir nechta bo'lsa so'raladi,
yo'q bo'lsa — "Vakansiya ochish"); botda bo'lmasa — "HR orqali bog'lanish" (tanlov).
**Karta:** ixcham qator (78b87cb) o'rniga avvalgi katta karta + "O'qishi". Sukut tartibi — "Eng moslari" ("Eng yangilari" — Filtr'da).

Test: `test/rank.test.js` (10). Lokalda bosib chiqildi (tungi rejim ham); **Telegramda HALI SINALMAGAN**.

## Xaritada hudud, km va mijoz savoli (2026-12-22)

**Nega.** Anas: "juda uzoq, juda yaqin degan savolga aniq raqamlar bilan javob olamiz" va "mijozda nomzodga nisbatan savol paydo bo'lsa-chi,
unda nima qiladi?". Ilgari nomzoddan faqat tuman va "yo'l qancha vaqt oladi" (taxmin) bor edi; kartada esa savol berish yo'li yo'q edi.

**Xarita va km** (`services/distance.js`, `th-map.js pick`).
- Doira (~700 m) ekran o'rtasida turadi, xarita suriladi. Anketada tuman savolidan keyin (ixtiyoriy, "Keyinroq" bor; xarita yuklanmasa anketa davom etadi),
  kabinetda profil qatori va ish o'rinlaridagi taklif, botda "yo'l qancha" savolida "Xaritada belgilash" (saqlangach savol o'zi yopiladi — `prescreen.homeSaved`).
- `Candidate.home` ~100 m aniqlikda. Mijozga faqat butun km chiqadi, nuqta emas. Masofa to'g'ri chiziqda, ekranda shunday yozilgan.
- Ish joyi: vakansiya nuqtasi -> joyida yozilgan filial(lar) -> (joy "Toshkent" yoki bo'sh bo'lsa) eng yaqin filial. Yozilgan filiallardan bittasi ham
  xaritada bo'lmasa km CHIQMAYDI (Tarnov 5 filial, xaritada 1 tasi — boshqa filialdan o'lchangan raqam yolg'on bo'lardi). Nuqta yo'q, nomzod esa belgilagan bo'lsa — kartada "Ish joyingizni xaritada belgilang".
- Tartibda (`rank`): 7 km gacha ✓, 15 km dan uzoq ✕, orasi faqat raqam. Aniq km "yo'lim 1 soat" javobidan ustun. Ikkala nuqta bo'lsa botda yo'l so'ralmaydi (`screen.geoPre`).

**Savol berish** (`services/ask.js`, `models/Ask`).
- Mijoz tayyor savolni tanlaydi (kartada javobi borlari chiqmaydi) yoki o'zi yozadi -> bot nomzoddan so'raydi -> javob kartaga va mijoz Telegramiga keladi. Bepul, kontakt yopiq.
- Ikkala tomonda telefon, @username, havola va nomzod ismi yashiriladi. Nomzodga mijoz nomi aytilmaydi.
- Javob hisoblanadi: "Javob berish" dan keyin 30 daqiqa, savolga reply, yoki savoldan keyin 1 soat ichidagi gap ("?" bilan tugasa — botga savol, javob emas).
- Chegara: javobsiz 2 ta, haftada 5 ta (bir nomzodga), kuniga 20 ta (bir mijozdan). Nomzodda javobsiz 3 ta bo'lsa yoki u botda bo'lmasa (hh) — savol HR suhbatiga tushadi.
- Rad etilgan variant: savol uchun kontaktni ochish — kredit bekorga yechilardi, mijoz esa platformani chetlab o'tardi.

**Tekshirishda topilgan xatolar:** `/applications` keshi yangi javobni 5 daqiqa ko'rsatmasdi; ruscha "На собеседование" ekrandan chiqib ketardi; anketada tuman
almashtirilganda eski nuqta qolardi (ikki so'rov bir vaqtda yozardi).
**Holat:** testlar (`test/askdistance.test.js`) va lokal sinov o'tgan. Haqiqiy Telegramda SINALMAGAN. 2026-12-22 da 35 ochiq vakansiyadan 6 tasida nuqta bor.

## 2026-12-22 — Ish joyi va suhbat joyi alohida

Anas: nomzodlar suhbatga ofisga (Sebzor) chaqiriladi, xabarda faqat shu manzil bo'lgani uchun "ish ham shu yerda" deb o'ylab,
uzoq ekan deb kelmaydi — HR esa uni Sergeli filialiga olmoqchi edi. Bazada: Tarnovning hamma taklifida faqat "Tarnov Sebzor",
37 kelmagan / 17 kelgan (sababi FAQAT shu ekani isbotlanmagan).
- Qoida yagona: `services/workPlace.js` (`resolve`, `options`, `lines`); `Interview.workName/workKind`.
- Mijoz oynasi: birinchi savol "Qayerda ishlaydi?" (vakansiya joylari + filiallar + "Boshqa filial" + "Suhbatda kelishamiz"), yonida nomzod
  tumani. Tanlaydigan narsa bo'lmasa savol chiqmaydi; "Suhbatda kelishamiz" faqat vakansiya bir nechta filialga bo'lsa. "Qaysi filialda?" -> "Suhbat qayerda bo'ladi?" (ikki ma'noli edi).
- Nomzodga hamma xabarda (taklif, tasdiq, eslatma) va kabinetda: "Ish joyi: ..." va "Suhbat joyi: ... — bu yerga faqat suhbatga kelasiz";
  xarita pini nomi — "suhbat joyi". HR xabari va bot yordamchisi ham biladi.
- Tanlanmasa vakansiyadan: bitta filial — o'sha; bir nechta — ro'yxat, "qaysi biri ekanini suhbatda kelishasiz". Tuman nomidan "boshqa joy" deb
  xulosa qilinmaydi (suhbat manzili o'sha tumanda bo'lishi mumkin). Eski suhbatlar matni o'zgarmaydi.
- Panel (tashqi, muqova, tanlov) suhbat belgilaganda ish joyi vakansiyadan olinadi — alohida tanlov u yerda yo'q.

## 2026-12-22 — Suhbat taklifi: botda qisqa xabar, to'liq taklif Mini App'da

Anas: botga qisqa, jalb qiluvchi xabar borsin, nomzodni Mini App'ga olib kirsin, tushuntirish o'sha yerda bo'lsin.
4–6-dekabrdagi "teaser" javob ulushini 55% -> 27% ga tushirgan edi (vaqt ko'rinmasdi) — shuning uchun:
- Xabar (`interviews.inviteView`): kim, qachon (birinchi qatorda), lavozim · maosh, ish joyi; bitta tugma [Taklifni ochish] ->
  `profil.html?iv=<id>`. `Interview.viaApp`. APP_URL https bo'lmasa — eskicha to'liq xabar.
- Zaxira: 2 soatda javob yo'q (kunduzi) — "Boraman / Bora olmayman" (yoki vaqt tugmalari) bilan to'liq xabar botning o'zida.
- Sahifa (`profil.html openInvite`, `GET /api/cand/interviews/:id` — ochilganda `seenAt`): vaqt yoki vaqt tanlash, ish joyi, suhbat joyi + xarita,
  shartlar (`vacDetails` — vakansiya sahifasi bilan bitta), savol yozish. Rad: "Boshqa vaqt kerak" / "Umuman bormayman". Eskirgan taklif — "Ochiq ishlar".
- Qabul qilinganda vaqt, manzil va xarita pini botga ham boradi (`accepted`), bir marta.
- Agentlik o'zi belgilagan suhbat (`agencySchedule`, telefonda kelishilgan) — eskicha to'liq xabar.
- O'lchash kerak: 1–2 haftadan keyin `viaApp` takliflarda `seenAt` va javob ulushi, avvalgisi bilan. Tushsa — to'liq xabarga qaytish.
- Telegramda HALI SINALMAGAN. Test: `test/ivinvite.test.js`, `test/workplace.test.js`.

## 2026-12-22 — Botning birinchi ekrani: ishlar Mini App'da, anketasiz

Anas: "hamma vakansiya ko'rinmayapti; «Mosi yo'q — anketa qoldiraman»ni tushunmayapti; mini-appga ko'chirsak-chi?"
O'lchov (14 kun, botga kirgan 588 kishi): lavozim tugmasi 545, anketani ochgan 474, tugatgan 408, ariza 361 (61%).
Tugmalar ishlayapti — shuning uchun OLIB TASHLANMADI, faqat Mini App'ni ochadigan bo'ldi.
- Bot (`firstTouch.candidatePick`): [Barcha ishlar · N] -> `profil.html?go=jobs`, lavozimlar -> `&role=`. "Mosi yo'q" tugmasi yo'q.
  APP_URL https bo'lmasa — eski `ft:c:` tugmalar (eski xabarlarda ham ishlaydi).
- MEHMON rejimi (`routes/candidate guestGuard`, `profil.html GUEST`): anketasi yo'q odam /me, /vacancies, /view, /look, /start ga kira oladi,
  qolgani 403. Oldin u kabinetda "Profil topilmadi" ko'rardi, bot esa "maoshi va manzilini ko'rsataman" derdi.
- Ariza: `POST /api/cand/vacancies/:id/start` (`form` | `voice`; `any` — ishsiz umumiy anketa) -> `survey.openForVacancy`: botda ochilgan
  bo'sh yozuvning o'zi shu ishga bog'lanadi (kanal saqlanadi), anketa tugagach ariza o'zi ketadi.
- Ro'yxat oxirida "Mos ish topilmadimi?" -> anketa. Til tugmasi sarlavhada (mehmon uchun).
- `vacancyRefresh`: mijoz botga ulanmagan bo'lsa (Tarnov!) "hali ochiqmi?" savoli agentlik adminiga boradi — ilgari hech kimga bormay,
  vakansiya 14 kundan keyin jim yashirinardi (Zal menejeri shunday yo'qolgan).
- O'lchash kerak (1 haftadan keyin): kirganlardan ariza berganlar ulushi, asos 61%; yangi hodisa `look`. Tushsa — `ft:c:` ga qaytish (`candidatePick`da `app`).
- Telegramda HALI SINALMAGAN. Test: `test/guestjobs.test.js`.

## Ish beruvchiga eski va'dalar olib tashlandi (2026-12-23)

Bolo Hovuz taklifini tayyorlashda topildi: botdagi ish beruvchi birinchi ekrani, tanishuv xabari, `/maosh.html` va sinov
xabari hali ESKI modelni va'da qilardi ("48 soatda 3 ta tekshirilgan nomzod", "3 ta bepul kontakt", "30 kun ichida ketsa").
Amalda 2026-12-15 dan: 1 ta bepul nomzod (7 kun), kelmasa qaytadi, 3 kun kafolat (shef-povar, menejer — 2 hafta).
Matnlar uz/ru moslandi (`ft.ePoints`, `ft.eTrial`, `ft.eTrialOk`, `pl.trialOk`, `mp.ctaP`, `bot.empHello`), lug'at v=53.
Muddat va'dasi ("48 soatda") ATAYLAB yo'q: ofitsiantda 5-ariza mediana 26 soat, lekin oshpaz/menejerda bunday emas.
Shu bilan: "Suhbatlar" kartasida "Keldi" bosilgandan keyin ham "Natijani belgilang" turardi — endi "Suhbatga keldi" (`ivs.came`).

## Pul modeli o'zgardi: kredit chaqirganda, olinmasa qaytadi, telefon ishga olganda (2026-12-23)

Anas (so'zma-so'z): "Mijoz suhbatga chaqiradi, kredit yechiladi, unga ism, familiyasi ko'rsatiladi, faqat raqami ko'rsatilmaydi. Keyin nomzod
suhbatga keladi. Agar ishga qabul qilinmasa, kredit qaytadi. Agar qabul qilinsa, qaytmaydi. Undan keyin 3 kunlik kafolat, 3 kun ishlagandan keyin bitim yopiladi."
15-dekabrdagi "kredit nomzod qabul qilganda; mijoz olmasa qaytmaydi" qoidasi BEKOR.
- `interviews.offer` -> `chargeNow`: kredit yechilmasa taklif o'chiriladi. `chargeDeferred` — faqat deploydan oldin yuborilgan, hali yechilmagan takliflar uchun.
- Telefon: `items.phoneClosed`; qoida yagona — `contactView.phoneOpen` (chaqirilgan, telefon faqat `hired`da). Eski ochilgan kontaktlarda telefon ochiq qoladi.
  Bot xabarlari, kabinet, rezyume matni va chat (`chat.post` — `hideContacts`) shunga bo'ysunadi. Suhbatgacha aloqa — ilovadagi chat.
- Qaytish: `shortlist.giveBack` (atomik, bir marta). Rozi bo'lmadi, kelmadi, mijoz bekor qildi, "Mos kelmadi" (har sabab), 3 kun ichida "xato belgilangan".
  Qaytgan nomzodni qayta chaqirish yana yechadi (jurnalda `recharge` / `recharge_back`); "kelmadi"dan keyin "Ishga oldim" — kredit yana yechiladi.
- Suiiste'mol: "olmadim" deyilgan nomzoddan ham 3 kundan keyin "ishga olishdimi?" so'raladi; "ha" — adminga 🚩, pul avtomatik YECHILMAYDI.
- "Kontaktni ochish" tugmasi va yo'li yopildi (Mini App, panel). Botda yo'q nomzodda ham "Suhbatga chaqirish" — HR qo'ng'iroq qilib kelishadi.
- Menejer/top xodim bitimi "boshqacharoq bo'ladi" (Anas) — hali aniqlanmagan, hozircha faqat 14 kunlik kafolat bilan farq qiladi.
- Oferta (loyiha) 23-dekabr tahriri shu qoidaga moslandi.

**HR yordamchi:** "ofitsiant kerak, kechqurunga" — nomzodlar, ketidan shu gapdan TAYYOR vakansiya kartasi (`POST /api/ma/hr/draft`, saqlash faqat "Joylash";
shu lavozimda ochiq vakansiya bo'lsa taklif qilinmaydi). Boshqa lavozim so'ralganda eski hudud tashlanadi (gapda aytilmagan bo'lsa).
Lokal bosib chiqishda topilgan xatolar: karta chiqqanda nomzodlar ro'yxati 0 balandlikka siqilib yo'qolardi; javob kutilayotgan nomzodda
"Vaqtni o'zgartirish" yo'qolardi; mijozga "Sabab: refund.client_cancel" xom kalit borardi (testi bor).
Telegramda HALI SINALMAGAN. Test: `test/interviews-deferred.test.js`, `test/miniapp-invite.test.js`, `test/hrassistant.test.js`.

## Anketa rasm qadamida uzilishi (2026-12-23)

**Shikoyat (Anas):** "Anketa oxirigacha bormayapti, rasm tashlayman desam ilovadan chiqib ketyapti."
**O'lchov (jonli baza, 14 kun):** javob berishni boshlab to'xtaganlar ichida eng ko'pi rasm qadamida — 29 kishi (5 tasi keyin
boshqa anketani tugatgan). Yangilanish aybdor emas: o'sha soatda 14 kishi rasm bilan tugatgan.
**Ehtimoliy sabab** (qurilmada takrorlanmagan): `<input type=file>` tizim galereyasi/kamerasini ochadi, Telegram orqa fonga
o'tadi va xotirasi kam Android uni yopadi. Qaytganda kirish ekrani chiqardi — "boshidan" degandek.
**Rad etildi:** rasmni bot chatiga yuborish (Anas: "nimaga bot chatga, ichida bo'lsin").
**Qilindi:**
- `public/js/th-cam.js` — selfi kamerasi SAHIFA ICHIDA (getUserMedia, 3:4, 800px). Androidda va bir marta galereyaga chiqib
  rasmsiz qaytgan odamda (`SurveyResponse.photoTryAt`, `POST /api/anketa/:rid/photo-try`) birinchi tugma. Ochilmasa — tizim kamerasi.
  Galereya baribir tizim oynasi — ilova ichida ochib bo'lmaydi.
- Yarmida chiqqan odam kirish ekranisiz, to'xtagan savolidan davom etadi. Pastga surganda anketa yopilmaydi.
- Rasm yuklash: 3 marta urinadi, "Rasm yuklanmoqda…", bo'lmasa rasm saqlanib "Qayta yuborish".
- So'rov chegarasi (anketa va nomzod kabineti) IP emas, ODAM bo'yicha — `tgInitData.limitKey`: bitta operator IP'sidagi odamlar
  bir-birini to'sib, "Internet bilan muammo" chiqarishi mumkin edi.
**Tekshirildi:** lokal brauzerda (soxta kamera) — kamera, 9000×12000 rasm, ruxsat berilmagan, uzilgan internet; `test/anketaphoto.test.js`.
**Haqiqiy telefonda SINALMAGAN.** O'lchash: `photoTryAt` bor, `photo` bo'sh, `photoOs` bo'yicha.

## «Sahna» dizayni — nomzod tomoni (2026-12-23)

**Anas:** «Platforma zerikarli bo'lib qolgan, videoda qilgan dizaynlaring zo'r chiqqan… hamma yoqda», kartada lavozim ko'rinsin.
**Qilindi (profil.html, anketa.html):**
- `public/css/th-sahna.css` — yangi ko'rinish: tepada tungi binafsha sahna va ufq, ustida oq kartalar. Binafsha — asosiy raqam va
  tanlov, to'q sariq — FAQAT asosiy harakat va "Sizga mos", kartada bitta katta yozuv. Sahifa ichidagi eski uslubni ustidan yozadi,
  shuning uchun har selektorda `:root` uch marta; CSS nesting va color-mix yo'q (eski WebView).
- `public/js/th-roles.js` — `thRoles.neon(k)`: har lavozimning ikonkasi va neon rangi bitta joyda (RC_IC, RC_TINT, VS_DARK, ROLE_EMOJI olib tashlandi).
- `stage()` — tungi sahna balandligi (`--st`) sahifadagi birinchi to'q sarlavhagacha o'lchanadi: matn binafsha fonga tushib qolmasin.
- Ish kartasi (`JOB_CARD`, `.jcard`): lavozim, restoran, katta maosh, hudud + km, grafik, nega mos. Eski `.jc2` qoidalari o'chirildi.
- Maosh qisqa ("3,5–5 mln so'm oyiga") — `salBig`; ariza oynasida to'liq raqam qoldi.
- Xarita doirasi rangi `--thp-ring` (th-map.js); berilmasa eski ko'k.
**O'zgarmagan:** server, matnlar, tartib, tugmalar vazifasi. miniapp.html — keyingi bosqich.
**Tekshirildi (lokal):** uz/ru, kunduzgi/tungi, 320–393 px, Android belgisi, mehmon rejimi, anketaning hamma savoli; to'liq test 527/527.
**Jonli: b758839, 2026-12-23 21:00** (fayllar repo bilan bir xil, Mini App API kirishsiz 401). Anas jonli chiqqach tasdiqladi: «Zo'r, joyida».

## «Sahna» dizayni — restoran ilovasi (2026-12-23)

**Anas:** «"Bugun" paneli eskicha qolib ketibdi… mukammal, professional, zamonaviy qilib ber»; «nomzodlarni reels kabi ko'rish juda xunuk,
bizning uslubimiz emas; bo'limga kirganda o'zi ochilib ketmasin, mijoz tanlasagina».
**Qilindi (miniapp.html, `public/css/th-sahna-m.css`):**
- Ranglar, tungi sahna, neon lavozim belgisi — nomzod tomoni bilan bitta manbadan. `body[data-pg]`, `stage()` — sahna balandligi (`--st`).
- Bugun: uchta raqam (`glanceHtml`), «Kim kerak?» (`sxEntryHtml`), natijasi so'ralgan suhbat (`ivRow3`), navbatdagi suhbat — chipta
  (`nextIvHtml`), yangi arizalar yonga suriladi (`railCard`), vakansiyalar bo'yicha bo'lingan chiziq (`vacProgressHtml`).
- Nomzod kartasi `rcHtml` -> `.rz` (lavozim har doim ustida, `roleChip`), vakansiya kartasi `.vj` (katta maosh, `salBig` — profil.html bilan bir xil qoida).
- Kartalar (`mqDraw`, `.mc-*`): qaytadan yasaldi — tungi sahnada bitta oq karta. FAQAT «Kartalar» tugmasi bilan ochiladi; `th_mq_view`
  (eslab qolish) va avtomatik ochilish olib tashlandi — 2026-12-10 dagi qaror bekor.
- Yashil/ko'k tugmalar yo'q: «Keldi» — binafsha, chaqirish / ishga olish — to'q sariq.
**O'zgarmagan:** server, tugmalar vazifasi, tartib qoidalari.
**Tekshirildi (lokal):** uz/ru, kunduzgi/tungi, 320–393 px, Android belgisi; kartalarda surish, rad etish, chaqirish, to'liq rezyume, orqaga.
To'liq test 527/527.
**Jonli: b758839, 2026-12-23 21:00** (fayllar repo bilan bir xil, Mini App API kirishsiz 401). Anas jonli chiqqach tasdiqladi: «Zo'r, joyida».

## Rezyumeda ish joylari tushunarli va qisqa (2026-12-24)

Anas: «ishlagan joyi ko'rimsiz, Headhunter'da tushunarli»; katta kartali variantga — «juda uzun, telefonda qiyin; yoshi, qayerda turishi,
talaba emasligi, til bilishi tepada bo'lsin». O'lchov (jonli, 814 ish joyi yozuvi): nima ish qilgani 1%, yili ~0%.

- **Anketa va kabinet** (`anketa.html`, `profil.html`): joy → lavozim → muddat dan keyin bitta qadam: qaysi yilgacha (bir bosish). Matnlar bitta
  joyda: `th-i18n.js` `workEnds`, `endText`. "Nima ish qilgansiz" qadami qurilib, chiqarilmasdan olib tashlandi — Anas: «ko'k yoqaga ortiqcha».
- **Saqlash**: `workRaw.end` → `workHistory.end` (`survey.cleanWork`, `workToHistory`). Serverda IXTIYORIY: ochiq turgan eski sahifa javobi
  yo'qolmaydi; noto'g'ri qiymat tashlanadi.
- **Restoran ilovasi**: tepada yosh, joy, tajriba; talabami va rus tili darajasi (`matchScore.rusOf`, `rawText` mijozga chiqmaydi); ish joylari
  ikki qisqa qatordan; smena va maosh pastda. Suhbat bosqichida avval holat, keyin ish joylari.
- Eski nomzodlarda yil yo'q — taxmin yozilmaydi, bo'sh turadi; kabinetda "Qaysi yilgacha? Qo'shing" deb chiqadi.

## HR paneli: nomzodlar sahifasi — ro'yxat va rezyume (2026-12-25, JONLI: `3efa90b`, Anas: «Ha, chiqar»)
- `public/hr/tanlash.js`: vakansiya ichida chapda ro'yxat, o'ngda tanlangan odamning rezyumesi, pastida javob tugmalari. Hech kim o'zi ochilmaydi: birinchisini ham, javobdan keyingisini ham rekruter ochadi («Keyingi nomzod» yoki pastga tugmasi).
- Ro'yxat guruhlangan: qaror kutayotganlar, shartga rozi, javob bermagan, rozi emas, boshqa ishga chaqirilgan, chaqirib bo'lmaydigan. Yashash joyi tartibga ta'sir qilmaydi. Ko'rilgan odamning ismi ingichka.
- Tez vaqt (`tezV`): eng yaqin bo'sh soat va keyingi yarim kun, band vaqt taklif qilinmaydi. Manzil tugmalar ostida ko'rinadi.
- Yo'l chizig'i (`yolB`) o'rniga bitta qator: shartlar va bosqichlar (`vakQ`). Kartali ko'rinish qoldi, tanlov brauzerda saqlanadi (`hrKor`).
- «Bekor qilish» xabari ro'yxat pastida: javob tugmalarini yopmasin.

## TalentHub HR — kompyuter uchun panel (2026-12-24)

**Anas:** yirik kompaniyalarning HR bo'limiga sotiladigan web panel; asosiy ish — ishga qabul, asosiy daromad — TalentHub nomzodlari;
telefondagi ilova mantig'i shu yerda ham bo'lsin, lekin kompyuterga moslangan; chap menyu yo'q, yozuv kam, rasmiy o'zbekcha.
Ko'rinish (shahar -> bino -> xona) namunada tasdiqlangan: «Ha, davom et».

**Kirish.** `/hr.html`: QR yoki havola -> bot ekrandagi ikki xonali raqamni so'raydi (`hrLogin.js`, `HrSession`: cookie `hr`, bazada faqat xesh).
Faqat `Client.hr.on` yoqilgan kompaniya (`PATCH /api/clients/:id {hrOn}`, agentlik yoqadi). A'zolik va `hr.on` HAR so'rovda tekshiriladi:
jamoadan chiqarilgan odam darhol chiqib ketadi. `/api/ma/*` ga ham shu cookie o'tadi, faqat `X-TH-HR: 1` sarlavhasi bilan (boshqa saytdan so'rov kelmasin).

**Rollar.** HR rahbari (asosiy hisob yoki `tgTeam.role` 'hr') hammasini ko'radi; rekruter faqat o'z so'rovlarini (server 403 beradi).

**Yo'l.** So'rov (`HrRequest`) -> HR rahbari tasdiqlaydi va rekruterni tanlaydi -> oddiy vakansiya ochiladi (`Vacancy.placeId`, `hr.owner/due/log`) ->
nomzodlar uch manbadan: TalentHub, «Sizga yozganlar», «O'z bazangiz» -> chaqirish -> keldi -> ishga olish (bugun/ertaga/indin) -> birinchi kuni chiqdimi.
Chaqirish, natija, rad, kredit — ilovadagi bilan BITTA xizmat (`/api/ma/*`, `interviews`, `shortlist`), panelda alohida qoida yozilmagan.

**Kimning nomzodi.** `v_<id>_hr` havolasi bilan kelgan odam — kompaniyaniki (`Application.src 'own'`): bepul, ismi va telefoni ochiq.
Avval TalentHub orqali kelgan yoki taklif qilingan odam TalentHub nomzodi bo'lib qoladi (havola bilan kreditni chetlab bo'lmaydi).
TalentHub nomzodi: chaqirilganda 1 kredit, ismi ochiladi; telefoni ishga olinganda. «Kredit qaytadi» yozuvi faqat jurnaldan (`credits.paidKeys`).

**Panel** (`public/hr/`): `mantiq.js` — qoidalar va hisob, `aloqa.js` — server bilan aloqa (amal 7 soniya «Bekor qilish» oynasida turadi, keyin ketma-ket
yuboriladi; sahifa yopilsa darhol ketadi), `shahar.js` — WebGL shahar, `rasm/` — Blender xonalari. Rasmi yo'q nomzodga siluet, birovning yuzi qo'yilmaydi.

**Tekshirildi (lokal, sinov bazasi):** `test/hrPanel.test.js` + to'liq test 536/536; brauzerda haqiqiy bosishlar — kirish, chaqirish, bekor qilish, keldi,
ishga olish, chiqmadi (kredit qaytdi), rad/qaytarish, savol, so'rov yuborish/tasdiqlash/qaytarish/o'zgartirish, jamoa havolasi, maqsadlar; 1366, 1600, 1920 px.
**Yoqish (2026-12-24):** admin panel → Mijozlar → «⋯» → TalentHub HR (yoki Tahrirlash oynasida). Faqat Telegramga ulangan, faol kompaniyaga;
yoqilganda bot HR rahbarlariga havolani yuboradi (`hr.welcome`, bir marta), yetmasa panel aytadi. O'chirilsa kirish darhol yopiladi, ma'lumot qoladi.
Yangi kompaniyada birinchi qadam — filial qo'shish.
**Kredit sotib olish (2026-12-24):** `public/hr/hisob.js`. Paket, narx, buyurtma va tasdiq — Mini App bilan BITTA yo'l (`data/plans`, `/api/ma/plans`,
`/api/ma/orders`, `billing.activate`), panelda faqat ko'rinishi. Paket bino bo'lib chiqadi, derazasi — nomzod; bo'sh o'rinlarga yetadigan eng kichik paket
tanlab qo'yiladi (olinmagan nomzodning krediti qaytadi, shuning uchun bitta o'ringa bitta kredit). Kredit tugaganda «Chaqirish» shu oynani ochadi.
To'lash faqat HR rahbariga (`hr.canPay`, `miniapp.payGuard`: buyurtma, bekor, sinov, karta — Mini App'da ham); rekruter «Rahbarga aytish» bosadi
(`/api/hr/credits/ask`, kuniga bir marta). Tarix — `/api/hr/credits`. `bill.low` matnidan 2026-12-15 da bekor bo'lgan «15 nomzod kafolati» olib tashlandi. **Jonliga CHIQMAGAN** (`talenthub-hr` tarmog'i).

### Filial rahbari — Telegramda (2026-12-24)

Filial rahbari kompyuterga o'tirmaydi: `services/hrBranch.js`, sahifa `/filial.html`, API `/api/filial/*` (Telegram initData).

- **Alohida ro'yxat `Client.tgBranch`, `tgTeam` EMAS.** `tgTeam` dagi odam `Client.chatQ` orqali butun kompaniyani ko'radi (kredit, hamma nomzod).
  Filial rahbari faqat o'z filialini ko'radi: telefon, kredit va maosh uning sahifasiga umuman yuborilmaydi.
- **Havola** `fil_<token>` (`Client.hr.invites`): filialga bog'langan, bir martalik, 14 kun; bir nechtasi birga amal qiladi (har filialga bittadan).
  HR rahbari yoki rekruter o'zi bosib ko'rsa — roli o'zgarmaydi, havola kuymaydi.
- **So'rov**: lavozim, nechta, nega, ish vaqti, qachongacha. Maosh so'ralmaydi — HR rahbari tasdiqlashda qo'yadi (maoshsiz tasdiqlanmaydi).
  Xuddi shu lavozimga ko'rilmagan so'rov bo'lsa, ikkinchisi ochilmaydi; ko'rilmaganini o'zi bekor qila oladi.
- **Suhbat**: 24 soat ichidagilar bitta xabarda aytiladi, bekor bo'lsa ham. «Keldimi?» filial rahbaridan so'raladi; u javob bermasa ertasiga
  kompaniya rahbaridan (`interviews.tick`, 7-qadam). Keyin «Sizga yoqdimi?» (`Interview.brSay`) — faqat fikr, ishga olishni HR hal qiladi.
- **Birinchi ish kuni** soat 18 da «chiqdimi?»; «chiqmadi» qayta so'raladi, keyin `shortlist.undoHire` (o'rin bo'shaydi, kredit umumiy qoida bilan).
- Tekshirildi: `test/hrBranch.test.js`, to'liq test 543/543, brauzerda telefon va panel bosishlari. Haqiqiy Telegramda sinalmagan.

**TalentHub HR jonli: fc4ee4b, 2026-12-24 18:50** (Anas: «Ha, chiqar»). CI 545/545. Jonli tekshirildi: `/hr.html` kirish sahifasi va QR brauzerda,
statik fayllar 200, `/api/hr/state`, `/api/filial/state`, `/api/ma/plans` kirishsiz 401, bot navbati 0. Hech qaysi kompaniyada yoqilmagan (`hr.on` = 0).
Haqiqiy Telegram, haqiqiy kompaniya va haqiqiy to'lov bilan HALI SINALMAGAN. Eslatma: botdagi sinov rejimi (`tm:candidate`) Tarnov'ni Telegramdan uzib
turadi — yoqishdan oldin «haqiqiy mijoz» rejimiga o'tish kerak. Manzil hali vaqtinchalik trycloudflare — mijozga sotishdan oldin doimiy domen kerak.

### HR paneli: So'rovlar — navbat, kitob safning o'zida (2026-12-25, Anas: «Yangisini chiqar»)
- `navbat.js`: har ochiq so'rov oldida javob kutayotganlar surati bilan saf turadi. Bosilsa sahifa almashmaydi (`#/sorovlar/<id>`): kamera yaqinlashadi, oldingi surat kitob muqovasiga aylanadi. Varaqlasa saf yuradi, saralasa qisqaradi.
- Yangi so'rov tasdiqlashga (`devor.js`), to'xtatilgani va to'lgani filial sahifasiga ochiladi. Tor oyna yoki WebGL2 yo'q bo'lsa avvalgi sahifalar.
- Bir odam bir nechta ishga yozgan bo'lsa, old 8 qatorda yuzi takrorlanmaydi («N kun» yozuvi baribir eng uzoq kutganniki).
- Suratlar oltitadan, oldingilari birinchi yuklanadi (`rasmO`): Tarnovda bir kirishda ~170 ta surat, ~11 MB.
- Kitobda: bir bosishda chaqirish yoki rad etish, saralangan hammasiga birdan javob.

### HR paneli: har bo'limning o'z ko'rinishi (2026-12-25, JONLI: `705294a`, Anas: «Ha, chiqar»)
- Nomzodlar — jurnal (`jurnal.js`): muqova, chap betda portret, o'ngda rezyume, varaq ag'dariladi. Suhbatlar — osmon (`osmon.js`), So'rovlar — kartalar devori (`devor.js`), Natijalar — iplar (`ip.js`). Umumiy qismi `dunyo.js`, `dunyo.css`.
- Oyna tor (≤1000 px yoki balandligi ≤560) bo'lsa avvalgi sahifalar ishlaydi; WebGL2 ochilmasa osmon, devor va iplar ham avvalgisiga qaytadi.
- `mantiq.js` `yol`: davrda yozgan YOKI ishga chiqqanlar; ishga chiqib ketganlar «keyin ketgan» bo'lib alohida.
- Varaq ag'darilayotganda `chiz()` kutadi (45 s lik yangilanish varaqni o'chirib yuborardi).

### HR paneli: xarita bo'sh ochilardi, qotardi (2026-12-25, JONLI: `ccabbd0`, Anas: «Ha, chiqar»)

- **Bo'sh xarita:** Tarnovga uzoqroq filiallar (Sergeli, Istirohat, Keles) qo'shilgach, kamera hisobi (`shahar.js` `sig1`) orqada qolgan filialni «−9999» deb o'rtachaga qo'shib, xaritadan chiqib ketardi. Endi hamma filial sig'adigan eng yaqin masofa bo'linib qidiriladi. Sinov: 720 ta tasodifiy joylashuv (1–30 filial, 34 km gacha), hammasi ekranda; eski kodda ~30% yiqilardi.
- **Qotish:** bitta kadr Iris Xe'da 28–50 ms edi. Endi: orqa devor va bir pikselga yetmaydigan uy chizilmaydi (`MAY`, `YIR`), tumandan narisi tashlanadi, bo'lak hisobi Worker'da (`ISH`), harakatda sifat darajasi video karta vaqtidan tanlanadi (`DAR`, `sifatG`), to'xtaganda to'liq sifat. G'ildirak mayin, qo'yib yuborilsa sirpanib to'xtaydi. O'lchov: surish va g'ildirakda 16,7 ms (60 kadr/s).
- Saboq: rAF oralig'i video karta sekinligini ko'rsatmasligi mumkin — `readPixels` bilan o'lchang. Xaritani YAQIN va UZOQ filiallar bilan sinang.

### HR paneli: «Suhbatlar» kuchaytirildi (2026-12-25, JONLI: `45beb26`, Anas: «Ha, chiqar»)

Sabab — Tarnov soni: «boraman» degan 33 kishidan 17 tasi kelgan, javob bermagan 32 tadan 4 tasi. Vaqt chizig'i qoldi, pastiga kunning ishlari qo'shildi (`public/hr/suhbat.js`).
- Guruhlar: keldi, qaror kutyapti / kelganini belgilang / javob bermagan / ertangi suhbatga javob bermagan (bugun ko'rinadi) / hali vaqt tanlamagan. Har biri shu joyda bosiladi.
- «Yana so'rash»: `POST /api/hr/interviews/ask {ids}` -> `interviews.reask`. Kunduzi 9–21, oxirgi xabardan 3 soat keyin, suhbatgacha 30 daqiqadan ko'p. Bot o'zi ham bir marta eslatadi (tick 2b), bu — qo'lda qo'shimchasi.
- «Odam chaqirish»: ish tanlanadi, 4–7 nomzod va eng yaqin bo'sh vaqt bilan bitta tugma; oyna yopilmaydi, keyingi odamga keyingi vaqt. Qoidasi eski `chaqir1` bilan bitta.
- «Odatda bunday 6 kishidan 2 tasi keladi»: kompaniyaning 180 kunlik tarixidan (`interviews.kelish`), kamida 20 suhbat va 5 kishi bo'lsa. Tarnovning o'tgan 8 kunida sinalgan: o'rtacha xato 0,64 kishi. «So'ralgan paytdagi holat» bo'yicha aniqroq hisob ham sinaldi, yaxshi chiqmadi (0,76).
- **Tuzatildi:** vaqtni o'zi tanlagan nomzod (`scheduled` + `confirmedAt`) panelda «javobi yo'q» edi. Endi `iv.ha`.

### HR paneli: 3D shahar «Filiallar» bo'limida (2026-12-25, JONLI: `a3d4d1e`, Anas: «Ha, chiqar»)

Anas: «Filiallar bo'limida menimcha shahar yaxshi ideya edi». `public/hr/shahar.js` (`S3`, WebGL2, kutubxonasiz): haqiqiy uylar, ko'chalar, suv (OSM plitkalari, `/api/hr/map/14/…`).
Uy balandligi OSM'da yo'q, maydonidan taxmin qilinadi. Bosh ekran, filial tepasi va «So'rovlar» surati BITTA tuvaldan (`mahalla()` 3D bo'lsa `S3.mahalla`).
- Filial bosilsa, kamera o'sha mahallaga boradi (0,65 s), keyin sahifa ochiladi. Sudrash — surish, g'ildirak — yaqinlashtirish, o'ng tugma — aylantirish.
- Tekis xarita (`xarita.js`) QOLDI: WebGL yo'q bo'lsa, kompyuter ulgurmasa (`sifat`), filiallar 38 km dan tarqoq bo'lsa yoki odam «Tekis xarita»ni bossa (`localStorage.hrTekis`).
- Yozuvlar (`pin3`): avval hammaning soni o'z joyida, joy bo'lsa nomi ham; kechikkan filial birinchi. 30 filialda ustma-ust tushmaydi.
- Kuch: butun Toshkent ~200 bo'lak, birinchi ochilishda ~4 MB (keyin brauzerda bir oy); Iris Xe'da 45–60 kadr/s. Tinch turganda chizmaydi, mashinalar faqat yaqinda yuradi.
- Xarita limiti 900 -> 3000/daq: 3D birinchi ochilishda ~200 bo'lak so'raydi, bitta ofisdan bir necha rekruter 429 olardi.

### HR paneli: saralash (2026-12-24, JONLI: `74271f2`, Anas: «Tuzatishlarni ham serverga chiqar»)

- Ro'yxat tepasida shartlar (`public/hr/saralash.js`, `FG`): yoshi, tajribasi, tili, ish vaqti, talabaligi. Ma'lumoti yo'q odam «Yozilmagan» ostida turadi. Yashash joyi shart emas.
- Bir nechtasini belgilab birdan: `POST /api/hr/bulk` {act: chaqir | rad | yashir, items: [[vakansiya, nomzod]]}. Chaqirish 30 kishigacha, qoidasi telefondagi bilan bitta (`miniapp.inviteApp/inviteBase`). Birida xato bo'lsa, qolgani davom etadi. Nomzodga bitta rad xabari, jamoaga bitta umumiy xabar.
- Bir odamning boshqa arizalari kartada va rezyumeda (`S.nAr`, `M.boshqa`). Rad etishda «Boshqa ishidan ham» belgisi bor, o'zi yoqilmaydi.
- `chq` (services/hr): chaqirib bo'lmaydigan ariza oldindan ko'rinadi. Tarnovda 1000 javobsiz arizadan 378 tasi shunday (347 tasi 14 kundan eski); ilgari rekruter buni faqat bosgandan keyin bilardi.
- **Tuzatildi (o'z tanqidimdan keyin):** tajriba aniq ish bo'yicha (`services/hr.lavOf`: l — platforma lavozimi, s — ranner, konditer, shef, rekruter va h.k.; `M.tajZ`): yaqin ish («Ofitsiant bo'lib ishlagan») alohida qator. Tarnovda salatchi 0 -> 8, rekruter 0 -> 2, ranner 114 -> 4. Mini App'dagi moslik (`matchScore`) hali eski hisobda.
  «Belgilash» faqat ekrandagilarni oladi, «Shartga mos hamma» faqat filtr yoqilganda; 5 kishidan ko'pini rad etish tasdiq oynasi bilan, bekor qilishga 20 soniya; 300 tadan ko'pi bo'lib yuboriladi. Suhbat manzili chaqirishda ko'rinadi va tanlanadi (`joyV/joyI`). «Arizasi» sharti: chaqirish mumkin / eskirgan. Filial va oqimdagi sonlar — odam, ariza emas. Birinchi nomzod 830 px dan 534 px ga ko'tarildi.
- Nomzod rasmlari alohida so'rov hisobida (900/daq): ro'yxat varaqlansa, ish amallari 429 bo'lib qolardi.

### HR paneli v5: xarita, Suhbatlar, filial ichi (2026-12-24)

Anas v4 dagi shahar va xonalarni «juda o'yinga o'xshab qoldi» dedi, namunadan keyin: «Xarita yoqdi. Bugun sahifasi ham yoqdi». `shahar.js`, `shahar-bosh.js`
o'chirildi, `qavat.js` -> `filial.js`. `hr/rasm/` QOLDI: uni filial rahbarining telefon sahifasi (`filial.html`) ishlatadi.

- **Filiallar (bosh sahifa)** — `public/hr/xarita.js`: haqiqiy ko'chalar, filial pinida bo'sh o'rin soni, nuqta — nomzod (TUMAN bo'yicha, uy manzili emas),
  o'ngda «Sizni kutyapti» navbati. Vakansiyada nomi bor, filiallar ro'yxatida yo'q joylar «xaritaga qo'shish» bo'lib taklif qilinadi.
- **Xarita manbasi** — OpenFreeMap (bepul, kalitsiz). Brauzer bizdan so'raydi (`/api/hr/map/:z/:x/:y`, `services/xarita.js` protobufni o'zi ochadi),
  filial manzili begonaga ketmaydi. Ekranda «OpenStreetMap» yozuvi SHART. Limiti alohida (900/daq): bitta ochilish 24–35 bo'lak so'raydi.
- **Suhbatlar** — `suhbat.js`: kun soatlar bo'yicha, bir vaqtdagilar alohida qatorda, natijasi yozilmagan eskilari tepada.
- **Filial ichi** — mahalla xaritasi, vakansiya o'z nomi bilan, yo'l: yozgan -> suhbat -> ishga olingan -> bo'sh o'rin. Ro'yxat boshida shartga rozi bo'lganlar.
- Tekshirildi: 549/549, brauzerda bosib (Tarnov'ga o'xshash 420 arizali sinov kompaniyasi, bo'sh kompaniya, rekruter, kredit sotib olish).
- **JONLI: `1c4ed40`, 2026-12-24 20:00** (Anas: «Ha, chiqar»), CI o'tdi. Jonli fayllar Tarnov holati bilan (ism va telefon yashirilib, faqat o'qib) brauzerda ochildi:
  13 vakansiya, 1257 ariza, 5 sahifa xatosiz; xarita serverda ochildi; API kirishsiz 401. Haqiqiy kirish bilan tugmalar jonlida BOSILMAGAN.
- Saboq: test baza papkalari (`%TEMP%/mongo-mem-*`) yiqilganda qolib ketadi va C: to'lsa HAMMA test «fassert» bilan yiqiladi — avval diskni tekshiring.

## TalentHub HR — ish joylari (2026-12-25)

Anas: sahnalar (xarita, osmon, saf) zo'r, lekin tugmalar va ichki oynalar begona uslubda, nomzod kartasi buzilgan. Fonlarga tegilmadi.
- **Uslub** — `public/hr/ish.css` (uslub.css va dunyo.css dan KEYIN ulanadi): to'q panel, har oynada bitta oq asosiy tugma, oq qog'oz faqat rezyumeda,
  to'q sariq faqat kechikish va shartga mos kelmaslik.
- **Nomzod oynasi** — `karta.js`. Buzilish sababi: `.rz` klassi ikki CSS faylda band edi; yangi klass nomini ikkalasidan ham qidiring.
- **Suhbatlar** — `iqQ`: bitta odam to'liq ma'lumoti bilan, javobdan keyin keyingisi chiqadi; kun va sabab panel ichida; «Ishga chiqdimi?» guruhi qo'shildi.
- **So'rov qo'shish** — `talab.js`: butun so'rov bitta gap, har so'zi bosiladi; mos odamlar soni kompaniyaning o'z arizalaridan hisoblanadi.
- Tekshirildi: 552/552, brauzerda 960–1920 px, Tarnov holati faqat o'qib, ism va telefon yashirilgan holda.
- Jonli: `a594665` (2026-12-25), 25 fayl serverdagi bilan bir xil. Chiqqandan keyin topildi: `kq` klassi kirish oynasi va kartalar devorida bir xil edi,
  kirish yozuvi sarlavhani yopib qo'ygan. Kirish oynasi endi `kir-iz` / `kir-son`.

## Bot /start ga jim qolishi (2026-12-25)

Anas: «bot ishlamayapti deyapti ko'pchilik», skrinshotda uchta /start javobsiz. Uchalasi ham serverga yetib kelgan.
- **Sabab** — ism 30 belgida `slice` bilan kesiladi; emoji yoki bezakli harf (𝑨) ikki bo'lakli, yarmi qolsa Telegram xabarni rad etadi:
  «text must be encoded in UTF-8». Rasmli ham, zaxira matnli ham bir xil yiqilardi. 30 kunda shunday 5 odam, 4 tasi hech narsa qila olmagan.
- **Tuzatish** — `services/telegram.js` `wholeJson`: yarim belgi har so'rovda bitta joyda olib tashlanadi. `sendScreen`: Telegram bezakli matnni 400 bilan
  rad etsa, o'sha matn bezaksiz ketadi. Test: `test/botIsm.test.js` (eski kodda 3 tasi yiqiladi).
- Tekshirildi va sog'lom: webhook, Telegram ulanishi (25 so'rovda 0 xato), Mini App manzili. Oddiy ismli odamlarning uzilishi har kungidek (8–9%).
- Ochiq: Gemini 503 bo'lsa nomzod javobni ~45 s kutadi; bot ovozi VoiceLab krediti tugagani uchun ketmaydi (matn ketadi).

## HR panel: olti bo'lim, bitta saralash oynasi, kesilmaydigan tugmalar (2026-12-25, `hr-bosqichlar`)

Anas jonli paneldan ikki surat yubordi: tugmalar pastga tushib qolgan, saralash noqulay, telefondagi ilovada kelishilgan mantiq yo'q. Avvalgi bot tuzatishi (`6ede8fb`) shu kuni jonliga chiqqan.
- Sabablar: `.dn{min-height:600px}` va qat'iy balandlikdagi qaror paneli past ekranda tugmalarni kesgan; «suhbatda» deb jarayondagi, suhbatdagi va kelmagan odam bitta sanalgan; saralash soniga arizasi eskirganlar qo'shilgan (252 dan 204 chiqqan).
- Bo'limlar endi telefondagidek: Yangi, Jarayonda, Suhbatlar, Qayta ishlash, Ishga olindi, Rad etilganlar. Qoida `M.bosqich` va `M.nega` da (`mantiq.js`), `miniapp.html` dagi `slSeg`/`rwWhy` bilan bir xilligini test tekshiradi. Holatga `iv.sb`, `iv.esk` qo'shildi.
- Har holatda bitta savol va bitta asosiy tugma (`javobQ`). Yangi amal: boshqa ishga o'tkazish (mavjud `/api/ma/applications/:id/move`).
- Saralash: hamma shart va tartib bitta oynada, sonlari darhol, tanlangani ro'yxat tepasida, bittalab olib tashlanadi.
- Rezyume: asosiy ma'lumot surat ostida, o'ng betda tajriba va javob. Yo'l-yo'lakay: xarita tugmalari past ekranda panelni yopardi, soat belgisi yonidagi odam bosilmasdi.
- Tekshirildi: 1920x953, 1704x810, 1536x729, 1366x641, 1280x593 (ismlari yopilgan Tarnov ma'lumotida); 560 ta test. Jonli: `9dd8359` (2026-12-25), fayllar serverdagi bilan bir xil.

## HR panel: har holatdagi har tugma ishlaydi (2026-12-25, `hr-tugmalar`)

Anas uchta surat yubordi: vaqt tanlash oynasi rezyumeni yopib qo'ygan, tugmalar xato beradi, suratda yuz kesilgan, ishga olingan odamni ortga qaytarib bo'lmaydi.
- Usul: Tarnovning ismsiz nusxasida har xil holatdagi har tugma sichqoncha bilan bosildi (oldin faqat namunada sinalgan). 59 bosishdan 8 tasi yiqildi.
- Server: `not_fit` hali ochilmagan nomzodga ham qo'yiladi; Telegramda yo'q odamga vaqt qo'lda belgilanadi; ishga olish 14 kun, ikkala tomon tasdiqlamagan bo'lsa 90 kun ichida qaytariladi (`undoDays`); suhbat bekor bo'lsa odam «Qayta ishlash»da qoladi.
- Yangi yo'llar: ishlayotgan odamga «Ishdan ketdi» / «Ishga olinmadi», ertaga chiqadiganga «Kunini o'zgartirish», to'xtagan so'rovda «Davom ettirish», to'lganida «Yana 1 o'rin qo'shish» (`yurQ`, `javob.js`).
- Vaqt, sabab, kun va savol rezyume betining o'zida tanlanadi, ustiga oyna ochilmaydi. Xabar endi kim va nega saqlanmaganini aytadi.
- Surat: joyiga mos bo'lmasa kesilmaydi, qolgan joyni shu suratning xira nusxasi to'ldiradi (`jurnal.js`, `.but`). Past ekranda surat chapda bo'yiga (`jyn`).
- Tekshirildi: Tarnov nusxasida 24 holat, 54 bosish, namunada (kreditli) 20 holat, 43 bosish: 0 xato; to'liq testlar 561, 0 xato. Tugma faqat rad etilganlarda yo'q.

Jonli: `e9d6b22` (2026-12-25).

## Mini App: to'qqizta yangi ekran (2026-12-25, `mini-kreativ`)

Anas: «web saytimiz kreativ, mini app o'rta holatda qolib ketdi», keyin chizilgan olti g'oyaga: «hammasini bajarsang bo'ladi, yana g'oyalar qilib, ularni ham chiqar».
- **Nomzod** (`js/th-nomzod.js`): «Uyingizdan» (uy atrofidagi doira va ichidagi ishlar), «Bir kuningiz» (jadval osmon rangida, kunlik pul, uydan chiqish), «Shu bino» (suhbat kuni: qachon chiqish, qancha qoldi, yo'l, yaqinlariga yuborish), javob vaqti o'qi.
- **Mijoz** (`js/th-mijoz.js`): «Kim yo'lda», «Yuzma-yuz» (Kartalar ko'rinishining yangi kartasi), suratni bosib turib vaqtga tortish, «Maoshni torting» (vakansiya formasi), har kredit kimga ketgani surati bilan (Hisob).
- **Umumiy** (`js/th-dunyo.js`, `css/th-dunyo.css`, `public/xarita/`): rasmlar HR panelidagi 3D shahardan tayyor olingan, telefon 3D chizmaydi. Yangi filialning surati yo'q bo'lsa, o'sha joyning tungi xaritasi chiqadi; suratni `scripts/xarita-filial.mjs` yasaydi.
- **Joylashuv** (`services/yol`): nuqta bazaga yozilmaydi, faqat `Interview.eta` (taxminiy yetish vaqti). Mijoz faqat daqiqani ko'radi. Ekrandagi yo'nalish haqiqiy emas, aylana vaqtni bildiradi.
- **Nega oraliq, bitta soat emas**: vaqtni o'zi tanlagan 11 nomzoddan 8 tasi kelgan, tayyor vaqt berilgan 40 tadan 9 tasi. Tortilganda 3 ta vaqt ketadi, 5 soniya ichida qaytarish mumkin, ilova yopilsa darhol yuboriladi.
- Test topgan xato: `partiesOf` nomzodning uyini olmasdi, yo'l vaqti hech qachon hisoblanmasdi. Yangi test: `test/yol.test.js`.
- Tekshirildi: 360, 393, 430 px, yorug' va qorong'i, o'zbekcha va ruscha; yangi ekranlardagi tugmalar bosib chiqildi.

## Mini App: har qadam yangicha (2026-12-25, `mini-har-qadam`)

Anas: «Har bir qadam, har bir detalni yangicha g'oya bilan o'zgartir. Faqat mantiqli bo'lsin». Jonliga chiqarish — uning ruxsati bilan.

- **Nomzod.** Anketada javob berilgan sari o'z kartasi to'ladi (`public/js/th-karta.js`), ochiq ishlar soni ko'rinadi (`services/ochiqIsh`).
  Ariza — o'sha karta yuboriladi. Ishga olingach «Birinchi kun»: soat, manzil, kiyim, nima olish (`services/birinchiKun`), «Yaxshi / Muammo bor».
- **Restoran.** Vakansiyada bo'sh joylar stul-stul turadi; shart yozilganda bazada necha kishi mosligi va qaysi shart ko'p odamni chiqarayotgani
  ko'rinadi (`POST /vacancies/count`). Suhbatdan keyin surat ish kuniga tortiladi (`public/js/th-ishga.js`). «Birinchi hafta»: chiqdimi, ishlayaptimi, ketdi —
  veb-panel bilan bitta mantiq (`services/ishgaOldi`). Joylar to'lsa, vakansiyani yopish taklif qilinadi.
- **Eski xato:** vakansiya formasining pastki tugmasi 8 px kesilib turardi — tuzatildi.
- Testlar: `test/birinchihafta.test.js` (7 ta), jami 589 ta.
