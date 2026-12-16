# LIVE TWIN — avtomatik o'rnatish (bir martalik sozlash)

Maqsad: PR main'ga qo'shilganda jonli sahifa kompyutersiz yangilansin.

- **staging** (sinov nusxasi) — main'ga har qo'shilishda o'zi yangilanadi.
- **production** (rahbarlar ishlatadigan) — faqat siz GitHub'da "Approve" bosganda. Buni telefondan ham qilsa bo'ladi.

Kompyuter faqat shu bir martalik sozlash va kelajakdagi yangi Google ruxsatlari ("Разрешить") uchun kerak.

## 1. Apps Script API'ni yoqish (1 daqiqa)

https://script.google.com/home/usersettings → **Google Apps Script API** → **Вкл**.

## 2. clasp kalitini olish (5 daqiqa, Windows)

1. https://nodejs.org → **LTS** versiyani o'rnating.
2. Пуск → `cmd` → quyidagini yozing:
   ```
   npm install -g @google/clasp@2.4.2
   clasp login
   ```
3. Brauzer ochiladi → karimboyevodil13@gmail.com → **Разрешить**. "Logged in" chiqadi.
4. `notepad %USERPROFILE%\.clasprc.json` → ichidagi hamma matnni nusxalang (Ctrl+A, Ctrl+C).

⚠️ Bu fayl — Google Apps Script loyihalaringizga kirish kaliti. Uni hech kimga yubormang, chatga, issue/PR'ga yozmang. Faqat 4-qadamdagi GitHub Secret'ga qo'ying.

## 3. Sinov nusxasini yaratish (3 daqiqa)

1. https://script.google.com → **NOVACORE LIVE TWIN** → Обзор → **Создать копию**. Nomi: `NOVACORE LIVE TWIN — STAGING`.
2. Nusxada: Начать развертывание → **Новое развертывание** → Веб-приложение, "От имени пользователя, который открывает", доступ "Все, у кого есть аккаунт Google" → Развернуть → **Разрешить**.
3. Nusxada: Параметры проекта → Script Properties → `ROOM_SEATS` (va kerak bo'lsa `COURT_*`) ni asl loyihadagidek kiriting — ChatGPT'ning [OPERATIONS.md](../apps-script/live-twin/OPERATIONS.md)iga qarang. **ROOM_SEATS bo'lmasa rahbarlar sahifaga kira olmaydi.**

Har ikki loyihadan ikki qiymat kerak:
- **Script ID**: Параметры проекта → "Идентификатор скрипта".
- **Deployment ID**: Начать развертывание → Управление развертываниями → "Идентификатор развертывания" (AKfy… bilan boshlanadi).

## 4. GitHub'ga kiritish (5 daqiqa)

Repo → **Settings → Environments**:

**staging** (New environment → `staging`) → Environment secrets → Add:

| Nomi | Qiymat |
|---|---|
| `CLASPRC_JSON` | 2-qadamdagi fayl matni |
| `LIVE_TWIN_SCRIPT_ID` | STAGING nusxaning Script ID |
| `LIVE_TWIN_DEPLOYMENT_ID` | STAGING nusxaning Deployment ID |
| `LIVE_CONTROL_ID` | LIVE CONTROL jadvalining ID'si (havoladagi /d/ va /edit orasidagi qism) |

**production** (New environment → `production`):
- ✅ **Required reviewers** → o'zingizni qo'shing (karimboyevodil13-del). Shunda production siz tasdiqlamaguncha o'rnatilmaydi va kalit ochilmaydi.
- Xuddi shu 4 ta secret, lekin Script ID va Deployment ID — **asl** NOVACORE LIVE TWIN loyihasiniki.

## 5. Sinab ko'rish

Actions → **Deploy LIVE TWIN** → Run workflow → `staging` → yashil ✅ bo'lsa staging havolasini oching.

Production uchun: Run workflow → `production` → sizga GitHub'dan xabar keladi → **Review deployments → Approve**.

## Xavfsizlik

- Repo ochiq, lekin Secrets hech kimga ko'rinmaydi; workflow PR'larda va fork'larda ishlamaydi.
- Repoga yozish huquqi bor har qanday odam (yoki siz ulagan AI) workflow'ni o'zgartirib staging kalitini ishlatishi nazariy jihatdan mumkin. Shuning uchun production'ga required reviewer shart, va repoga yozish huquqini faqat ishonchli kishilarga bering.
- Kalitni bekor qilish: https://myaccount.google.com/permissions → "Google Apps Script CLI" → Удалить доступ.
- Yangi Google ruxsati (scope) qo'shilsa, avtomatik o'rnatishdan keyin sahifani bir marta ochib **Разрешить** bosasiz.
- LIVE CONTROL loyihasi (GPS yig'uvchi) avtomatik o'rnatilmaydi — unda Bot.gs va boshqa fayllar bor. U bir marta qo'lda qo'shiladi.
