# NOVACORE DIGITAL TWIN — umumiy AI qoidalari

Bu fayl ChatGPT/Codex, Claude va barcha loyiha ishtirokchilari uchun. Direktor — yakuniy qaror egasi. UI tili o‘zbek lotin, kod va commit izohlari qisqa va tushunarli bo‘lsin.

## Har ish seansi
1. Repo va `main`ning eng yangi holatini o‘qing; README, TASKS, CHANGELOG, ochiq Issue va PRlarni tekshiring.
2. Faqat bitta tasdiqlangan vazifani tanlang. Issue’ga ijrochi (ChatGPT yoki Claude), branch va tahrirlanadigan fayllarni izoh sifatida yozing. Agar boshqa AI shu faylda ishlayotgan bo‘lsa, kuting yoki boshqa vazifani tanlang.
3. Fresh main asosida `chatgpt/issue-N-slug` yoki `claude/issue-N-slug` branch yarating; boshqa AI branchini ruxsatsiz o‘zgartirmang.
4. Kichik commitlar: `feat(scope): description (#N)`, `fix`, `docs`, `test`, `refactor`. Force push va main’ni reset qilish taqiqlanadi.
5. Ishni sinang. PR oching, issue raqamiga link bering, qilingan ish, testlar, screenshot (faqat demo), cheklov va qolgan savollarni yozing. Ikkinchi AI review qiladi; direktor ma’qullamaguncha main’ga merge qilinmaydi.
6. PR merge qilinganda CHANGELOG va TASKS yangilanadi. Handoff: nima qilindi, fayllar, commit/PR, test, keyingi qadamni Issue/PR izohida qoldiring.

## Maxfiylik (PUBLIC repo)
API kalit, token, parol, haqiqiy haydovchi FIO/telefon/hujjat, davlat raqami, GPS telemetriya, moliyaviy hisobot, operatsion kassa va shaxsiy suratlar bu repoga, Issue, PR yoki commit tarixiga kiritilmaydi. Faqat sintetik demo va tasdiqlangan ommaviy ma’lumotlar. Secret faqat tasdiqlangan server secret store yoki .env (git ignored); frontendga kalit bermang. Live ma’lumot faqat autentifikatsiyalangan va ruxsatli backend orqali. API ulashdan avval direktor roziligi va tegishli ruxsatlar kerak. Real ma’lumotlar public deploymentga chiqmasin.

## Sifat
- Asl `web/index.html` demo bazasini regressiyasiz rivojlantiring. Filiallar/filtrlar, 3D sahna, avtomobil va ofis kartalari saqlansin.
- Koordinatalar va haqiqiy 3D sahnalar tasdiqlanmaguncha demo/konsept; soxta GPS, kassani real deb ko‘rsatmang.
- 390px mobil va 1440px desktop; keyboard, reduced motion, loading/error/offline va 3D fallback; browser konsol xatolarini tekshiring. Xarita/3D aktivlari litsenziyasi va attributionni saqlang.
- Har bir PRda manual yoki avtomatik test dalili, demo/live holati, xavfsizlik va ulanish cheklovlari bo‘lsin.
- Bu repo uchun avtomatik AI-to-AI chat sozlanmagan. GitHub issues/PR/handoff — umumiy aloqa kanali; direktor zarur bo‘lsa har ikki AIni navbat bilan ishga tushiradi.

## Versiyalar
SemVer: v1.0.0 — boshlang‘ich demo bazasi; v2.0.0 — keyingi rejalashtirilgan reliz (hali chiqarilmagan). v2.0.0-alpha.N — sinov versiyalari, patch — tuzatish. Tag/release faqat test va direktor roziligidan keyin. Main — barqaror; feature branch — ish jarayoni.
