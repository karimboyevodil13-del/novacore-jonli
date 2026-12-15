/**
 * NOVACORE — Yandex GPS sinxroni (Issue #4, Claude).
 * LIVE CONTROL faylining O'Z Apps Script loyihasiga qo'shiladi (Yandex kalitlari o'sha yerda).
 *
 * Nima qiladi: faol buyurtmadagi (driving / waiting / transporting) mashinalarning oxirgi trek nuqtasini
 * Yandex Fleet API'dan olib, LIVE_GPS varag'iga yozadi. Bo'sh turgan mashinalar uchun Yandex joylashuv bermaydi.
 *
 * Qachon: har daqiqalik trigger ishga tushadi, lekin so'rov FAQAT jonli sahifa oxirgi 5 daqiqada ochilgan bo'lsa
 * va oxirgi sinxrondan 2 daqiqa o'tgan bo'lsa yuboriladi (direktor qarori, 13.12.2026). Hech kim ko'rmasa — so'rov yo'q.
 * Kvota: bepul Gmail'da UrlFetch ~20 000/kun; bir sinxron ≈ 1 + faol buyurtmalar soni.
 *
 * O'rnatish: shu faylni qo'shing → ltGpsInstall ni bir marta Run qiling (trigger yaratiladi).
 * O'chirish: ltGpsUninstall. Kalit qiymatlari hech qachon log'ga yozilmaydi.
 */
const GPS = {
  SHEET: 'LIVE_GPS',
  VIEW_WINDOW_MS: 5 * 60e3,   // sahifa oxirgi 5 daqiqada ochilgan bo'lsa
  MIN_INTERVAL_MS: 2 * 60e3,  // 2 daqiqada bir martadan ko'p emas
  LOOKBACK_H: 4,              // shu soat ichida bron qilingan faol buyurtmalar
  MAX_ORDERS: 150,
  BASE: 'https://fleet-api.taxi.yandex.net',
  TRACKS: 'LIVE_TRACKS',      // har bir zakaz: olingan joy + to'liq yo'l (yo'l izi va issiqlik xaritasi uchun)
  KEEP_DAYS: 2,               // bugun + kecha saqlanadi, eskisi o'chiriladi
  MAX_POINTS: 400,            // bitta zakaz yo'lida eng ko'p nuqta (katakcha 50 000 belgidan oshmasin)
  BACKFILL_MIN: 90            // soatlik to'ldirish: oxirgi 90 daqiqada tugagan zakazlar
};

function ltGpsInstall() {
  ltGpsUninstall();
  ScriptApp.newTrigger('ltGpsTick').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('ltGpsBackfill').timeBased().everyHours(1).create();
  ltGpsSheet_(); ltTracksSheet_();
  return 'GPS triggerlari o‘rnatildi (har daqiqa + har soat)';
}

function ltGpsUninstall() {
  ScriptApp.getProjectTriggers().filter(t => ['ltGpsTick', 'ltGpsBackfill'].indexOf(t.getHandlerFunction()) >= 0).forEach(t => ScriptApp.deleteTrigger(t));
}

/** Har daqiqa: talab bo'lsagina sinxron. */
function ltGpsTick() {
  const sh = ltGpsSheet_();
  const now = Date.now();
  const viewed = ltGpsTime_(sh.getRange('B1').getValue());
  const synced = ltGpsTime_(sh.getRange('D1').getValue());
  if (!viewed || now - viewed > GPS.VIEW_WINDOW_MS) return 'ko‘rilmayapti';
  if (synced && now - synced < GPS.MIN_INTERVAL_MS) return 'erta';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return 'band';
  try { return ltGpsSync(); } finally { lock.releaseLock(); }
}

/** Qo'lda ham ishga tushirish mumkin. */
function ltGpsSync() {
  const sh = ltGpsSheet_();
  const k = ltGpsKeys_();
  if (!k) { sh.getRange('F1').setValue('Kalitlar topilmadi'); return 'kalit yo‘q'; }
  const headers = { 'X-Client-ID': k.client, 'X-API-Key': k.key, 'Accept-Language': 'ru' };
  const to = new Date(), from = new Date(to.getTime() - GPS.LOOKBACK_H * 3600e3);

  // 1) Faol buyurtmalar
  const orders = [];
  let cursor = '';
  for (let page = 0; page < 3 && orders.length < GPS.MAX_ORDERS; page++) {
    const body = { limit: 100, query: { park: { id: k.park, order: { statuses: ['driving', 'waiting', 'transporting'], booked_at: { from: from.toISOString(), to: to.toISOString() } } } } };
    if (cursor) body.cursor = cursor;
    const r = UrlFetchApp.fetch(GPS.BASE + '/v1/parks/orders/list', { method: 'post', contentType: 'application/json', headers, payload: JSON.stringify(body), muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) { sh.getRange('F1').setValue('orders/list HTTP ' + r.getResponseCode()); return 'xato ' + r.getResponseCode(); }
    const j = JSON.parse(r.getContentText());
    (j.orders || []).forEach(o => orders.push(o));
    cursor = j.cursor || '';
    if (!cursor) break;
  }

  // 2) Har buyurtmaning oxirgi trek nuqtasi (bir mashinaga bitta — eng yangisi)
  const rows = [], seen = {};
  const reqs = orders.slice(0, GPS.MAX_ORDERS).filter(o => o.car && o.car.license && o.car.license.number).map(o => ({
    o, req: { url: GPS.BASE + '/v1/parks/orders/track?park_id=' + encodeURIComponent(k.park) + '&order_id=' + encodeURIComponent(o.id), method: 'post', headers, muteHttpExceptions: true }
  }));
  const resps = reqs.length ? UrlFetchApp.fetchAll(reqs.map(x => x.req)) : [];
  const trackRows = [];
  resps.forEach((r, i) => {
    if (r.getResponseCode() !== 200) return;
    const t = (JSON.parse(r.getContentText()).track || []);
    trackRows.push(ltTrackRow_(reqs[i].o, t));
    const p = t[t.length - 1];
    if (!p || !p.location) return;
    const o = reqs[i].o, canon = ltGpsCanon_(o.car.license.number);
    if (seen[canon] && seen[canon] >= p.tracked_at) return;
    seen[canon] = p.tracked_at;
    rows.push([canon, p.location.lat, p.location.lon, p.direction != null ? p.direction : '', p.speed != null ? Math.round(p.speed * 3.6) : '', p.order_status || o.status, p.tracked_at]);
  });
  const dedup = {};
  rows.forEach(r => { if (!dedup[r[0]] || dedup[r[0]][6] < r[6]) dedup[r[0]] = r; });
  const out = Object.keys(dedup).map(c => dedup[c]);

  // 3) Yozish (faqat LIVE_GPS varag'i)
  const last = sh.getLastRow();
  if (last > 2) sh.getRange(3, 1, last - 2, 7).clearContent();
  if (out.length) sh.getRange(3, 1, out.length, 7).setValues(out);
  ltUpsertTracks_(trackRows);
  sh.getRange('D1').setValue(new Date());
  sh.getRange('F1').setValue('OK · buyurtma ' + orders.length + ' · nuqta ' + out.length + ' · so‘rov ' + (1 + reqs.length));
  return out.length + ' ta nuqta';
}

/**
 * Har soat: oxirgi 90 daqiqada tugagan zakazlarning olingan joyi va to'liq yo'lini LIVE_TRACKS'ga yozadi.
 * Sahifa yopiq bo'lsa ham ishlaydi — kunlik yo'l izi va issiqlik xaritasi to'liq bo'lishi uchun.
 * Kvota: ~1–5 orders/list + tugagan zakazlar soni (taxminan 10–40 / soat).
 */
function ltGpsBackfill() {
  const k = ltGpsKeys_();
  if (!k) return 'kalit yo‘q';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 'band';
  try {
    const headers = { 'X-Client-ID': k.client, 'X-API-Key': k.key, 'Accept-Language': 'ru' };
    const to = new Date(), from = new Date(to.getTime() - GPS.BACKFILL_MIN * 60e3);
    const orders = [];
    let cursor = '';
    for (let page = 0; page < 5; page++) {
      const body = { limit: 100, query: { park: { id: k.park, order: { statuses: ['complete'], ended_at: { from: from.toISOString(), to: to.toISOString() } } } } };
      if (cursor) body.cursor = cursor;
      const r = UrlFetchApp.fetch(GPS.BASE + '/v1/parks/orders/list', { method: 'post', contentType: 'application/json', headers, payload: JSON.stringify(body), muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return 'orders/list HTTP ' + r.getResponseCode();
      const j = JSON.parse(r.getContentText());
      (j.orders || []).forEach(o => { if (o.car && o.car.license && o.car.license.number) orders.push(o); });
      cursor = j.cursor || '';
      if (!cursor) break;
    }
    // Allaqachon to'liq (complete + nuqtali) yozilganlarni qayta so'ramaymiz
    const sh = ltTracksSheet_(), last = sh.getLastRow();
    const done = {};
    if (last > 1) sh.getRange(2, 1, last - 1, 9).getValues().forEach(r => { if (r[5] === 'complete' && r[8]) done[r[0]] = 1; });
    const need = orders.filter(o => !done[o.id]);
    const rows = [];
    for (let i = 0; i < need.length; i += 20) {
      const chunk = need.slice(i, i + 20);
      const resps = UrlFetchApp.fetchAll(chunk.map(o => ({ url: GPS.BASE + '/v1/parks/orders/track?park_id=' + encodeURIComponent(k.park) + '&order_id=' + encodeURIComponent(o.id), method: 'post', headers, muteHttpExceptions: true })));
      resps.forEach((r, j) => rows.push(ltTrackRow_(chunk[j], r.getResponseCode() === 200 ? (JSON.parse(r.getContentText()).track || []) : [])));
    }
    ltUpsertTracks_(rows);
    ltPurgeTracks_();
    return 'tugagan ' + orders.length + ' · yangi ' + need.length;
  } finally { lock.releaseLock(); }
}

/** Bir zakaz → LIVE_TRACKS qatori. Nuqtalar: "lat,lon,soniya;..." (soniya — birinchi nuqtadan beri), soddalashtirilgan. */
function ltTrackRow_(o, track) {
  const pts = (track || []).filter(p => p && p.location && isFinite(p.location.lat) && isFinite(p.location.lon))
    .map(p => ({ lat: p.location.lat, lon: p.location.lon, t: Date.parse(p.tracked_at) }))
    .filter(p => isFinite(p.t)).sort((a, b) => a.t - b.t);
  const kept = [];
  pts.forEach((p, i) => {
    const q = kept[kept.length - 1];
    if (!q || i === pts.length - 1 || Math.abs(p.lat - q.lat) + Math.abs(p.lon - q.lon) > 0.00025) kept.push(p); // ~25 m
  });
  let use = kept;
  if (use.length > GPS.MAX_POINTS) { const step = use.length / GPS.MAX_POINTS; use = []; for (let i = 0; i < GPS.MAX_POINTS; i++) use.push(kept[Math.floor(i * step)]); use.push(kept[kept.length - 1]); }
  const t0 = use.length ? use[0].t : 0;
  const enc = use.map(p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5) + ',' + Math.round((p.t - t0) / 1000)).join(';');
  const from = o.address_from || {};
  const booked = o.booked_at || o.created_at || '';
  const dayKey = booked ? Utilities.formatDate(new Date(booked), 'Asia/Tashkent', 'yyyy-MM-dd') : '';
  return [o.id, ltGpsCanon_(o.car.license.number), dayKey, booked, o.ended_at || '', o.status || '',
    isFinite(from.lat) ? from.lat : '', isFinite(from.lon) ? from.lon : '', enc, t0 ? new Date(t0).toISOString() : '', new Date()];
}

/** Zakaz ID bo'yicha yangilaydi yoki qo'shadi (faqat LIVE_TRACKS). */
function ltUpsertTracks_(rows) {
  if (!rows.length) return;
  const sh = ltTracksSheet_(), last = sh.getLastRow();
  const idx = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach((r, i) => { idx[r[0]] = i + 2; });
  const add = [];
  rows.forEach(r => {
    if (String(r[8]).length > 49000) r[8] = String(r[8]).slice(0, 49000).replace(/;[^;]*$/, '');
    if (idx[r[0]]) sh.getRange(idx[r[0]], 1, 1, r.length).setValues([r]);
    else { idx[r[0]] = -1; add.push(r); }
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
}

/** KEEP_DAYS dan eski kunlarni o'chiradi. */
function ltPurgeTracks_() {
  const sh = ltTracksSheet_(), last = sh.getLastRow();
  if (last < 2) return;
  const cut = Utilities.formatDate(new Date(Date.now() - (GPS.KEEP_DAYS - 1) * 864e5), 'Asia/Tashkent', 'yyyy-MM-dd');
  const all = sh.getRange(2, 1, last - 1, 11).getValues();
  const keep = all.filter(r => !r[2] || String(r[2]) >= cut);
  if (keep.length === all.length) return;
  sh.getRange(2, 1, last - 1, 11).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, 11).setValues(keep);
}

function ltTracksSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(GPS.TRACKS);
  if (!sh) {
    sh = ss.insertSheet(GPS.TRACKS);
    sh.getRange('A1:K1').setValues([['Zakaz ID', 'Canonical', 'Kun', 'Bron (UTC)', 'Tugadi (UTC)', 'Holat', 'Olingan lat', 'Olingan lon', 'Yo‘l nuqtalari', 'Birinchi nuqta (UTC)', 'Yangilandi']]).setFontWeight('bold');
    sh.getRange('C:C').setNumberFormat('@');
    sh.setFrozenRows(1);
  }
  return sh;
}

function ltGpsSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(GPS.SHEET);
  if (!sh) {
    sh = ss.insertSheet(GPS.SHEET);
    sh.getRange('A1:F1').setValues([['Sahifa oxirgi ochilgan:', '', 'Oxirgi sinxron:', '', 'Holat:', '']]);
    sh.getRange('A2:G2').setValues([['Canonical', 'Lat', 'Lon', 'Yo‘nalish°', 'Tezlik km/s', 'Yandex holat', 'Vaqt (UTC)']]).setFontWeight('bold');
    sh.setFrozenRows(2);
  }
  return sh;
}

function ltGpsKeys_() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const names = Object.keys(props), yx = names.filter(n => /^YANDEX/i.test(n));
  const pick = (exact, re) => names.indexOf(exact) >= 0 ? exact : yx.filter(n => re.test(n))[0];
  const p = pick('YANDEX_PARK_ID', /park/i), c = pick('YANDEX_CLIENT_ID', /client/i), a = pick('YANDEX_API_KEY', /api.?key|key|token|secret/i);
  return p && c && a ? { park: props[p], client: props[c], key: props[a] } : null;
}

function ltGpsTime_(v) { if (!v) return 0; const t = v instanceof Date ? v.getTime() : Date.parse(v); return isFinite(t) ? t : 0; }

function ltGpsCanon_(s) {
  const map = { 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'У': 'Y', 'Х': 'X' };
  return String(s || '').toUpperCase().replace(/[АВЕКМНОРСТУХ]/g, ch => map[ch]).replace(/[^0-9A-Z]/g, '');
}
