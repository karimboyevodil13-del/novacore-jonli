# LIVE TWIN — LIVE CONTROL'dan jonli park sahifasi (Issue #4)

Haqiqiy ma'lumot (haydovchi F.I.O, davlat raqami, kassa) **faqat Google login bilan** ochiladigan Apps Script sahifada ko'rinadi. Public GitHub sahifasi demo bo'lib qoladi. Bu papkada kod bor, ma'lumot, kalit, email yoki fayl ID **yo'q**.

## Nima ko'rinadi

| Ko'rsatkich | Manba (LIVE CONTROL varag'i) |
|---|---|
| Faol mashinalar, model, MChJ, filial | `AVTOMOBILLAR BAZASI` (Holat = FAOL) |
| Ochiq smena, haydovchi, summa oxirgi o'zgargan vaqt, necha daqiqa o'zgarmagan, oxirgi 60 daq | `JONLI NAZORAT` |
| Ma'lumot yangiligi | `JONLI NAZORAT` A2 — "Oxirgi Yandex ma'lumoti" |
| ITOGO kassa, gross, zakaz, km, soatlik daromad, kassa yopilganmi | `FILIAL dd.mm.yyyy` smena jurnallari (bugun + kecha) |

**Holatlar:** summa < 20 daq ichida o'zgargan → *Ishlayapti*; 20+ daq → *20+ daq o'zgarmagan*; 30+ daq → ⚠ belgisi; 240+ daq → *smena tugagan bo'lishi mumkin*; ochiq smena yo'q → *Liniyada emas*.
**GPS:** Yandex nuqtasi bo‘lmasa, filial halqasi shartli. Nuqtalarni haqiqiy joy deb qabul qilmang.

## Kirish huquqi

**Avval [OPERATIONS.md](OPERATIONS.md) ni o‘qing.** ROOM_SEATS bo‘lmasa rahbarlar uchun kirish yopiq. LIVE_ACCESS faollik ustuniga HA yozish kerak. LiveTwinPage bilan birga GarageScene, Operations va RoomPlate HTML shablonlarini ham qo‘shing.

`LIVE_ACCESS` varag'i (LIVE CONTROL faylida): `Email | Rol | Filial | Faol | Izoh`.

- `rahbar` — barcha filiallar.
- `menejer` + `SALAR` / `OLMAZOR` / `SERGILI` — faqat o'z filiali.
- `Faol = YO'Q` — kirish yopiladi (keyingi yangilanishda ma'lumot ekrandan o'chadi).

> Cheklov: sahifa "User accessing the web app" rejimida ishlaydi, ya'ni har bir foydalanuvchi LIVE CONTROL faylini **ko'ra olishi** kerak. Menejer faylni to'g'ridan-to'g'ri ochsa, boshqa filiallarni ham ko'radi. To'liq filial izolyatsiyasi uchun keyinroq har filialga alohida eksport fayli yoki server kerak.

## O'rnatish (bir marta, ~10 daqiqa)

1. **script.google.com → New project**, nomi: `NOVACORE LIVE TWIN`.
2. `Code.gs` o'rniga `LiveTwin.gs` mazmunini qo'ying. **+ → HTML** fayl yarating, nomi aynan `LiveTwinPage`, unga `LiveTwinPage.html` mazmunini qo'ying.
3. **Project Settings → Script properties → Add**: `LIVE_CONTROL_ID` = LIVE CONTROL faylining ID'si (havoladagi `/d/` va `/edit` orasidagi qism). Yoki faqat shaxsiy loyihada `LiveTwinConfig.gs` fayli: `const LIVE_CONTROL_ID_LOCAL = '…';` (bu fayl GitHub'ga yuklanmaydi).
   **Project Settings → "Show appsscript.json"** ni yoqib, manifestni `appsscript.json` bilan almashtiring (`spreadsheets` — Apps Script'da `openById` faqat shu ruxsat bilan ishlaydi; GPS sahifasi LIVE_GPS!B1 ga vaqt yozadi — va `userinfo.email`).
4. `LIVE_ACCESS` varag'i LIVE CONTROL faylida bo'lishi kerak (bo'lmasa — `ltSetup` ni vaqtincha `spreadsheets` ruxsati bilan Run qiling). Muharrirda istalgan funksiyani (masalan `getLiveSnapshot`) bir marta Run qilib, Google ruxsatini bering.
5. **Deploy → New deployment → Web app**: *Execute as* = **User accessing the web app**, *Who has access* = **Anyone with Google account** → Deploy. Havolani faqat ruxsatli xodimlarga yuboring.

## GPS tekshiruvi (ixtiyoriy)

`GpsTest.gs` ni **LIVE CONTROL faylining o'z** Apps Script loyihasiga qo'shing (Yandex kalitlari o'sha yerda) va `ltTestYandexGps` ni Run qiling. Log'da:
- `track … HTTP 200 · nuqtalar: N` — zakazdagi mashinalar uchun GPS olish mumkin (`/v1/parks/orders/track`);
- `HTTP 403` — kalitga ruxsat yo'q.
Funksiya faqat o'qiydi; Log'ga kalit qiymatlari emas, faqat nomlari yoziladi. Natijani shu Issue'ga yozing.

## Sinov

Mahalliy sinov soxta (mock) varaqlar bilan o'tkazildi: rahbar / menejer (filial bo'yicha) / o'chirilgan / ruxsatsiz foydalanuvchi; Salar'da 11:00 guruhi 04:00 blokida yozilishi; kirill harfli raqam (`СNА`); faol bo'lmagan mashina chiqarilishi; natija PR #7 `validateFleet()` (live) dan o'tdi. Sahifa 1440px va 390px da JS xatosiz ochildi.

## GPS (Yandex, faqat zakazdagi mashinalar) — Issue #4

- `apps-script/live-control/GpsSync.gs` LIVE CONTROL faylining **o'z** Apps Script loyihasiga qo'shiladi (Yandex kalitlari `YANDEX_*` Script Properties'da, frontendga hech qachon chiqmaydi).
- `ltGpsInstall` bir marta Run qilinadi → daqiqalik trigger. Trigger Yandex'ga faqat **jonli sahifa oxirgi 5 daqiqada ochilgan** va oxirgi sinxrondan **2 daqiqa** o'tgan bo'lsa murojaat qiladi. Bu shart faqat jonli sinxron uchun; soatlik tarix sinxroni sahifa yopiq bo‘lsa ham ishlaydi (UrlFetch kvotasi ~20k/kun).
- Natija `LIVE_GPS` varag'ida (faqat shu varaqqa yoziladi). LIVE TWIN uni o'qiydi va daqiqada bir marta B1 ga "sahifa ochiq" belgisini qo'yadi.
- Sahifa: zakazdagi mashina haqiqiy joyida; nuqta 0–5 daq yangi (oq hoshiya + yo'nalish chizig'i), 5–15 daq kulrang, 15 daqdan eski — ko'rsatilmaydi va mashina filial halqasiga qaytadi.
- Cheklov: Yandex bo'sh turgan mashinaning joyini bermaydi; to'liq GPS uchun alohida GPS-treker kerak.
- O'chirish: `ltGpsUninstall`.

## Yo'l izi, issiqlik xaritasi, kunlik hisobot (Issue #4 davomi)

- **LIVE_TRACKS** (`GpsSync.gs` yozadi): har bir zakaz — olingan joy, bron vaqti, soddalashtirilgan yo'l (≤400 nuqta). Faol zakazlar sahifa ochiq bo'lganda (2 daqiqada), tugagan zakazlar har soatda `ltGpsBackfill` bilan yoziladi (sahifa yopiq bo'lsa ham — kunlik yo'l to'liq bo'lishi uchun). Bugun + kecha saqlanadi.
- **Yo'l izi**: mashinani bosing → kartochkada "Bugungi yo'l": zakaz yo'llari, mijoz olingan joylar, ▶ qayta o'ynatish va vaqt sirpang'ichi. Faqat zakaz paytidagi harakat (Yandex shuni beradi). Zakaz ID sahifaga chiqmaydi.
- **Issiqlik**: xaritadagi "Issiqlik" tugmasi — bugungi zakazlar olingan joylar, soat sirpang'ichi (Hammasi / 00…23). Menejer faqat o'z filiali mashinalarini ko'radi.
- **Hisobot**: "Hisobot" tugmasi — kecha (sukut), bugun yoki oxirgi 62 kundan istalgan sana. Filial bo'yicha smena, ITOGO, gross, zakaz, km, kassa yopilgan, 0 zakazli smenalar; soatlik gross; TOP-5 va eng past 5. Manba — smena jurnallari; to'liq bo'lmagan qiymat 0 deb hisoblanmaydi.
- Kvota: tugagan zakazlar ~10–40 so'rov/soat (~200–700/kun) + sahifa ochiq paytdagi GPS.
