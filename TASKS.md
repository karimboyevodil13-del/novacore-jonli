# V2.0 ish rejasi

GitHub Issues — holat va handoff uchun asosiy manba. Quyidagi rol va tartib taklif; direktor tasdiqlaydi. PR merge bo‘lmaguncha vazifa bajarilgan hisoblanmaydi.

| Ustuvorlik | Issue | Yo‘nalish | Taklif etilgan ijrochi | Bog‘liqlik |
|---|---|---|---|---|
| P0 | [#1](https://github.com/karimboyevodil13-del/novacore-jonli/issues/1) | Demo/live data contract | ChatGPT | — |
| P1 | [#2](https://github.com/karimboyevodil13-del/novacore-jonli/issues/2) | Haqiqiy xarita va marshrut | Claude | #1 |
| P1 | [#3](https://github.com/karimboyevodil13-del/novacore-jonli/issues/3) | Realistik 3D filiallar | Claude | #1; bir fayl bo‘lsa #2 bilan navbat |
| P2 | [#4](https://github.com/karimboyevodil13-del/novacore-jonli/issues/4) | Yandex/GPS/TAXI PARK OS adapter | ChatGPT | #1; ruxsatlar |
| P2 | [#5](https://github.com/karimboyevodil13-del/novacore-jonli/issues/5) | Direktor paneli, QA, reliz | Ikkalasi, navbatma-navbat | #1–#4 |

## Handoff formati
- Ijrochi / Issue:
- Branch / PR / commit:
- Tahrirlangan fayllar:
- Test va natija:
- Bloklovchi omil / keyingi qadam:
- Review yoki direktor tasdig‘i kerakmi:

## Reliz oldidan
- [ ] Mock va haqiqiy data ajratilgan; stale/offline ko‘rsatiladi.
- [ ] Filial koordinatalari va 3D manbalari tekshirilgan yoki konsept deb belgilangan.
- [ ] Mobil/desktop va mavjud funksiyalar sinovdan o‘tgan.
- [ ] Maxfiylik auditi va xarita/3D litsenziyasi OK.
- [ ] Review, changelog va direktor tasdig‘i bor.

## Holat — 13.12.2026
| Issue | Holat |
|---|---|
| #1 data contract | ✅ main (#7) |
| #2 haqiqiy xarita | ✅ main (#9); GPS — keyingi bosqich |
| #3 3D garajlar | 🟡 konsept main'da (#12, #14); haqiqiy suratlar/chizmalar kutilmoqda |
| #4 adapter / LIVE CONTROL | ✅ frontend (#11) va jonli sahifa (#13) main'da; backend mock #6 — draft |
| #5 QA / reliz | ⏳ GitHub Pages, v2.0.0-alpha.1 tegi — direktor tasdig'idan keyin |

## 16.12.2026 — #4 / #5
#20, #21 va #15: kod birlashtirildi. Keyingi qadamlar: alohida test muhiti, 4 akkaunt, menejerlarga manbani ajratish, yopiq CASES, Google OAuth, brauzer testi va nazoratli deploy. [Yo‘riqnoma](apps-script/live-twin/OPERATIONS.md).
