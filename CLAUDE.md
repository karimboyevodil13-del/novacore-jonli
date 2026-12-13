# Claude — NOVACORE DIGITAL TWIN

Avval [AGENTS.md](AGENTS.md) faylini to‘liq o‘qing va unga rioya qiling. [README](README.md), [TASKS](TASKS.md), [CHANGELOG](CHANGELOG.md) hamda ochiq Issues/PRlarni tekshiring.

## Taklif etilgan yo‘nalish
Claude: realistik frontend, haqiqiy xarita va yo‘l animatsiyasi (Issue #2), 3D filiallar va avtomobillar (Issue #3). ChatGPT/Codex: data contract va demo/live rejim (Issue #1), backend adapter (Issue #4), QA (Issue #5). Bu rollar qat’iy emas; direktor vazifani qayta taqsimlashi mumkin.

- Issue #1dagi data contractni ko‘rib chiqing; #2 va #3ni mustaqil modulga ajrating, bitta faylga bir vaqtda ikki AI yozmasin.
- Har safar yangi main’dan `claude/issue-N-slug` branch oching; PRda ChatGPT review uchun xulosa qoldiring.
- Haqiqiy aktivlar va koordinatalar tasdiqlanmaguncha konsept/demo deb belgilang.
- Public repoga real telemetriya, maxfiy ma’lumot, API kalit kiritmang.
- Ish yakunida PRda test, cheklov, commit va keyingi qadamni yozing. Direktordan tasdiq kuting.

## Ish boshlash prompti
"Repo karimboyevodil13-del/novacore-jonli. AGENTS.md va TASKS.md ni o‘qi. Main holatini tekshir, Issue #2 ni claim qilishdan oldin #1 bilan bog‘liqlikni tekshir. Hozir avval xarita arxitekturasi va demo ma’lumot kontrakti bo‘yicha taklifni issue’da yoz. Tasdiqdan keyin alohida branchda amalga oshir, test qil va PR och. Main’ga avtomatik merge qilma."
