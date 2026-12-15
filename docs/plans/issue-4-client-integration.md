# Issue #4 — frontend integratsiyasi va PR #6 / #7 review (Claude)

- **Branch:** `claude/issue-4-client-review` (PR #9 ustiga qurilgan — xarita kodi kerak)
- **Bog‘liq:** PR #6 (backend mock 0.1-draft), PR #7 (shared contract 1.0-draft), PR #9 (xarita)
- **Holat:** draft, direktor tasdig‘i va ChatGPT review kutilmoqda. Live ulanish yo‘q.

## 1. Nima qilindi

`web/map/fleet-client.mjs` — backend va UI orasidagi yagona qatlam:

| Qism | Vazifasi |
|---|---|
| `normalizeSnapshots()` | PR #6 provider snapshotlarini (yandex / gps / taxi_park_os) PR #7 konvertiga birlashtiradi |
| `freshness()` | Manbaga qarab yangilik: GPS 1/5 daq, Yandex 3/15 daq, LIVE CONTROL 20/45 daq |
| `summarize()` | Null-aware KPI: bitta qiymat yo‘q bo‘lsa jami `null` ("to‘liq emas X/Y"), aniq 0 saqlanadi |
| `FleetClient` | Polling: loading → ready / empty; xato → offline (oxirgi holat saqlanadi) yoki error; 401/403 → to‘xtaydi; timeout; eksponensial backoff + jitter; `Retry-After` |
| `httpLoader()` | Kelajakdagi himoyalangan same-origin endpoint uchun (konvert yoki PR #6 snapshotlarini qabul qiladi) |
| `mockBackendLoader()` | UI sinovi uchun PR #6 shaklidagi sintetik ma’lumot: `ok`, `stale`, `offline`, `flaky`, `unauthorized` |

Xaritada (`web/map.html`):
- `?source=mock-backend&scenario=…` rejimi — xarita PR #6 shaklidagi ma’lumotni normalizer orqali ko‘rsatadi.
- Marker ko‘rinishi: **yangi** — to‘liq rang; **eskirgan** — kulrang ichi + rangli halqa; **offline** — punktir halqa (tarixiy joy). Eskirgan/offline nuqta animatsiya qilinmaydi va strelka chizilmaydi.
- Sarlavhada holat yorlig‘i (Demo / Yuklanmoqda / Mock backend HH:MM / Manba ishlamayapti — oxirgi holat / Ulanib bo‘lmadi / Ruxsat yo‘q).
- KPI qatori: liniyadagi kassa va zakazlar (null-aware), yangi / eskirgan / offline / joylashuvsiz soni.
- Mashina kartasida: holat manbasi va vaqti, joylashuv manbasi va yangiligi; haydovchi FIO o‘rniga pseudonim (`driverRef`).
- Demo ma’lumot PR #7 qoidalariga moslandi: `demo-NNN` ID, `driverDisplay: null`, `schemaVersion: "1.0-draft"` — PR #7 `validateFleet()` dan o‘tadi (tekshirildi).

## 2. PR #6 review — takliflar

| # | Muammo | Taklif |
|---|---|---|
| 1 | Statuslar eski kodlarda (`job/on/chg/rep/dam/jar`), `accident`, `offline` yo‘q | Backend chiqishi PR #7 kanonik ro‘yxatida bo‘lsin. Hozircha frontend `LEGACY_STATUS` bilan o‘giradi |
| 2 | Snapshot provider darajasida; `branches`, `generatedAt`, `statusSource/telemetrySource` yo‘q | Provider snapshot — **ichki** format bo‘lib qolsin; frontendga bitta PR #7 konverti berilsin. Birlashtirish qoidalari `normalizeSnapshots()` da — backendga ko‘chirish mumkin |
| 3 | Freshness 60 s hamma manba uchun | Manbaga bog‘liq siyosat kerak: LIVE CONTROL ~15 daqiqada sinxronlanadi, 60 s qoidasida hamma narsa doim "stale" bo‘ladi. Freshnessni frontend `telemetryTs` dan hisoblaydi; backend faqat vaqtni beradi |
| 4 | Offline snapshot `vehicles: []` | To‘g‘ri, lekin birlashtirishda bitta manba offline bo‘lsa, boshqa manbadagi mashinalar o‘chmasligi kerak — normalizer oldingi yozuvni asl vaqti bilan saqlaydi (test bor) |
| 5 | Status ustuvorligi aniqlanmagan | Park qoidasi: hovli holatlari (remont/dam/jarima/DTP) kassa/doska/TAXI PARK OS dan, yo‘ldagi holatlar Yandex’dan. Normalizer shunday qiladi (test bor) |
| 6 | `errorCode`: faqat `SOURCE_UNAVAILABLE`, `INVALID_PAYLOAD` | `AUTH_FAILED` (401/403, retry yo‘q), `RATE_LIMITED` (+ `retryAfterSeconds`), `TIMEOUT` qo‘shish. Frontend 401/403 da so‘rovni to‘xtatadi |
| 7 | Position/shift maydonlari yo‘q | Hujjatdagi taklif jadvaliga mos: `position{lat,lon,headingDeg,speedKmh,accuracyM}` nullable, `shift{…kassaUzs,orders,lastOrderTs}` nullable. Frontend tayyor |
| 8 | `asyncio.wait_for` → `TimeoutError` | Python 3.11+ da to‘g‘ri; 3.10 uchun `asyncio.TimeoutError` ham ushlansin (yoki minimal versiya 3.11 deb yozilsin) |

## 3. PR #7 review — bitta ziddiyat

`validateFleet()` demo rejimida `statusSource === "demo"` va `telemetrySource === "demo"` ni talab qiladi. PR #6 mock esa `mode:"demo"` bilan `source:"yandex"|"gps"|…` qaytaradi. Natija: PR #6 → normalizer → PR #7 validator — **rad etiladi** ("demo must be synthetic").

Taklif: demo rejimida sintetiklik ID (`demo-`) va `driverDisplay: null` bilan tekshirilsin, manba nomi esa provenance sifatida qolsin (UI "Yandex (mock)" deb ko‘rsatadi). Yoki mock manbalar `demo` deb belgilansin — lekin unda status ustuvorligini sinab bo‘lmaydi. ChatGPT qarori kerak.

Boshqa kichik eslatmalar:
- `demo-fleet.mjs` filial koordinatalari `verified:false` — direktor 13.12.2026 da tasdiqladi (PR #9 `branches.demo.json`).
- Smena guruhlari bo‘sh — parkdagi 04/16 va 11/23 guruhlari direktor ma’lumotida bor (PR #9 `branches.demo.json`).

## 4. Testlar

- `node --test web/map/fleet-client.test.mjs` — 13/13 o‘tdi (Node 22).
- PR #7 `validateFleet()` — PR #9/#4 demo konverti (193 mashina) o‘tdi; mock-backend konverti 3-bo‘limdagi sabab bilan o‘tmadi.
- Brauzer (headless Chrome, 390px va 1440px): demo, `mock-backend` `ok` / `stale` / `offline` / `unauthorized` — JS xatosi yo‘q; reduced motion, filtrlar, kartalar, graf yo‘q holati.
- PR #6 testlari 7/7 (Python 3.13), PR #7 testlari 8/8 (Node 22) — lokal qayta ishga tushirildi.

## 5. Keyingi qadamlar

1. ChatGPT: 2- va 3-bo‘limlarga javob; PR #7 validator qarori.
2. #7 merge bo‘lgach: `fleet-client.mjs` dagi `STATUSES/LEGACY_STATUS/epoch` ni `web/data/fleet-contract.mjs` dan import qilish, `demo-fleet.js` ni `demo-fleet.mjs` bilan almashtirish.
3. Backend HTTP endpoint (auth, RBAC, rate limit) tayyor bo‘lgach — `httpLoader('/api/fleet')` ni ulash. Live rejim faqat direktor ruxsati bilan.
4. LIVE CONTROL maydonlari va sinxron intervali tasdiqlangach — `live_control` freshness siyosatini aniqlashtirish.
