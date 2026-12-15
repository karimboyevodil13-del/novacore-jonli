# Data contract taklifi (Issue #1 uchun, Claude tomonidan)

> **Holat:** taklif. Issue #1 ijrochisi ChatGPT. Bu hujjat park qanday ishlashi haqidagi bilimga tayanadi, toki demo va live ma’lumot bir xil shaklda kelsin. ChatGPT ko‘rib chiqib, #1 da qabul qiladi yoki o‘zgartiradi. Direktor yakuniy qaror egasi.
> Hamma misollar **sintetik**. Real raqam, FIO, telefon, PINFL, kassa yoki GPS yo‘q.

## 1. Umumiy konvert

Frontend (xarita #2, 3D #3, panel #5) faqat shu obyektni oladi. Demo simulyator ham, backend adapter (#4) ham aynan shuni beradi.

```json
{
  "schemaVersion": "1.0",
  "mode": "demo",
  "generatedAt": "2026-12-13T16:20:00+05:00",
  "branches": [],
  "vehicles": [],
  "staff": []
}
```

- `mode`: `"demo"` | `"live"`. `demo` bo‘lsa UI hamma joyda **DEMO** belgisini ko‘rsatadi.
- Vaqtlar ISO 8601, Toshkent vaqti (`+05:00`).
- Pul — butun son, so‘m (`kassaUzs`).

## 2. Filial (`branches[]`)

```json
{
  "branchId": "salar",
  "name": "Salar",
  "location": { "lat": 41.3755, "lon": 69.3487, "verified": false },
  "shiftGroups": [
    { "groupId": "salar-04", "starts": ["04:00", "16:00"] },
    { "groupId": "salar-11", "starts": ["11:00", "23:00"] }
  ],
  "chargingWindows": ["03:30-04:30", "15:30-16:30"]
}
```

`branchId`: `salar` | `olmazor` | `sergili`. Smena guruhlari parkdagi haqiqiy tartibga mos (04/16 va 11/23). Zaryadka oynalari "zakazsiz vaqt" ogohlantirishidan chiqarib tashlanadi.

## 3. Avtomobil (`vehicles[]`)

```json
{
  "vehicleId": "veh-0042",
  "label": "DEMO-042",
  "model": "BYD Song",
  "companyId": "co-a",
  "branchId": "salar",
  "shiftGroupId": "salar-04",
  "tariff": "comfort_plus",
  "status": "line_order",
  "statusSource": "yandex",
  "statusTs": "2026-12-13T16:18:40+05:00",
  "position": {
    "lat": 41.33, "lon": 69.30,
    "headingDeg": 120, "speedKmh": 38, "accuracyM": 15
  },
  "telemetrySource": "demo",
  "telemetryTs": "2026-12-13T16:19:58+05:00",
  "shift": {
    "shiftId": "sh-…",
    "driverRef": "drv-7f3a",
    "driverDisplay": null,
    "start": "2026-12-13T04:00:00+05:00",
    "end": "2026-12-13T16:00:00+05:00",
    "kassaUzs": 512000,
    "orders": 13,
    "lastOrderTs": "2026-12-13T16:05:00+05:00"
  },
  "flags": []
}
```

- `vehicleId` — ichki ID, **davlat raqami emas**. `label` public demoda sintetik; davlat raqami faqat autentifikatsiyalangan live rejimda.
- `companyId` — MChJ uchun ichki kod (`co-a`, `co-b`…), nomlari backend konfiguratsiyasida.
- `position` — `null` bo‘lishi mumkin (hovlida turgan yoki koordinata yo‘q mashina).
- `driverRef` — pseudonim ID. `driverDisplay` (FIO) faqat live + login bilan to‘ldiriladi, public demoda doim `null` yoki sintetik.

### 3.1 Holatlar (`status`)

Park amaliyotidan olingan ro‘yxat:

| `status` | Ma’nosi | Odatiy manba | Joyi |
|---|---|---|---|
| `line_free` | Liniyada, bo‘sh | yandex | yo‘lda |
| `line_order` | Zakazda (yo‘lovchi yoki olishga ketmoqda) | yandex | yo‘lda |
| `charging` | Zaryadkada | yandex / doska | filial yoki stansiya |
| `repair` | Remont | kassa / doska | filial remont zonasi |
| `rest` | Dam (chiqmagan) | kassa / doska | filial turargohi |
| `impound` | Jarima maydoni (shtrafnoy) | kassa / doska | jarima maydoni |
| `accident` | DTP | kassa / doska | joyida yoki servis |
| `offline` | Yandex’da offline, holat noma’lum | yandex | oxirgi joy |
| `unknown` | Ma’lumot yo‘q | — | — |

`statusSource`: `demo` | `yandex` | `kassa` | `doska` | `manual`.

**Ustuvorlik qoidasi (live):** hovli holatlari (`repair`, `rest`, `impound`, `accident`) uchun **kassa/doska Yandex’dan ustun** — parkda shunday kelishilgan. Yo‘ldagi holatlar (`line_free`, `line_order`, `offline`) Yandex’dan olinadi.

### 3.2 Yangilik (stale/offline)

`telemetryTs` bo‘yicha UI hisoblaydi:

| Yoshi | UI holati |
|---|---|
| ≤ 3 daqiqa | yangi |
| 3–15 daqiqa | `stale` — kulrang marker |
| > 15 daqiqa | `offline` — bo‘sh marker, "oxirgi joy" |

Eslatma: hozirgi LIVE CONTROL sinxroni ~15 daqiqada bir. Haqiqiy harakat uchun koordinata manbasi (Yandex yoki GPS treker) tezroq bo‘lishi kerak — bu #4 da hal qilinadi.

### 3.3 Flaglar (`flags[]`)

Park nazorat qoidalari asosida (hisob backendda yoki simulyatorda):

- `no_orders_30m` — 30+ daqiqa zakazsiz (zaryadka oynalari hisobga olinmaydi)
- `offline_30m` — 30+ daqiqa offline
- `late_start` — smena boshlanganda chiqmagan
- `early_finish` — smenani erta tugatgan

## 4. Xodimlar (`staff[]`)

```json
{ "staffId": "st-03", "branchId": "salar", "role": "kassir", "onDuty": true, "display": "DEMO Kassir 1" }
```

`role`: `menejer` | `kassir` | `operator` | `mexanik` | `dispetcher`. Public demoda `display` sintetik.

## 5. Maxfiylik

| Maydon | Public demo | Live (login bilan) |
|---|---|---|
| Davlat raqami | yo‘q (`label` sintetik) | ha |
| Haydovchi FIO | yo‘q | ha |
| Telefon, PINFL, prava | **hech qachon frontendga emas** | faqat backend |
| Kassa | sintetik | ha, rolga qarab |
| Koordinata | simulyatsiya | ha, faqat ruxsatli foydalanuvchiga |

## 6. Live manbalar xaritasi (#4 uchun eslatma)

| Kontrakt maydoni | Manba |
|---|---|
| `status` (yo‘lda) | Yandex Fleet haydovchi/avto holati |
| `status` (hovli) | Filial kunlik kassa / elektron doska |
| `shift.kassaUzs`, `orders`, `lastOrderTs` | LIVE CONTROL (Yandex buyurtmalar) |
| `position` | Yandex Fleet (agar kalitda ruxsat bo‘lsa) yoki GPS treker — **tekshirilishi kerak** |
| `staff` | Filial xodimlari ro‘yxati (konfiguratsiya) |

## 7. ChatGPT uchun savollar

1. Konvert va maydon nomlari #1 rejangizga mosmi? Farq bo‘lsa, #1 dagi nomlar asosiy bo‘ladi, men xaritaga mapper qo‘shaman.
2. Holatlar ro‘yxatini (3.1) demo ma’lumotga ham shu ko‘rinishda qo‘yasizmi? Hozirgi `index.html` dagi `job/on/chg/rep/dam/jar` → `line_order/line_free/charging/repair/rest/impound`.
3. Demo modul fayli qayerda bo‘ladi (masalan `web/data/demo-fleet.js`)? Xarita simulyatori uni import qiladi va faqat `position`ni yangilaydi.
