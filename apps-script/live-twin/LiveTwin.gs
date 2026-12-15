/**
 * NOVACORE LIVE TWIN — LIVE CONTROL ichidagi himoyalangan jonli park sahifasi (Issue #4, Claude).
 *
 * Qayerda ishlaydi: ALOHIDA (standalone) Apps Script loyihasida — LIVE CONTROL loyihasidagi mavjud doGet/doPost'larga tegmaslik uchun.
 *   LIVE CONTROL fayli Script Properties → LIVE_CONTROL_ID orqali ochiladi (ID repoga yozilmaydi).
 * Kim ochadi: faqat LIVE_ACCESS varag'idagi ruxsat berilgan Gmail'lar (Google login majburiy).
 * Bu faylda hech qanday kalit, email, ID yoki haqiqiy ma'lumot YO'Q — hammasi Google faylining o'zida qoladi.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: "User accessing the web app",
 *         Who has access: "Anyone with Google account". Foydalanuvchi LIVE CONTROL faylini ko'ra olishi kerak.
 * Ma'lumot: faqat O'QISH. Yozadi faqat: LIVE_ACCESS (ltSetup) va LIVE_GPS!B1 "sahifa ochiq" belgisi.
 */
function ltSS_() {
  // ID repoga yozilmaydi: Script Properties → LIVE_CONTROL_ID, yoki faqat shaxsiy loyihadagi LiveTwinConfig.gs
  const id = PropertiesService.getScriptProperties().getProperty('LIVE_CONTROL_ID') ||
    (typeof LIVE_CONTROL_ID_LOCAL !== 'undefined' ? LIVE_CONTROL_ID_LOCAL : '');
  if (!id) throw new Error('CONFIG: LIVE_CONTROL_ID kiritilmagan');
  return SpreadsheetApp.openById(id);
}
const LT = {
  ACCESS: 'LIVE_ACCESS',
  GPS: 'LIVE_GPS',          // LIVE CONTROL loyihasidagi GpsSync.gs yozadi
  GPS_MAX_AGE_MIN: 15,      // 15 daqiqadan eski nuqta ko'rsatilmaydi
  TRACKS: 'LIVE_TRACKS',    // GpsSync.gs yozadi: zakaz olingan joyi + yo'li (yo'l izi, issiqlik xaritasi)
  REPORT_MAX_DAYS: 62,      // hisobot: oxirgi 2 oygacha
  NAZORAT: 'JONLI NAZORAT',
  CARS: 'AVTOMOBILLAR BAZASI',
  BRANCHES: ['OLMAZOR', 'SALAR', 'SERGILI'],
  TZ: 'Asia/Tashkent',
  CACHE_SEC: 60,
  IDLE_FREE_MIN: 20,   // 20+ daq summa o'zgarmasa — "liniyada, bo'sh"
  IDLE_ALERT_MIN: 30,  // 30+ daq — nazorat belgisi
  ENDED_MIN: 240       // 240+ daq — smena tugagan bo'lishi mumkin
};

/* ------------------------------------------------------------------ kirish ------------------------------------------------------------------ */

function doGet(e) {
  const acc = ltAccess_();
  if (!acc) {
    const email = Session.getActiveUser().getEmail() || 'aniqlanmadi';
    return HtmlService.createHtmlOutput(
      '<div style="font:16px system-ui;padding:32px;max-width:520px">' +
      '<h2>Ruxsat yo‘q</h2><p>Bu sahifa faqat ruxsat berilgan xodimlar uchun.</p>' +
      '<p>Sizning akkauntingiz: <b>' + ltEsc_(email) + '</b></p>' +
      '<p>Ruxsat olish uchun rahbariyatga murojaat qiling.</p></div>'
    ).setTitle('Ruxsat yo‘q');
  }
  if (acc.room && (!e || !e.parameter || e.parameter.view !== 'park')) {
    const page = HtmlService.createTemplateFromFile('Operations');
    page.pass = '';
    if (acc.room.legal) {
      page.pass = Utilities.getUuid();
      CacheService.getUserCache().put('room:' + page.pass, acc.email, 1800);
    }
    page.parkUrl = ScriptApp.getService().getUrl() + '?view=park';
    return page.evaluate().setTitle('NOVACORE • Operativ xona')
      .addMetaTag('viewport','width=device-width, initial-scale=1');
  }
  const t = HtmlService.createTemplateFromFile('LiveTwinPage');
  t.role = acc.role;
  t.branch = acc.branch || '';
  return t.evaluate()
    .setTitle('Novacore — jonli park')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Har bir so'rovda qayta tekshiriladi. Natija: {email, role:'rahbar'|'menejer', branch} yoki null. */
function ltAccess_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  if (!email) return null;
  const sh = ltSS_().getSheetByName(LT.ACCESS);
  if (!sh) return null;
  const rows = sh.getDataRange().getDisplayValues().slice(1);
  if (rows.filter(r => String(r[0]).trim().toLowerCase() === email).length !== 1) return null;
  for (const r of rows) {
    if (String(r[0]).toLowerCase().trim() !== email) continue;
    if (!/^(ha|yes|1|true)$/i.test(String(r[3] || '').trim())) return null;
    const role = String(r[1]).toLowerCase().trim();
    const branch = String(r[2] || '').toUpperCase().trim();
    if (role === 'rahbar') {
      const room = ltSeat_(email);
      return room ? { email, role, branch: '', room } : null;
    }
    if (role === 'menejer' && LT.BRANCHES.indexOf(branch) >= 0) return { email, role, branch };
    return null;
  }
  return null;
}

/** Bir martalik: LIVE_ACCESS varag'ini yaratadi (egasi rahbar sifatida). Mavjud bo'lsa tegmaydi. */
function ltSetup() {
  const ss = ltSS_();
  let sh = ss.getSheetByName(LT.ACCESS);
  if (sh) return 'LIVE_ACCESS allaqachon bor';
  sh = ss.insertSheet(LT.ACCESS);
  sh.getRange(1, 1, 1, 5).setValues([['Email (Gmail)', 'Rol: rahbar / menejer', 'Filial (menejer uchun)', 'Faol: HA / YO‘Q', 'Izoh']]).setFontWeight('bold');
  sh.getRange(2, 1, 1, 5).setValues([[Session.getEffectiveUser().getEmail(), 'rahbar', '', 'HA', 'egasi']]);
  sh.setFrozenRows(1);
  return 'LIVE_ACCESS yaratildi';
}

/* ------------------------------------------------------------------ ma'lumot ------------------------------------------------------------------ */

/** Sahifa shu funksiyani chaqiradi. Natija — shared contract (#7) konverti, mode:"live". */
function getLiveSnapshot() {
  const acc = ltAccess_();
  if (!acc) throw new Error('AUTH_FAILED');
  const key = 'lt:' + (acc.branch || 'ALL');
  const cache = CacheService.getScriptCache();
  // GPS sinxroni faqat sahifa ochiq bo'lsa ishlaydi: daqiqada bir "ko'rildi" belgisi (yozish huquqi bo'lmasa — jim o'tamiz)
  if (!cache.get('lt:hb')) {
    try { const g = ltSS_().getSheetByName(LT.GPS); if (g) g.getRange('B1').setValue(new Date()); } catch (e) { /* faqat ko'rish huquqi */ }
    cache.put('lt:hb', '1', 60);
  }
  const hit = cache.get(key);
  if (hit) return hit;
  const env = ltBuild_(acc.branch);
  const json = JSON.stringify(env);
  try { cache.put(key, json, LT.CACHE_SEC); } catch (e) { /* 100 KB dan katta bo'lsa keshlamaymiz */ }
  return json;
}

function ltBuild_(onlyBranch) {
  const ss = ltSS_();
  const now = new Date();

  // 1) Avtomobillar
  const carRows = ss.getSheetByName(LT.CARS).getDataRange().getDisplayValues();
  const h = carRows[0];
  const ci = name => h.indexOf(name);
  const C = { id: ci('ID'), plate: ci('Davlat raqami'), canon: ci('Canonical'), marka: ci('Marka'), model: ci('Model'), mchj: ci('MChJ'), filial: ci('Filial'), holat: ci('Holat') };
  const cars = carRows.slice(1).filter(r => r[C.id] && String(r[C.holat]).toUpperCase() === 'FAOL')
    .map(r => ({ id: r[C.id], plate: r[C.plate], canon: ltCanon_(r[C.canon] || r[C.plate]), model: (r[C.marka] + ' ' + r[C.model]).trim(), mchj: r[C.mchj], filial: String(r[C.filial]).toUpperCase().trim() }))
    .filter(c => LT.BRANCHES.indexOf(c.filial) >= 0 && (!onlyBranch || c.filial === onlyBranch));

  // 2) Jonli nazorat — ochiq sessiyalar
  const nz = ss.getSheetByName(LT.NAZORAT).getDataRange().getDisplayValues();
  const dataTs = ltParseTs_(String(nz[1] && nz[1][0] || ''), now) || null;
  const open = {};
  for (let i = 4; i < nz.length; i++) {
    const r = nz[i];
    if (!r[1]) continue;
    open[ltCanon_(r[1])] = { filial: String(r[0]).toUpperCase(), driver: r[2], smena: String(r[3]).trim(), lastChange: ltParseShortTs_(r[4], now), minutes: ltNum_(r[5]), summa: ltNum_(r[6]), last60: ltNum_(r[8]) };
  }

  // 3) Smena jurnallari (bugun va kecha) — soatlik daromad, ITOGO, zakaz, kassa holati
  const day = d => Utilities.formatDate(d, LT.TZ, 'dd.MM.yyyy');
  const dates = [day(now), day(new Date(now.getTime() - 864e5))];
  const rowsByCanon = {};
  LT.BRANCHES.forEach(b => {
    if (onlyBranch && b !== onlyBranch) return;
    dates.forEach((d, di) => {
      const sh = ss.getSheetByName(b + ' ' + d);
      if (!sh) return;
      ltParseJournal_(sh.getDataRange().getDisplayValues()).forEach(x => {
        x.dayRank = di;
        (rowsByCanon[x.canon] = rowsByCanon[x.canon] || []).push(x);
      });
    });
  });

  // 3b) GPS (faqat zakazdagi mashinalar — Yandex orders/track)
  const gps = {};
  let gpsSynced = null, gpsStatus = '';
  const gsh = ss.getSheetByName(LT.GPS);
  if (gsh && gsh.getLastRow() >= 1) {
    const gv = gsh.getDataRange().getValues();
    const g3 = gv[0][3] ? new Date(gv[0][3]) : null; gpsSynced = g3 && !isNaN(g3) ? g3 : null;
    gpsStatus = String(gv[0][5] || '');
    for (let i = 2; i < gv.length; i++) {
      const r = gv[i], t = r[6] ? new Date(r[6]) : null;
      if (!r[0] || !t || isNaN(t) || t > now || r[1] === '' || r[2] === '' || now - t >= LT.GPS_MAX_AGE_MIN * 60e3) continue;
      const lat = Number(r[1]), lon = Number(r[2]);
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
      gps[ltCanon_(r[0])] = { lat, lon, headingDeg: r[3] === '' ? null : Number(r[3]), speedKmh: r[4] === '' ? null : Number(r[4]), accuracyM: null, ts: t, yandexStatus: String(r[5] || '') };
    }
  }

  // 4) Konvert
  const iso = d => d ? Utilities.formatDate(d, LT.TZ, "yyyy-MM-dd'T'HH:mm:ss") + '+05:00' : null;
  const vehicles = cars.map(c => {
    const o = open[c.canon];
    let status = 'unknown', flags = [], shift = null;
    if (o) {
      status = o.minutes >= LT.ENDED_MIN ? 'offline' : o.minutes >= LT.IDLE_FREE_MIN ? 'line_free' : 'line_order';
      if (o.minutes >= LT.IDLE_ALERT_MIN) flags.push('no_orders_30m');
      if (o.minutes >= LT.ENDED_MIN) flags.push('shift_maybe_ended');
      // Avval smena mos qator; Salar'da 11:00 guruhi 04:00 blokida yoziladi — shuning uchun mos kelmasa, shu mashinaning boshqa qatori
      const rows = rowsByCanon[c.canon] || [];
      const bySmena = rows.filter(x => o.smena && x.smena === o.smena);
      const cand = (bySmena.length ? bySmena : rows)
        .sort((a, b) => (a.kassa === 'YOPILDI') - (b.kassa === 'YOPILDI') || a.dayRank - b.dayRank)[0];
      shift = {
        shiftId: null, driverRef: null, driverDisplay: o.driver || (cand && cand.driver) || null,
        start: cand ? cand.start || null : null, end: cand ? cand.end || null : null, smena: o.smena || null,
        kassaUzs: cand && cand.itogo != null ? cand.itogo : null,
        grossUzs: cand && cand.gross != null ? cand.gross : o.summa,
        orders: cand && cand.zakaz != null ? cand.zakaz : null,
        km: cand ? cand.km : null,
        lastOrderTs: iso(o.lastChange),
        idleMinutes: o.minutes, last60Uzs: o.last60,
        hourly: cand ? cand.hours : [],
        kassaClosed: cand ? cand.kassa === 'YOPILDI' : null,
        plan: cand ? cand.sharti : null
      };
    }
    return {
      vehicleId: c.id, label: c.plate, model: c.model || null, companyId: c.mchj || null,
      branchId: c.filial.toLowerCase(), shiftGroupId: null, tariff: null,
      status, statusSource: 'live_control', statusTs: iso(dataTs),
      // Joylashuv faqat Yandex GPS bo'lsa (zakazdagi mashina); aks holda null — to'qilmaydi
      position: gps[c.canon] ? { lat: gps[c.canon].lat, lon: gps[c.canon].lon, headingDeg: gps[c.canon].headingDeg, speedKmh: gps[c.canon].speedKmh, accuracyM: null } : null,
      telemetrySource: gps[c.canon] ? 'yandex' : 'live_control', telemetryTs: gps[c.canon] ? iso(gps[c.canon].ts) : null,
      shift, flags
    };
  });

  return {
    schemaVersion: '1.0-draft', mode: 'live', generatedAt: iso(now),
    source: { name: 'live_control', dataTs: iso(dataTs), ageMin: dataTs ? Math.round((now - dataTs) / 60000) : null,
      gps: { syncedAt: iso(gpsSynced), ageMin: gpsSynced ? Math.round((now - gpsSynced) / 60000) : null, points: vehicles.filter(v=>v.position).length, status: gpsStatus } },
    scope: onlyBranch || 'ALL',
    branches: [
      { branchId: 'salar', name: 'Salar', address: "Universitet ko'chasi, 71A", location: { lat: 41.375502, lon: 69.348696, verified: true } },
      { branchId: 'olmazor', name: 'Olmazor', address: "G'alaba ko'chasi, 1A", location: { lat: 41.354011, lon: 69.230578, verified: true } },
      { branchId: 'sergili', name: 'Sergili', address: "Ilg'or ko'chasi, 4A", location: { lat: 41.22976, lon: 69.249284, verified: true, precision: 'building' } }
    ].filter(b => !onlyBranch || b.branchId === onlyBranch.toLowerCase()),
    vehicles, staff: []
  };
}

/** "FILIAL dd.mm.yyyy" smena jurnali: ▶ sarlavha qatori, keyin har bir haydovchi qatori. */
function ltParseJournal_(v) {
  const out = [];
  let H = null, smena = '';
  for (let i = 0; i < v.length; i++) {
    const r = v[i];
    if (r[0] === '▶') {
      const idx = n => r.indexOf(n);
      const sharti = idx('Sharti'), gross = idx('JAMI gross');
      H = { plate: 1, driver: idx('Haydovchi'), start: idx('Boshladi'), end: idx('Tugatdi'), sharti, gross, itogo: idx('ITOGO kassa'), zakaz: idx('Zakaz'), km: idx('Km'), kassa: idx('Kassa'), h0: sharti + 1, h1: gross, hdr: r };
      smena = String(r[1] || '').split('·').pop().trim(); // "SALAR · 04:00–16:00" → "04:00–16:00"
      continue;
    }
    if (!H || !/^\d+$/.test(String(r[0]).trim()) || !r[1]) continue;
    const hours = [];
    for (let k = H.h0; k < H.h1; k++) hours.push({ h: H.hdr[k], v: ltNum_(r[k]) });
    out.push({
      canon: ltCanon_(r[H.plate]), driver: r[H.driver], start: r[H.start], end: r[H.end], sharti: ltNum_(r[H.sharti]),
      gross: ltNum_(r[H.gross]), itogo: ltNum_(r[H.itogo]), zakaz: ltNum_(r[H.zakaz]), km: ltNum_(r[H.km]),
      kassa: String(r[H.kassa] || '').toUpperCase(), smena, hours
    });
  }
  return out;
}

/* ------------------------------------------------------------------ yo'l izi, issiqlik, hisobot ------------------------------------------------------------------ */

/** Ruxsat berilgan mashinalar: canon → {id, filial}. Menejer faqat o'z filialini ko'radi. */
function ltAllowedCars_(ss, acc) {
  const v = ss.getSheetByName(LT.CARS).getDataRange().getDisplayValues(), h = v[0];
  const I = n => h.indexOf(n), id = I('ID'), pl = I('Davlat raqami'), cn = I('Canonical'), fl = I('Filial'), ho = I('Holat');
  const out = {};
  v.slice(1).forEach(r => {
    const f = String(r[fl]).toUpperCase().trim();
    if (!r[id] || String(r[ho]).toUpperCase() !== 'FAOL' || LT.BRANCHES.indexOf(f) < 0 || (acc.branch && f !== acc.branch)) return;
    out[ltCanon_(r[cn] || r[pl])] = { id: String(r[id]), filial: f };
  });
  return out;
}

/** LIVE_TRACKS: bugungi (Toshkent) qatorlar. */
function ltTrackRows_(ss, dayKey) {
  const sh = ss.getSheetByName(LT.TRACKS);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues().filter(r => String(r[2]) === dayKey);
}

/** Mashinaning bugungi zakazlari yo'li. Zakaz ID sahifaga berilmaydi. */
function getCarTrail(vehicleId) {
  const acc = ltAccess_();
  if (!acc) throw new Error('AUTH_FAILED');
  const ss = ltSS_(), cars = ltAllowedCars_(ss, acc);
  const canon = Object.keys(cars).filter(c => cars[c].id === String(vehicleId))[0];
  if (!canon) throw new Error('AUTH_FAILED');
  const dayKey = Utilities.formatDate(new Date(), LT.TZ, 'yyyy-MM-dd');
  const trips = ltTrackRows_(ss, dayKey).filter(r => r[1] === canon).map(r => {
    const t0 = r[9] ? Date.parse(r[9] instanceof Date ? r[9].toISOString() : r[9]) : NaN;
    const pts = String(r[8] || '').split(';').filter(Boolean).map(x => { const a = x.split(','); return [Number(a[0]), Number(a[1]), isFinite(t0) ? t0 + Number(a[2]) * 1000 : null]; })
      .filter(p => isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
    const ts = x => x ? (x instanceof Date ? x.toISOString() : String(x)) : null;
    return { booked: ts(r[3]), ended: ts(r[4]), status: String(r[5] || ''), pick: isFinite(r[6]) && r[6] !== '' ? [Number(r[6]), Number(r[7])] : null, pts };
  }).sort((a, b) => String(a.booked).localeCompare(String(b.booked)));
  return JSON.stringify({ vehicleId: String(vehicleId), day: dayKey, trips });
}

/** Bugungi zakazlar olingan joylari: [lat, lon, soat(0-23, Toshkent)]. Faqat ruxsat berilgan filial mashinalari. */
function getHeat() {
  const acc = ltAccess_();
  if (!acc) throw new Error('AUTH_FAILED');
  const cache = CacheService.getScriptCache(), key = 'lt:heat:' + Utilities.formatDate(new Date(), LT.TZ, 'yyyy-MM-dd') + ':' + (acc.branch || 'ALL');
  const hit = cache.get(key);
  if (hit) return hit;
  const ss = ltSS_(), cars = ltAllowedCars_(ss, acc);
  const dayKey = Utilities.formatDate(new Date(), LT.TZ, 'yyyy-MM-dd');
  const pts = [];
  ltTrackRows_(ss, dayKey).forEach(r => {
    if (!cars[r[1]] || r[6] === '' || r[7] === '') return;
    const lat = Number(r[6]), lon = Number(r[7]);
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    const b = r[3] instanceof Date ? r[3] : new Date(r[3]);
    const hr = isNaN(b) ? null : Number(Utilities.formatDate(b, LT.TZ, 'H'));
    pts.push([Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4, hr]);
  });
  const json = JSON.stringify({ day: dayKey, points: pts });
  try { cache.put(key, json, 120); } catch (e) { /* katta */ }
  return json;
}

/**
 * Kunlik hisobot (smena jurnallaridan). dateStr: "yyyy-MM-dd"; bo'sh bo'lsa — kecha.
 * Mazmuni: filial bo'yicha smenalar, ITOGO kassa, gross, zakaz, km, kassa yopilgan/ochiq, TOP-5 haydovchi, soatlik gross.
 */
function getDayReport(dateStr) {
  const acc = ltAccess_();
  if (!acc) throw new Error('AUTH_FAILED');
  const now = new Date();
  let d = /^\d{4}-\d\d-\d\d$/.test(String(dateStr || '')) ? Utilities.parseDate(dateStr + ' 12:00', LT.TZ, 'yyyy-MM-dd HH:mm') : new Date(now.getTime() - 864e5);
  const dateKey = Utilities.formatDate(d, LT.TZ, 'yyyy-MM-dd');
  const todayKey = Utilities.formatDate(now, LT.TZ, 'yyyy-MM-dd');
  if ((dateStr && dateKey !== String(dateStr)) || dateKey > todayKey || Date.parse(todayKey) - Date.parse(dateKey) >= LT.REPORT_MAX_DAYS * 864e5) throw new Error('Sana oralig‘i: oxirgi ' + LT.REPORT_MAX_DAYS + ' kun');
  const cache = CacheService.getScriptCache(), dayKey = Utilities.formatDate(d, LT.TZ, 'yyyy-MM-dd');
  const key = 'lt:rep:' + (acc.branch || 'ALL') + ':' + dayKey, isToday = dayKey === Utilities.formatDate(now, LT.TZ, 'yyyy-MM-dd');
  const hit = cache.get(key);
  if (hit) return hit;
  const ss = ltSS_(), label = Utilities.formatDate(d, LT.TZ, 'dd.MM.yyyy');
  const sumKnown = (rows, f) => { const v = rows.map(f).filter(x => x != null); return { v: v.length ? v.reduce((a, b) => a + b, 0) : null, k: v.length, t: rows.length }; };
  const branches = [], allRows = [];
  LT.BRANCHES.forEach(b => {
    if (acc.branch && b !== acc.branch) return;
    const sh = ss.getSheetByName(b + ' ' + label);
    if (!sh) { branches.push({ branch: b, found: false }); return; }
    const rows = ltParseJournal_(sh.getDataRange().getDisplayValues());
    rows.forEach(r => { r.branch = b; allRows.push(r); });
    const hourly = {};
    rows.forEach(r => r.hours.forEach(x => { if (x.v != null) hourly[x.h] = (hourly[x.h] || 0) + x.v; }));
    branches.push({
      branch: b, found: true, shifts: rows.length,
      itogo: sumKnown(rows, r => r.itogo), gross: sumKnown(rows, r => r.gross), orders: sumKnown(rows, r => r.zakaz), km: sumKnown(rows, r => r.km),
      kassaClosed: rows.filter(r => r.kassa === 'YOPILDI').length,
      zeroOrders: rows.filter(r => r.zakaz === 0).length,
      hourly: Object.keys(hourly).sort().map(h => ({ h, v: hourly[h] }))
    });
  });
  const top = allRows.filter(r => r.itogo != null).sort((a, b) => b.itogo - a.itogo).slice(0, 5)
    .map(r => ({ driver: r.driver || null, branch: r.branch, itogo: r.itogo, orders: r.zakaz, smena: r.smena }));
  const low = allRows.filter(r => r.itogo != null).sort((a, b) => a.itogo - b.itogo).slice(0, 5)
    .map(r => ({ driver: r.driver || null, branch: r.branch, itogo: r.itogo, orders: r.zakaz, smena: r.smena }));
  const json = JSON.stringify({ day: dayKey, label, scope: acc.branch || 'ALL', partial: isToday, branches, top, low });
  try { cache.put(key, json, isToday ? 120 : 1800); } catch (e) { /* katta */ }
  return json;
}

/* ------------------------------------------------------------------ yordamchilar ------------------------------------------------------------------ */

function ltCanon_(s) {
  // kirill harflari lotinga (LIVE CONTROL'da ba'zan "НОА" kabi yoziladi)
  const map = { 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'У': 'Y', 'Х': 'X' };
  return String(s || '').toUpperCase().replace(/[АВЕКМНОРСТУХ]/g, ch => map[ch]).replace(/[^0-9A-Z]/g, '');
}
function ltNum_(s) {
  if (s === '' || s == null) return null;
  const n = Number(String(s).replace(/[\s ]/g, '').replace(',', '.'));
  return isFinite(n) ? n : null;
}
function ltParseTs_(s, now) { // "... 13.12.2026 17:22 ..."
  const m = s.match(/(\d\d)\.(\d\d)\.(\d{4})\s+(\d\d):(\d\d)/);
  return m ? Utilities.parseDate(m[3] + '-' + m[2] + '-' + m[1] + ' ' + m[4] + ':' + m[5], LT.TZ, 'yyyy-MM-dd HH:mm') : null;
}
function ltParseShortTs_(s, now) { // "13.12 14:31" — yil hozirgidan olinadi
  const m = String(s || '').match(/(\d\d)\.(\d\d)\s+(\d\d):(\d\d)/);
  if (!m) return null;
  let y = Number(Utilities.formatDate(now, LT.TZ, 'yyyy'));
  let d = Utilities.parseDate(y + '-' + m[2] + '-' + m[1] + ' ' + m[3] + ':' + m[4], LT.TZ, 'yyyy-MM-dd HH:mm');
  if (d - now > 2 * 864e5) d = Utilities.parseDate((y - 1) + '-' + m[2] + '-' + m[1] + ' ' + m[3] + ':' + m[4], LT.TZ, 'yyyy-MM-dd HH:mm');
  return d;
}
function ltEsc_(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }


// Only the private project's administrator can provision the four seats.
function ltSeat_(email) {
  const props = PropertiesService.getScriptProperties();
  let seats;
  try { seats = JSON.parse(props.getProperty('ROOM_SEATS') || '[]'); } catch (_) { return null; }
  if (!Array.isArray(seats) || seats.length !== 4 ||
      seats.some(s => !s || typeof s.email !== 'string' || !/^[^@\s]+@[^@\s]+$/.test(s.email) ||
        typeof s.name !== 'string' || !s.name.trim() || s.name.length > 48)) return null;
  const ids = seats.map(s => s.email.toLowerCase());
  const index = ids.indexOf(email);
  if (index < 0 || new Set(ids).size !== 4) return null;
  const owner = String(props.getProperty('COURT_OWNER_EMAIL') || '').trim().toLowerCase();
  return {index, names:seats.map(s => s.name.trim()), legal:owner === email};
}

function getOperations() {
  const acc = ltAccess_();
  if (!acc || !acc.room) throw new Error('AUTH_FAILED');
  const snapshot = JSON.parse(getLiveSnapshot());
  if (snapshot.scope !== 'ALL' || snapshot.mode !== 'live') throw new Error('AUTH_FAILED');
  const rows = snapshot.vehicles.map(v => ({
    label:v.label, branch:v.branchId,
    shift:v.shift ? {cash:v.shift.kassaUzs, orders:v.shift.orders, mins:v.shift.idleMinutes} : null
  }));
  return {seat:acc.room, ts:snapshot.source.dataTs, rows};
}

// Never put this response in the shared fleet cache or the HTML template.
function getPrivateCases(pass) {
  const acc = ltAccess_();
  if (!acc || !acc.room || !acc.room.legal ||
      typeof pass !== 'string' || !/^[a-f0-9-]{36}$/i.test(pass) ||
      CacheService.getUserCache().get('room:' + pass) !== acc.email) throw new Error('AUTH_FAILED');
  const id = PropertiesService.getScriptProperties().getProperty('COURT_PRIVATE_ID');
  if (!id) return {state:'unconfigured'};
  try {
    const ss = SpreadsheetApp.openById(id);
    if (ss.getId() === ltSS_().getId()) return {state:'unavailable'};
    const sh = ss.getSheetByName('CASES');
    const count = sh.getLastRow();
    const data = sh.getRange(1,1,Math.min(101,Math.max(1,count)),4).getDisplayValues();
    if (data.shift().join('|') !== 'ID|Sud|Holat|Keyingi sana') return {state:'unavailable'};
    return {state:'ok', rows:data.filter(r=>r[0]),more:count>101};
  } catch (_) { return {state:'unavailable'}; }
}
