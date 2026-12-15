# Operativ xona — yopiq sinov

Bu #15 ustidagi o‘zgarish. Ishlayotgan deploymentni almashtirmang. Faqat admin boshqaradigan alohida Apps Script test nusxasi va sun’iy ma’lumotli fayllar bilan boshlang. LiveTwin.gs, LiveTwinPage.html, GarageScene.html Operations.html va RoomPlate.html birga kerak. Google sign-in, execute as user accessing the app. Ommaviy demo uchun jonli varaqni ishlatmang.

## Kirish

- LIVE_ACCESS varag‘ida A email, B rahbar yoki menejer, C menejer filiali, D HA. Takror, bo‘sh faollik, noaniq rol va noma’lum akkauntlar rad etiladi. LIVE_ACCESS va Apps Script tahririni faqat ishonchli administratorga bering.
- Script Properties → ROOM_SEATS: aynan to‘rtta turli obyektli JSON massiv. Har obyekt shakli {"email":"user@example.invalid","name":"Demo"}. Qiymatlar faqat shaxsiy muhitda. Bu sozlama bo‘lmasa rahbarlar jonli parkka ham kira olmaydi. Rollar brauzerda tanlanmaydi.
- COURT_OWNER_EMAIL: faqat bitta tasdiqlangan rahbarning Google akkaunti. COURT_PRIVATE_ID: faqat shu akkauntga ochiq alohida Google Sheet. Umumiy jilddan meros ruxsatlar ham bo‘lmasin. CASES varag‘i, birinchi qator: ID | Sud | Holat | Keyingi sana (A:D). Faqat yuqoridagi 100 ta satr, eng yaqin muddatlarni avval joylang. Bu read-only adapter, haqiqiy manbaga hali moslanmagan.
- Fayl ID, email, hujjat, sud ma’lumoti yoki haqiqiy skrinshotni GitHub’ga yozmang. Boshqa rahbarlar bilan bir brauzer profilini bo‘lishmang.
- Rahbar standart manzilda xonani, ?view=park orqali eski parkni ochadi. Menejer to‘g‘ridan-to‘g‘ri filialga tushadi. Apps Script rollari bevosita Sheets ruxsatlarini cheklamaydi: manbaga to‘liq huquq bo‘lsa, menejer uni ilovadan tashqarida o‘qishi mumkin. Bunday foydalanuvchilarni haqiqiy ma’lumotga ulashdan oldin filial bo‘yicha ajratilgan manba yoki alohida server kerak.

## Tekshiruv

node --test apps-script/live-twin/*.test.cjs — sun’iy ma’lumot, mock DOM va Canvas. Haqiqiy brauzer sinovi o‘rnini bosmaydi. Google sinov akkauntlari bilan to‘rtta profil, begona profil, menejer, huquqni bekor qilish va sahifani qayta ochishni sinang. Sud uchun vaqtinchalik ruxsat 30 daqiqagacha; muddati tugasa sahifani yangilang. Apps Script cache muddatdan oldin bo‘shashi mumkin. Jonli ma’lumot so‘rovi 60 soniyada, server keshi 60 soniyagacha. Ochiq tabda o‘zgarish keyingi so‘rovda ko‘rinadi.

Maket dekorativ; avtomobil shakllari soni, bino va avatarlar shartli. Ekrandagi raqamlar manbadan. Kassa ochiq smenalardagi ITOGO, foyda emas; 20+ daqiqa summa o‘zgarmagani buyurtma yo‘qligini isbotlamaydi.
