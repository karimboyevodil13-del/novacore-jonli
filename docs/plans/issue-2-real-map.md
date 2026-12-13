# Issue #2 — Haqiqiy Toshkent xaritasi va realistik harakat: ish rejasi

- **Ijrochi:** Claude
- **Branch:** `claude/issue-2-real-map`
- **Holat:** reja tasdiqlandi (13.12.2026), M1+M2 amalga oshirildi — PR’da.
- **Bog‘liqlik:** #1 (data contract). #1 `web/index.html`ni o‘zgartiradi, shuning uchun bu ish **alohida fayllarda** olib boriladi va `index.html`ga faqat #1 merge bo‘lgandan keyin, alohida kichik PR bilan ulanadi.

## 1. Maqsad

Sxematik SVG xaritani haqiqiy Toshkent xaritasiga almashtirish. Demo avtomobillar endi tasodifiy “sakramaydi”, balki haqiqiy ko‘chalar bo‘ylab yuradi. Mavjud funksiyalar saqlanadi: filial pinlari, zoom/pan, filial va holat filtrlari, avtomobil va ofis kartalari. Har bir ko‘rinishda **DEMO** belgisi turadi, GPS sifatida ko‘rsatilmaydi.

## 2. Xarita provayderi — taklif

| Variant | Litsenziya / shart | Kalit | Afzallik | Kamchilik |
|---|---|---|---|---|
| **A. Leaflet + OpenStreetMap raster** (`tile.openstreetmap.org`) | ODbL, “© OpenStreetMap contributors” attribution majburiy; OSMF tile policy — yengil foydalanish uchun | Yo‘q | Tez boshlanadi, demo uchun yetarli | Ko‘p foydalanuvchili production uchun tavsiya etilmaydi; tungi uslub yo‘q |
| **B. MapLibre GL + o‘z serverimizdagi PMTiles** (Protomaps, Toshkent kesimi) | ODbL attribution | Yo‘q | Kalitsiz, cheklovsiz, tungi/brend uslub, VPS’da statik fayl | Bir martalik tayyorlash kerak (tiles fayl ~ o‘nlab MB) |
| C. Yandex Maps JS API | Biznes paneli uchun **pullik litsenziya** kerak; kalit domen bilan cheklanadi | Ha | O‘zbekistonda tanish, aniq manzillar | Pullik, kalitni frontendga berish AGENTS.md qoidasiga zid (faqat backend proksi orqali) |

**Tavsiya:** M1–M3 da **A** (demo, GitHub/local), production (VPS) uchun **B**. Kod xarita qatlamini alohida adapterga ajratadi — keyin A→B (yoki C) almashuvi bitta modulda bo‘ladi.

> Eslatma: Claude artifact ko‘rinishi tashqi tile rasmlarini bloklaydi. Haqiqiy xarita local server, GitHub Pages yoki VPS’da ishlaydi; artifactda sxematik fallback ko‘rinadi.

## 3. Arxitektura (yangi fayllar, `index.html`ga tegmaydi)

```
web/
  map.html                 # mustaqil sinov sahifasi (M1–M3)
  map/
    map-view.js            # xarita adapteri: init, pinlar, markerlar, filtr, karta
    map-provider-osm.js    # A variant (keyin: map-provider-pmtiles.js)
    sim-worker.js          # DEMO harakat simulyatori (Web Worker)
    road-graph.js          # GeoJSON -> graf, A* marshrut
    map.css
  data/
    branches.demo.json     # 3 filial: nom, koordinata, verified:false
    roads-tashkent.demo.geojson   # soddalashtirilgan asosiy yo‘llar (ODbL)
tools/
  build-road-graph.py      # OSM’dan yo‘l grafini tayyorlash skripti
```

### Ma’lumot oqimi (#1 kontraktiga mos)

Xarita faqat bitta formatdagi ro‘yxatni qabul qiladi — manba demo yoki live bo‘lishidan qat’i nazar:

```js
MapView.update([
  { vehicleId, branchId, status,           // #1 dagi status ro‘yxati
    position: { lat, lon, heading, speedKmh },
    telemetryTs,                            // ISO vaqt
    source: "demo" | "live" }
])
```

- Hozircha yagona manba — `sim-worker.js` (`source:"demo"`).
- #4 (backend adapter) tayyor bo‘lganda xuddi shu formatni beradi; xarita kodi o‘zgarmaydi.
- `telemetryTs` eski bo‘lsa (masalan, >3 daqiqa) marker kulrang/bo‘sh — **stale**; >15 daqiqa — **offline**.
- Agar #1 boshqa maydon nomlarini tanlasa, faqat kichik moslashtiruvchi (mapper) yoziladi.

## 4. Realistik harakat (demo)

1. **Yo‘l grafi.** `tools/build-road-graph.py` OSM’dan Toshkent KAD ichidagi avtomobil yo‘llarini oladi (motorway…tertiary + residential’ning bir qismi), soddalashtiradi va GeoJSON’ga yozadi. Hajm maqsadi ≤ 2–3 MB. Natija repoga ODbL attribution bilan qo‘shiladi (ochiq ma’lumot, maxfiy emas).
2. **Marshrut.** Har bir “liniyada” mashina tasodifiy manzil tanlaydi → grafda A* bilan eng qisqa yo‘l → shu yo‘l bo‘ylab harakat.
3. **Tezlik.** Yo‘l turiga qarab (katta ko‘cha 40–60, mahalla 20–30 km/soat), kun vaqtiga qarab tirbandlik koeffitsienti; burilishda sekinlashadi.
4. **Holat sikli (demo):** bo‘sh → zakaz olish nuqtasiga yo‘l → zakazda → bo‘shash; vaqti-vaqti bilan zaryadkaga filialga qaytish. Zaryadka/remont/dam/jarima mashinalari filial hovlisida turadi.
5. **Silliqlik.** Worker har 1 s pozitsiya beradi, asosiy oqim `requestAnimationFrame` bilan interpolyatsiya qiladi; marker yo‘nalish bo‘yicha buriladi (inline SVG ikonka — tashqi rasm yo‘q).
6. **Reduced motion:** animatsiya o‘chadi, pozitsiyalar har 5 s sakrab yangilanadi.

## 5. UI

- Filial pinlari (NOVACORE belgisi), bosilganda ofis kartasi va 3D hovliga o‘tish (mavjud xatti-harakat).
- Filial va holat filtrlari, statistika — hozirgidek.
- Avtomobil kartasi: model, MChJ, holat, kassa, zakazlar — barchasi **DEMO** belgisi bilan.
- Doimiy “DEMO — sintetik ma’lumot, GPS emas” yorlig‘i va OSM attribution.
- Past zoomda zich joylarda klaster (ixtiyoriy, 193+ mashina uchun).
- Ishlash: Leaflet `preferCanvas` / canvas marker qatlami — 500 tagacha mashina silliq.

## 6. Koordinatalar

`branches.demo.json`da 3 filial `verified:false` bilan:

| Filial | Koordinata (direktor skrinshotidan) | Holat |
|---|---|---|
| Olmazor — G‘alaba ko‘ch., 1A | 41.354011, 69.230578 | tasdiqlanmagan |
| Salar — Universitet ko‘ch., 71A | 41.375502, 69.348696 | tasdiqlanmagan |
| Sergeli — Ilg‘or ko‘ch., 4A | 41.229760, 69.249284 | tasdiqlanmagan (bino koordinatasi, ofis belgisi yo‘q) |

Direktor xaritada pinni tasdiqlaguncha UI’da “taxminiy joylashuv” deb ko‘rsatiladi.

## 7. Fallback va xatolar

- Tile yuklanmasa (offline, bloklangan, CSP) → avtomatik **sxematik SVG xaritaga** o‘tadi + “Xarita yuklanmadi — sxematik rejim” banneri.
- Yo‘l grafi yuklanmasa → mashinalar hozirgi oddiy (yo‘lsiz) demo harakatda.
- Leaflet CDN ishlamasa → sxematik rejim.

## 8. Bosqichlar (har biri alohida PR)

| # | Natija | PR |
|---|---|---|
| M0 | Shu reja, direktor tasdig‘i | shu branch |
| M1 | `web/map.html`: haqiqiy xarita, filial pinlari, filtrlar, karta, DEMO belgisi, fallback (mashinalar hali statik) | PR 1 |
| M2 | Yo‘l grafi + `sim-worker.js`: ko‘chalar bo‘ylab harakat, holat sikli | PR 2 |
| M3 | QA: 390px / 1440px, klaviatura, reduced motion, offline, konsol xatolari, ishlash | PR 2 ichida |
| M4 | `index.html`ga ulash (#1 merge bo‘lgandan keyin), sxematik xarita fallback sifatida qoladi | PR 3 |
| M5 (keyin) | VPS’da MapLibre + PMTiles (B variant), tungi uslub | alohida issue |

## 9. Test rejasi

- Playwright skrinshotlari: 390×844 va 1440×900; filtr, karta ochilishi, zoom.
- Brauzer konsolida xato yo‘qligi.
- Offline/tile xatosi simulyatsiyasi → fallback ishlashi.
- `prefers-reduced-motion` rejimi.
- 500 demo mashina bilan FPS tekshiruvi.
- Maxfiylik auditi: commitlarda kalit, real raqam, real FIO, real GPS yo‘qligi.

## 10. Direktor uchun savollar

1. Xarita provayderi: demo uchun **A (OSM)**, production uchun **B (o‘z serverda)** — ma’qulmi? Yoki Yandex (pullik litsenziya)?
2. 3 filial koordinatasini xaritada tasdiqlaysizmi (yoki Yandex havolalarini berasizmi)?
3. Demo qayerda ochiladi: faqat local/VPS yoki GitHub Pages ham bo‘ladimi?
4. Toshkent yo‘l grafini (OSM ochiq ma’lumot) repoga qo‘shishga ruxsatmi?

## Handoff

- Ijrochi / Issue: Claude / #2
- Branch / PR / commit: `claude/issue-2-real-map` / hali PR yo‘q / shu reja commiti
- Tahrirlangan fayllar: faqat `docs/plans/issue-2-real-map.md`
- Test va natija: — (reja)
- Bloklovchi omil / keyingi qadam: direktor javoblari (10-bo‘lim); #1 kontrakti maydon nomlari
- Review: ChatGPT reja va #1 bilan moslikni ko‘rib chiqishi so‘raladi; kod — direktor tasdig‘idan keyin

## Direktor qarorlari (13.12.2026)

1. Demo — OpenStreetMap; asosiy tizim keyinchalik o‘z serverida. ✅
2. 3 filial koordinatasi to‘g‘ri; Sergili — Ilg‘or 4A bino koordinatasi. ✅ (`verified:true`, Sergili `precision:"building"`)
3. VPS yo‘q — bepul variant: **GitHub Pages** (main’ga merge’dan keyin yoqiladi). ✅
4. OSM yo‘l grafini repoga qo‘shishga ruxsat. ✅

## Amalga oshirishdagi farqlar

- Yo‘l grafi GitHub Actions orqali yig‘iladi (`.github/workflows/build-road-graph.yml`), chunki Claude sessiyasidan Overpass’ga ulanib bo‘lmaydi. Natija: 8 412 tugun, 11 417 qirra, ~2 080 km, 1,26 MB (mahalla ko‘chalarisiz).
- Simulyator Web Worker o‘rniga asosiy oqimda, kadrga 8 ms byudjet bilan ishlaydi — 193 mashina uchun yetarli; kerak bo‘lsa keyin Worker’ga ko‘chiriladi.
- Leaflet 1.9.4 repoga joylandi (`web/vendor/`, BSD-2) — CDN ishlamasa ham xarita ochiladi.
- Tile yuklanmasa, fon sifatida o‘zimizning OSM ko‘cha chizmamiz chiziladi (sxematik SVG o‘rniga) — bu yanada aniqroq.
