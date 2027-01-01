# Jarvis — ovozli yordamchi (1-bosqich)

Ochish: `python -m http.server 8000` → `http://localhost:8000/web/jarvis.html`. Mikrofon faqat `localhost` yoki HTTPS’da ishlaydi.

## Nima qiladi
- **Savol:** “Sergilida nechta mashina bo‘sh?”, “Olmazorda-chi?”, “Kassa qancha?”, “12-mashina qayerda?”
- **Boshqaruv:** “Olmazorni ko‘rsat”, “Salar garajini och”, “Tungi rejim”, “Hammasini ko‘rsat”
- **Hisobot:** “Kunlik hisobot”, “Salar hisoboti”, “Qanday muammolar bor?”
- **Shaxsiy:** “Soat 18:00 da eslat: …”, “Vazifa qo‘sh: …”, “Birinchi vazifa bajarildi”

“Doim tinglash” yoqilsa, buyruq “Jarvis” so‘zi bilan boshlanadi.

## Tuzilishi
| Fayl | Vazifa |
|---|---|
| `web/jarvis/brain.mjs` | Gap → javob va amal. DOM va tarmoqsiz |
| `web/jarvis/uzbek.mjs` | Sonlar, kirill/lotin, talaffuz |
| `web/jarvis/memo.mjs` | Eslatma, vazifa, vaqtni tushunish |
| `web/jarvis/voice.mjs` | Mikrofon va ovoz |
| `web/jarvis/ring.mjs`, `jarvis.mjs` | Ekran |

Raqamlar ochiq turgan xaritaning o‘zidan olinadi, shuning uchun ular bir xil. Test: `node --test web/jarvis/brain.test.mjs`.

## Cheklovlar
- Nutqni brauzer xizmati matnga aylantiradi (Chrome’da audio Google’ga boradi).
- O‘zbekcha ovoz qurilmaga bog‘liq; bo‘lmasa turkcha ovoz ishlatiladi.
- Eslatma faqat sahifa ochiq turganda ishlaydi, ma’lumoti `localStorage`da.
- Kalendar, pochta va erkin suhbat yo‘q.

## 2-bosqich (direktor tasdig‘i kerak)
Himoyalangan backend orqali AI: `respond()` `ok: false` qaytargan gaplar serverga yuboriladi. Kalit faqat serverda. Jonli ma’lumot faqat login ortidagi sahifada.
