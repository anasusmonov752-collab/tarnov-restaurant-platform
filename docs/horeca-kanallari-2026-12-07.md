# HoReCa kanallari va guruhlari — Telegram, Toshkent

**O'lchangan sana:** 2026-12-07. **Kim o'lchadi:** Claude, jonli sahifalardan.
Oldingi tahlil: `docs/ish-kanallari-tahlil-2026-11-06.md` (umumiy ish kanallari) — bu yerda takrorlanmagan.

## Usul (qisqa)

1. **Topish:** tgstat'da kalit so'z qidiruvi endi login talab qiladi, shuning uchun uz.tgstat.com katalogining
   "Karyera" va "Ovqat" bo'limlari (kanallar + chatlar, obunachi va MAU bo'yicha saralangan, har biri ~100 ta),
   telemetr.io "Karyera" katalogi, topilgan guruhlar tavsifidagi va xabarlaridagi havolalar, 70+ taxminiy nom
   (`barista_uz`, `povar_tashkent`, `horeca_uz`...) tekshirildi. Veb-qidiruv hech narsa bermadi.
2. **Kanal:** obunachi — `t.me/<nom>`, ko'rish — `t.me/s/<nom>`, **mediana** (o'rtacha emas). Uch xil:
   oxirgi 20 post (oldingi hujjat usuli), 2+ kunlik va 7+ kunlik postlar (ko'rish to'planib bo'lgan).
3. **Guruh:** ko'rish soni yo'q. O'rniga: a'zo va **onlayn** soni (`t.me/<nom>`), va oxirgi **24 soatdagi
   barcha xabarlar** (`t.me/<nom>/<id>?embed=1`, 2026-12-06 13:30 — 12-07 13:30 Toshkent vaqti, yakshanba-dushanba):
   matnli xabar, noyob matn (takrorlar olib tashlangan), HoReCa lavozimi bor matn, nechta har xil muallif.

---

## Asosiy jadval — foydali HoReCa joylari

| № | Nomi | @handle | Turi | A'zo / obunachi | Mediana ko'rish / onlayn | ER% | 24 soatdagi oqim, kim yozadi | Oxirgi post | Xulosa |
|---|---|---|---|---:|---|---:|---|---|---|
| 1 | Работа в ресторане UZ | @rabotarestouz | guruh | **126 873** | 13 784 onlayn (10,9%) | — | 1 614 matnli xabar, 414 noyob, **265 noyob HoReCa**, 302 muallif. 52% xabar — admin akkaunti (pullik vakansiyalar), qolgani odamlar: 129 noyob "ish kerak" xabari | 2026-12-07 | **1-o'rin.** Eng katta va eng faol. Toshkent restoranlari (Dominos, Krevetka, Salom, Dudek...). Joylash pullik, admin @Iskandarkahori |
| 2 | Работа в ресторане Уз | @workinrestaurant | guruh | **65 132** | 5 617 onlayn (8,6%) | — | 539 matnli xabar, 191 noyob, **113 noyob HoReCa**, 156 muallif. Eng faol muallif ulushi atigi 6% — ya'ni odamlarning o'zi yozadi | 2026-12-07 | **Saqlang.** Hozirgi maydon, tirik jamoa. Pullik, admin @rabotavrestorane_N1 |
| 3 | Vakansiya Resto UZ | @rabotavakansiyauz | kanal | 27 833 | 20 post: 558 · 2+ kun: 584 · **7+ kun: 926** | 2,0 / 2,1 / **3,3** | 7 kunda 283 post (~40/kun), faqat vakansiya. @rabotarestouz admini bilan bitta tarmoq | 2026-12-07 | **Qo'shimcha.** 1-raqamga paket sifatida so'rang, alohida pul bermang |
| 4 | RABOTA V KUHNE TASHKENTE | @Rabota_restaran_uzN01 | guruh | 13 209 | 2 270 onlayn (17,2%) | — | 405 matnli xabar, 217 noyob, 98 noyob HoReCa, 184 muallif. Asosan ish izlovchilar; kvartira e'lonlari va Moskva ishlari aralash | 2026-12-07 | Ikkinchi daraja. Oshxona xodimi, posudomoyka, ofitsiant uchun bepul joylash |
| 5 | Rabota Restarane Tashkent | @rabota_restarane_tashkent | guruh | 12 773 | 2 633 onlayn (20,6%) | — | 288 matnli xabar, 172 noyob, 79 noyob HoReCa, 120 muallif. Spam bor: Vacandi bot (39 xabar), tandir sotuvchilar | 2026-12-07 | Ikkinchi daraja, bepul bo'lsa |
| 6 | Somsapazlar oshpazlar nonvoylar | @somsapazlar_somsachilar | guruh | 11 441 | 1 348 onlayn (11,8%) | — | 407 matnli xabar, 227 noyob, 116 noyob HoReCa (somsa, tandir, milliy taom), 157 muallif. Viloyatlar aralash | 2026-12-07 | Faqat milliy oshpaz / somsapaz / yordamchi uchun |
| 7 | КУХНЯ В ТАШКЕНТЕ | @povara_tashkenta | guruh (forum) | 5 012 | 703 onlayn (14,0%) | — | Kam: 10 kunda 108 matnli xabar (~11/kun), 18 muallif. Povar vakansiyalari + HoReCa yetkazib beruvchilar. @rabotarestouz postlari shu yerga ham tushadi | 2026-12-07 | Tor: povar, konditer. 1-raqam paketida bo'lsa yetarli |
| 8 | Работа в HoReCa jobs Uzbekistan | @horeca_ishlari | kanal | 42 294 | 20 post: 408 · 2+ kun: 554 · 7+ kun: 700 | 1,0 / 1,3 / **1,7** | ~8 vakansiya/kun + begona reklama. ISHTOP tarmog'i (@ishtop_admin). Kontent sifatli: Toshkent, maosh, grafik bor | 2026-12-07 | **Reklamaga pul bermang** (ER < 2%). Vakansiya MANBASI sifatida foydali — `extVacancies.js` uni allaqachon o'qiydi |

Guruhlar orasida faol mualliflar kam kesishadi (ism bo'yicha, taxminiy): @rabotarestouz va @workinrestaurant
o'rtasida 284 va 152 muallifdan atigi 31 tasi umumiy. Ya'ni bu ikki guruh **turli odamlarga** yetadi.

tgstat'ning faol a'zolar (MAU) reytingi (raqam login ortida, faqat o'rin ko'rinadi): "Karyera" chatlari ichida
@rabotarestouz — 2-o'rin, @Rabota_restaran_uzN01 — 8, @rabota_restarane_tashkent — 22; "Ovqat" chatlari ichida
@workinrestaurant — 1-o'rin.

---

## Rad etilganlar

| Nomi | Sabab (o'lchov) |
|---|---|
| @restojobs_cloz — Resto Jobs (9 190) | Mediana 646 (ER 7,0%) yaxshi, lekin **oxirgi post 2026-11-08** — 29 kundan beri to'xtagan |
| @novvoylar_oshpazlar — NONVOYLAR \| OSHPAZLAR (90 102, 6 425 onlayn) | Tirik (24 soatda 731 xabar), lekin asosan **nonvoylar**, O'zbekiston bo'ylab; restoran xodimi emas |
| @chef_toshkent — Повара и салатницы №1 (2 798) | 24 soatlik namunada 210 matnli xabardan faqat 15 tasida lavozim; qolgani spam va "soatiga 11–12k" tipidagi shubhali takliflar |
| @SOMSACHIGRUPA (7 665, 428 onlayn) | 23 soatda 54 ta matnli xabar, 23 muallif; asosan rasmlar, Toshkent kam |
| @myjlk050 — UNIVERSAL OSHPAZ (4 590) | 3 kunda 115 matnli xabar; viloyatlar, ijara, Faberlic reklamasi |
| @somsachilar_norinlik (20 154 a'zo, **97 onlayn**) | Oxirgi haqiqiy matn 2026-11-19, keyin bir xil spam — o'lik |
| @Supper_Kuxnya — СУПЕРКУХНЯ (34 236, 7 699 onlayn) | Ochiq ko'rinishda 2020 yildan keyingi xabar topilmadi — tekshirib bo'lmadi, ish guruhi ekani ham noma'lum |
| @Shef_Povar_Nishonov (884) | Suhbat va retsept, ish emas |
| @horeca_job (7 898) | Moskva |
| @oshpazlar (55 808 obunachi) | Tavsifiga ko'ra retsept/reklama kanali, ish emas (ko'rish o'lchanmadi) |
| Kichiklar: @workinrestaurantc (100), @restaran_uz (87), @rabota_v_restorane (189), @barista_uz (12), @barista_tashkent (1), @mehmonxona_ish (46) | Auditoriya yo'q |
| Umumiy Toshkent guruhlari: @madikor_ishchilar_TashkentHotel (148 973), @toshkent_ish_boru (116 083), @kunlik_ish_toshkent_vakansiya (55 168) | HoReCa emas, kunlik/umumiy ish. Ichki oqimi o'lchanmadi. Oxirgi ikkitasi tgstat MAU top-100 ga kirmagan |

Barista, barmen, xostes uchun **alohida tirik guruh topilmadi** — bu lavozimlar ham 1–2-raqamli guruhlarda e'lon qilinadi.

---

## Tavsiyalar

1. **Birinchi — @rabotarestouz.** Toshkent HoReCa'ning eng katta va eng faol joyi (127 ming a'zo, 13,8 ming onlayn,
   kuniga ~265 noyob HoReCa xabari). Admin @Iskandarkahori'dan **paket narxini** so'rang: guruh posti + kanal
   @rabotavakansiyauz + @povara_tashkenta (uchalasi bitta tarmoq, postlar o'zaro ko'chadi — buni admin tasdiqlashi kerak).

2. **@workinrestaurant'ni qoldiring.** Undagi faol odamlar 1-raqamdagidan deyarli boshqa (umumiy mualliflar ~31 ta).
   Ikkalasi birga — ikki xil auditoriya.

3. **Guruh narxini ko'rish bilan emas, "qancha turadi" bilan baholang.** Guruhda ko'rish soni yo'q. @rabotarestouz'da
   kunduzi soatiga ~70 xabar oqadi — oddiy post bir necha daqiqada pastga ketadi. Shuning uchun **zakrep (pin)** narxi va
   muddatini so'rang yoki postni kuniga 2–3 marta takrorlash shartini kelishing. Kanalda esa:
   `narx / (7+ kunlik mediana ko'rish) × 1000` = 1000 ko'rish narxi. Masalan @rabotavakansiyauz uchun bo'luvchi 926.
   Mediana'ni o'zingiz `t.me/s/<nom>` da tekshiring, admin raqamiga ishonmang.

4. **Bepul ikkinchi qator:** @Rabota_restaran_uzN01, @rabota_restarane_tashkent, @somsapazlar_somsachilar (milliy oshxona,
   somsapaz, posudomoyka). Bu guruhlarda asosan **ish izlovchilar** yozadi (masalan @rabotarestouz'da 24 soatda 129 ta
   noyob "ish kerak" xabari) — bot havolasi bilan qisqa post anketa yig'ish uchun yaxshi.

5. **@horeca_ishlari'ga reklama puli bermang** (42 ming obunachi, 7+ kunlik mediana 700, ER 1,7%). Lekin u vakansiya
   manbasi sifatida foydali — `src/services/extVacancies.js` (`TG_CHANNELS`) uni allaqachon kuzatadi.

6. **Har joyga alohida kalit.** Oldingi tahlildagi tavsiya hali bajarilmagan: `src/services/survey.js` `CHANNELS` da
   faqat umumiy `tg` bor, `cleanChannel` noma'lum kalitni **o'chirib yuboradi**. Post qo'yishdan OLDIN qo'shish kerak
   (format `[a-z]{1,8}`), masalan:

   ```js
   rresto: 'Работа в ресторане UZ (@rabotarestouz)',
   wrest:  'Работа в ресторане Уз (@workinrestaurant)',
   vresto: 'Vakansiya Resto UZ (@rabotavakansiyauz)',
   rkuhni: 'Rabota v kuhne (@Rabota_restaran_uzN01)',
   rrtash: 'Rabota Restarane Tashkent',
   somsa:  'Somsapazlar guruhi',
   povara: 'Кухня в Ташкенте (@povara_tashkenta)',
   ```

   Havola: `t.me/TalentHubUzBot?start=a_<kod>_rresto`. 2–4 haftadan keyin panelda "manba bo'yicha boshladi/yubordi"
   — qaysi guruh haqiqatan nomzod bergani shu raqamdan ko'rinadi.

---

## Nimani o'lchay olmadim

- **Guruhlarda post ko'rishi** — Telegram guruh xabarlari uchun ko'rish sonini bermaydi. O'rniga onlayn soni va
  24 soatlik xabar oqimi olindi.
- **tgstat kalit so'z qidiruvi, MAU raqamlari, chat statistikasi** — login talab qiladi. Katalogdan faqat birinchi
  ~100 ta natija va reyting o'rni olindi; katalogda yo'q kichik guruhlar tushib qolgan bo'lishi mumkin.
- **telemetr.io qidiruvi** — login talab qiladi; faqat "Karyera" katalogi ko'rildi.
- **24 soatlik oqim bitta kun** (yakshanba-dushanba). Ish kunlarida boshqacha bo'lishi mumkin.
- **"HoReCa", "ish izlovchi", "Toshkent" ajratish** — kalit so'zlar bo'yicha avtomatik, taxminiy. Muallif soni —
  ko'rinadigan ism bo'yicha, bir xil ismli ikki odam bitta sanaladi.
- **Narxlar** — hech bir admindan so'ralmadi; joylash pullik ekani faqat tavsiflarda yozilgan.
- **Instagram** — bu safar ko'rilmadi.
