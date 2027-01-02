# NOVACORE DIGITAL TWIN V2.0

Novacore taksi parkining raqamli egizagi: Toshkent kartasida 3 filial (Salar, Olmazor, Sergili), avtomobillar, har bir filialning 3D hovlisi (turargoh, zaryadka, remont, jarima maydoni, ofis xodimlari).

**Joriy holat: V1.0 demo. V2.0 ishlab chiqish rejasida.** Hozirgi holat, haydovchi/xodimlar, davlat raqamlari va kassa qiymatlari sintetik; xarita sxematik, GPS va API ulanmagan. Filial pinlari asl faylda saqlangan, ularning aniqligi mustaqil tasdiqlanmagan.

## Demo ishga tushirish

1. Repozitoriyni klonlang: `git clone https://github.com/karimboyevodil13-del/novacore-jonli.git`.
2. `cd novacore-jonli` va `python -m http.server 8000` buyrug‘ini ishga tushiring.
3. Brauzerda `http://localhost:8000/web/`ni oching. Three.js/OrbitControls va fontlar uchun internet, 3D uchun WebGL kerak.

## Repo tuzilmasi

| Fayl | Maqsad |
|---|---|
| [web/index.html](web/index.html) | 1-versiya: sxematik xarita + 3D hovli, asl HTML sinov bazasi |
| [web/game/](web/game/index.html) | “Novacore Karyera” — 3D taksi o‘yini: haqiqiy OSM yo‘llari, sintetik binolar va iqtisod (`http://localhost:8000/web/game/`). Test: `node --test web/game/game.test.mjs` |
| [AGENTS.md](AGENTS.md) | ChatGPT, Claude va boshqa AI uchun umumiy ish tartibi |
| [CLAUDE.md](CLAUDE.md) | Claude uchun yo‘nalish va handoff |
| [TASKS.md](TASKS.md) | V2.0 roadmap, topshiriqlar va qabul mezonlari |
| [CHANGELOG.md](CHANGELOG.md) | Versiyalar tarixi |
| [.github/pull_request_template.md](.github/pull_request_template.md) | PR, test va review shabloni |

## Hamkorlik tartibi
Direktor topshiriq va yakuniy tasdiqni beradi. ChatGPT/Codex va Claude GitHub Issues/PR orqali, alohida branchlarda navbat bilan ishlaydi. Har ishda oldin main’ni tekshiring, Issue’ga ijrochi va fayllarni yozing, commit qiling, PR va test dalillarini qoldiring. Ikkinchi AI review qiladi; merge faqat direktor tasdig‘i bilan. Bir faylga bir vaqtda yozilmaydi. Aloqa avtomatik AI chat emas.

## Qoidalar va xavfsizlik
Repo **Public** (direktor tanlovi). API kalitlari, parollar, tokenlar, haqiqiy haydovchi telefoni/PINFL/prava/identifikatorlari, kassa raqamlari, GPS yoki operatsion ma’lumotlar repoga yozilmaydi. Secretlar faqat tasdiqlangan server secret store yoki .env, real ma’lumotlar esa himoyalangan backend/DBda saqlanadi. Github Pages yoki boshqa public deploymentga live ma’lumot uzatilmaydi. API integratsiyasi faqat ruxsatlar va direktor tasdig‘idan keyin.

## V2.0 roadmap
- [#1](https://github.com/karimboyevodil13-del/novacore-jonli/issues/1) Demo/live ma’lumotlarni ajratish
- [#2](https://github.com/karimboyevodil13-del/novacore-jonli/issues/2) Haqiqiy karta — Leaflet/OpenStreetMap yoki litsenziyalangan Yandex Maps, yo‘l animatsiyasi
- [#3](https://github.com/karimboyevodil13-del/novacore-jonli/issues/3) Filial suratlari/chizmalari asosida realistik 3D hovli
- [#4](https://github.com/karimboyevodil13-del/novacore-jonli/issues/4) LIVE CONTROL / Yandex Fleet / GPS / TAXI PARK OS adapterlari
- [#5](https://github.com/karimboyevodil13-del/novacore-jonli/issues/5) Direktor paneli, QA va reliz

Versiyalar SemVer orqali yuritiladi. V2.0.0 hali chiqarilmagan.
