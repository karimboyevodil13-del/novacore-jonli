# Novacore jonli park

Novacore taksi parkining raqamli egizagi: Toshkent kartasida 3 filial (Salar, Olmazor, Sergili) va jonli mashinalar, har bir filialning 3D hovlisi (turargoh, zaryadka, remont, jarima maydoni, ofis xodimlari).

## Tuzilma
- `web/index.html` — 1-versiya: sxematik karta + 3D hovli, sinov ma'lumotlari bilan.

## Qoidalar (Claude va ChatGPT uchun)
- Repo **public**. Hech qachon yozilmaydi: API kalitlar, parollar, tokenlar, haydovchilarning telefoni / PINFL / prava ma'lumotlari, kassa raqamlari. Ular faqat VPS'dagi `.env` faylida turadi.
- Bir faylni ikki yordamchi bir vaqtda o'zgartirmaydi — har bir ish alohida branch'da, keyin `main`ga qo'shiladi.
- Har bir o'zgarish qisqa izoh bilan commit qilinadi.

## Rejadagi qadamlar
1. Haqiqiy karta (Leaflet + OpenStreetMap / Yandex Maps) VPS'da.
2. LIVE CONTROL / Yandex Fleet'dan jonli holat va kassa.
3. Mashinalar GPS koordinatalari (Yandex yoki treker).
4. Filial suratlari va chizmalari asosida haqiqiy 3D hovli.
