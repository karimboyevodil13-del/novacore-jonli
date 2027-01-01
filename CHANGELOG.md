# Changelog

## [Unreleased] — V2.0

### Jarvis, 1-bosqich (ko‘rib chiqishda)
- `web/jarvis.html`: o‘zbekcha ovozli yordamchi. Park savollari, xarita va 3D garajni boshqarish, kunlik hisobot, eslatma va vazifalar. AI va kalit yo‘q, demo ma’lumot.
- `map-view.js`: ichki `NC.control` (filtr, mashina tanlash).

### 16.12.2026 — GitHub integratsiyasi
- #20, #21 (#4): Yandex buyurtma GPS, yo‘l tarixi, issiqlik xaritasi va kunlik hisobot.
- #15 (#5): operativ xona, rollar, yopiq reyestr adapteri, filial nazorati. GPS vaqt chegaralari, hisobotlar va ruxsatni bekor qilish birlashtirildi. Apps Script deploy va OAuth alohida.

### 13.12.2026 — birlashtirildi (direktor tasdig'i bilan)
- **#7 (#1)** Umumiy data contract `1.0-draft`: kanonik statuslar, demo/live ajratish, freshness, null-aware KPI (`web/data/`).
- **#9 (#2)** Haqiqiy Toshkent xaritasi (`web/map.html`): Leaflet + OpenStreetMap, OSM yo'l grafi, ko'chalar bo'ylab DEMO harakat, fallback.
- **#10 (#8)** Vizual sifat qatlami: xarita sifati paneli, qayta urinish, yaqin zoomda mashina siluetlari.
- **#12 (#3)** Orzu garajlari 3D konsepti (`web/garage.html`).
- **#11 (#4)** Frontend fleet-client: provider snapshot → shared konvert, manbaga bog'liq freshness, polling, 401/403 tozalash.
- **#13 + #14 (#4, #3)** LIVE CONTROL jonli sahifasi (Apps Script, Google login + allowlist) va unga ulangan 3D garajlar. Ichki deploy: v3.
- Testlar: fleet-contract 10, fleet-client 17, map-quality 4, garage layout 4 + framing 4, garage-integration 6 — hammasi o'tdi.

- AI hamkorligi uchun AGENTS.md, CLAUDE.md va TASKS.md yaratildi.
- GitHub Issues #1–#5 orqali rejalashtirish boshlandi.
- Haqiqiy xarita, 3D hovlilar, backend integratsiya va live dashboard — rejalashtirilgan, hali bajarilmagan.

## [1.0.0] — demo baseline (tag emas)
- `web/index.html`: sxematik Toshkent xaritasi, uch filial, sintetik avtomobillar va xodimlar, kassalar, 3D hovlilar.
- Asosiy HTML: yuklangan “Novacore jonli park.html” bilan baytma-bayt bir xil.
- Tashqi Three.js, OrbitControls va font CDNlariga bog‘liq; haqiqiy GPS/API yo‘q.
