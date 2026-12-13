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
**GPS yo'q:** xaritada nuqtalar filial atrofida halqa bo'lib turadi va bu ochiq yozilgan — joylashuv to'qilmaydi.

## Kirish huquqi

`LIVE_ACCESS` varag'i (LIVE CONTROL faylida): `Email | Rol | Filial | Faol | Izoh`.

- `rahbar` — barcha filiallar.
- `menejer` + `SALAR` / `OLMAZOR` / `SERGILI` — faqat o'z filiali.
- `Faol = YO'Q` — kirish yopiladi (keyingi yangilanishda ma'lumot ekrandan o'chadi).

> Cheklov: sahifa "User accessing the web app" rejimida ishlaydi, ya'ni har bir foydalanuvchi LIVE CONTROL faylini **ko'ra olishi** kerak. Menejer faylni to'g'ridan-to'g'ri ochsa, boshqa filiallarni ham ko'radi. To'liq filial izolyatsiyasi uchun keyinroq har filialga alohida eksport fayli yoki server kerak.

## O'rnatish (bir marta, ~10 daqiqa)

1. **script.google.com → New project**, nomi: `NOVACORE LIVE TWIN`.
2. `Code.gs` o'rniga `LiveTwin.gs` mazmunini qo'ying. **+ → HTML** fayl yarating, nomi aynan `LiveTwinPage`, unga `LiveTwinPage.html` mazmunini qo'ying.
3. **Project Settings → Script properties → Add**: `LIVE_CONTROL_ID` = LIVE CONTROL faylining ID'si (havoladagi `/d/` va `/edit` orasidagi qism). Yoki faqat shaxsiy loyihada `LiveTwinConfig.gs` fayli: `const LIVE_CONTROL_ID_LOCAL = '…';` (bu fayl GitHub'ga yuklanmaydi).
   **Project Settings → "Show appsscript.json"** ni yoqib, manifestni `appsscript.json` bilan almashtiring (`spreadsheets` — Apps Script'da `openById` faqat shu ruxsat bilan ishlaydi; kod baribir faqat o'qiydi — va `userinfo.email`).
4. `LIVE_ACCESS` varag'i LIVE CONTROL faylida bo'lishi kerak (bo'lmasa — `ltSetup` ni vaqtincha `spreadsheets` ruxsati bilan Run qiling). Muharrirda istalgan funksiyani (masalan `getLiveSnapshot`) bir marta Run qilib, Google ruxsatini bering.
5. **Deploy → New deployment → Web app**: *Execute as* = **User accessing the web app**, *Who has access* = **Anyone with Google account** → Deploy. Havolani faqat ruxsatli xodimlarga yuboring.

## GPS tekshiruvi (ixtiyoriy)

`GpsTest.gs` ni **LIVE CONTROL faylining o'z** Apps Script loyihasiga qo'shing (Yandex kalitlari o'sha yerda) va `ltTestYandexGps` ni Run qiling. Log'da:
- `track … HTTP 200 · nuqtalar: N` — zakazdagi mashinalar uchun GPS olish mumkin (`/v1/parks/orders/track`);
- `HTTP 403` — kalitga ruxsat yo'q.
Funksiya faqat o'qiydi; Log'ga kalit qiymatlari emas, faqat nomlari yoziladi. Natijani shu Issue'ga yozing.

## Sinov

Mahalliy sinov soxta (mock) varaqlar bilan o'tkazildi: rahbar / menejer (filial bo'yicha) / o'chirilgan / ruxsatsiz foydalanuvchi; Salar'da 11:00 guruhi 04:00 blokida yozilishi; kirill harfli raqam (`СNА`); faol bo'lmagan mashina chiqarilishi; natija PR #7 `validateFleet()` (live) dan o'tdi. Sahifa 1440px va 390px da JS xatosiz ochildi.
